"""Web Push encryption (RFC 8291) and VAPID (RFC 8292), checked by decrypting as a browser would."""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import struct

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from learning_api.web_push import (
    b64url_decode,
    b64url_encode,
    encrypt,
    generate_vapid_keys,
    push_endpoint_allowed,
    vapid_headers,
)


def _browser():
    private = ec.generate_private_key(ec.SECP256R1())
    public = private.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return private, b64url_encode(public), b64url_encode(os.urandom(16))


def _expand(prk, info, length):
    return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()[:length]


def _decrypt(body: bytes, private, p256dh: str, auth: str) -> bytes:
    salt, record_size, id_length = body[:16], struct.unpack(">I", body[16:20])[0], body[20]
    sender_bytes = body[21:21 + id_length]
    assert record_size == 4096
    sender = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), sender_bytes)
    shared = private.exchange(ec.ECDH(), sender)
    prk_key = hmac.new(b64url_decode(auth), shared, hashlib.sha256).digest()
    ikm = _expand(prk_key, b"WebPush: info\x00" + b64url_decode(p256dh) + sender_bytes, 32)
    prk = hmac.new(salt, ikm, hashlib.sha256).digest()
    key = _expand(prk, b"Content-Encoding: aes128gcm\x00", 16)
    nonce = _expand(prk, b"Content-Encoding: nonce\x00", 12)
    plain = AESGCM(key).decrypt(nonce, body[21 + id_length:], None)
    assert plain.endswith(b"\x02")
    return plain[:-1]


def test_a_browser_can_decrypt_the_message():
    private, p256dh, auth = _browser()
    message = json.dumps({"title": "Time for today's practice"}).encode()
    body = encrypt(message, p256dh, auth)
    assert _decrypt(body, private, p256dh, auth) == message
    assert encrypt(message, p256dh, auth) != body  # A new key and salt every time.


def test_vapid_token_is_signed_for_the_push_service_origin():
    public, private = generate_vapid_keys()
    assert len(b64url_decode(public)) == 65 and len(b64url_decode(private)) == 32
    header = vapid_headers("https://fcm.googleapis.com/fcm/send/abc", public, private, "mailto:team@example.test",
                           now=1_800_000_000)["Authorization"]
    token = header.split("t=", 1)[1].split(",", 1)[0]
    key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), b64url_decode(public))
    claims = jwt.decode(token, key, algorithms=["ES256"], audience="https://fcm.googleapis.com",
                        options={"verify_exp": False})
    assert claims["sub"] == "mailto:team@example.test" and claims["exp"] == 1_800_000_000 + 43_200
    assert header.endswith(f"k={public}")


def test_only_known_push_services_are_contacted():
    assert push_endpoint_allowed("https://fcm.googleapis.com/fcm/send/x")
    assert push_endpoint_allowed("https://web.push.apple.com/QGx")
    assert push_endpoint_allowed("https://updates.push.services.mozilla.com/wpush/v2/x")
    assert not push_endpoint_allowed("http://fcm.googleapis.com/fcm/send/x")
    assert not push_endpoint_allowed("https://169.254.169.254/latest")
    assert not push_endpoint_allowed("https://evil.example/googleapis.com")
    # Only the push hosts themselves, not any Google API host (security review L1).
    assert push_endpoint_allowed("https://android.googleapis.com/gcm/send/x")
    assert push_endpoint_allowed("https://wns2-par02p.notify.windows.com/w/?token=x")
    assert not push_endpoint_allowed("https://storage.googleapis.com/attacker-bucket/x")
    assert not push_endpoint_allowed("https://googleapis.com/x")
    assert not push_endpoint_allowed("https://evil.push.apple.com/x")
    assert not push_endpoint_allowed("https://fcm.googleapis.com:8443/fcm/send/x")
