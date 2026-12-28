"""Web Push without a new dependency: message encryption (RFC 8291) and VAPID (RFC 8292).

Uses `cryptography` and `pyjwt`, which the API already has. Keys come from the environment:

    ASEAN_ACADEMY_VAPID_PUBLIC_KEY   base64url, 65-byte uncompressed P-256 point (shared with browsers)
    ASEAN_ACADEMY_VAPID_PRIVATE_KEY  base64url, 32-byte P-256 private value (secret)
    ASEAN_ACADEMY_VAPID_SUBJECT      mailto: or https: contact for the push services

Make a pair with `python services/learning_api/scripts/generate_vapid_keys.py`. Never commit them.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import struct
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from urllib.parse import urlsplit

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

RECORD_SIZE = 4096
# Push services only accept these hosts' endpoints; anything else is refused before sending.
# Exact hosts where the service has fixed ones, so no other Google API host (such as a storage
# bucket) can be named as a push endpoint (security review L1, 28 Dec 2026).
ALLOWED_PUSH_HOSTS = frozenset({
    "fcm.googleapis.com",  # Chrome, Edge on Android
    "android.googleapis.com",  # older Chrome subscriptions
    "web.push.apple.com",  # Safari, iPhone home screen apps
})
ALLOWED_PUSH_HOST_SUFFIXES = (
    ".push.services.mozilla.com",  # Firefox (updates.push.services.mozilla.com)
    ".notify.windows.com",  # Edge on Windows (wns2-*.notify.windows.com)
)


def b64url_decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def b64url_encode(value: bytes) -> str:
    return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")


def generate_vapid_keys() -> tuple[str, str]:
    """Return (public, private) as base64url strings."""

    private = ec.generate_private_key(ec.SECP256R1())
    raw_private = private.private_numbers().private_value.to_bytes(32, "big")
    public = private.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    )
    return b64url_encode(public), b64url_encode(raw_private)


def _private_key(raw: str) -> ec.EllipticCurvePrivateKey:
    return ec.derive_private_key(int.from_bytes(b64url_decode(raw), "big"), ec.SECP256R1())


def push_endpoint_allowed(endpoint: str) -> bool:
    parts = urlsplit(endpoint)
    host = (parts.hostname or "").lower()
    try:
        port = parts.port
    except ValueError:
        return False
    if parts.scheme != "https" or port not in (None, 443):
        return False
    return host in ALLOWED_PUSH_HOSTS or any(host.endswith(suffix) for suffix in ALLOWED_PUSH_HOST_SUFFIXES)


def _hkdf_expand_one(prk: bytes, info: bytes, length: int) -> bytes:
    return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()[:length]


def encrypt(payload: bytes, p256dh: str, auth_secret: str, *, salt: bytes | None = None,
            sender_key: ec.EllipticCurvePrivateKey | None = None) -> bytes:
    """Encrypt one message for one browser subscription (aes128gcm, a single record)."""

    receiver_public_bytes = b64url_decode(p256dh)
    auth = b64url_decode(auth_secret)
    receiver = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), receiver_public_bytes)
    sender = sender_key or ec.generate_private_key(ec.SECP256R1())
    sender_public_bytes = sender.public_key().public_bytes(
        serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint
    )
    shared = sender.exchange(ec.ECDH(), receiver)
    prk_key = hmac.new(auth, shared, hashlib.sha256).digest()
    ikm = _hkdf_expand_one(prk_key, b"WebPush: info\x00" + receiver_public_bytes + sender_public_bytes, 32)
    salt = salt or os.urandom(16)
    prk = hmac.new(salt, ikm, hashlib.sha256).digest()
    content_key = _hkdf_expand_one(prk, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _hkdf_expand_one(prk, b"Content-Encoding: nonce\x00", 12)
    if len(payload) + 1 + 16 > RECORD_SIZE:
        raise ValueError("Push message is too long for one record.")
    ciphertext = AESGCM(content_key).encrypt(nonce, payload + b"\x02", None)
    header = salt + struct.pack(">I", RECORD_SIZE) + bytes([len(sender_public_bytes)]) + sender_public_bytes
    return header + ciphertext


def vapid_headers(endpoint: str, public_key: str, private_key: str, subject: str, *, now: int | None = None) -> dict:
    parts = urlsplit(endpoint)
    claims = {
        "aud": f"{parts.scheme}://{parts.netloc}",
        "exp": (now or int(time.time())) + 12 * 60 * 60,
        "sub": subject,
    }
    token = jwt.encode(claims, _private_key(private_key), algorithm="ES256")
    return {"Authorization": f"vapid t={token}, k={public_key}"}


@dataclass(frozen=True, slots=True)
class PushResult:
    status: int
    # The browser unsubscribed or the subscription expired: forget it.
    gone: bool


@dataclass(frozen=True, slots=True)
class WebPushSender:
    public_key: str
    private_key: str
    subject: str
    timeout_seconds: int = 10

    def send(self, endpoint: str, p256dh: str, auth_secret: str, message: dict, *, ttl: int = 3 * 60 * 60) -> PushResult:
        if not push_endpoint_allowed(endpoint):
            return PushResult(status=0, gone=True)
        body = encrypt(json.dumps(message, separators=(",", ":")).encode(), p256dh, auth_secret)
        headers = {
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            "TTL": str(ttl),
            "Urgency": "normal",
            **vapid_headers(endpoint, self.public_key, self.private_key, self.subject),
        }
        request = urllib.request.Request(endpoint, data=body, headers=headers, method="POST")  # noqa: S310
        try:
            with urllib.request.urlopen(request, timeout=self.timeout_seconds) as response:  # noqa: S310
                return PushResult(status=response.status, gone=False)
        except urllib.error.HTTPError as exc:
            return PushResult(status=exc.code, gone=exc.code in {404, 410})
        except (urllib.error.URLError, TimeoutError):
            return PushResult(status=0, gone=False)
