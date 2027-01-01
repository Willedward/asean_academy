"""Remove metadata (EXIF, XMP, IPTC, text chunks) from uploaded JPEG, PNG and WebP images.

A payment screenshot taken with a phone camera can carry the parent's GPS position and device. Pillow is not a
dependency, so this walks each format's container and drops the metadata blocks without re-encoding the pixels.
An image whose container cannot be walked is refused rather than stored as it came.
"""

from __future__ import annotations

import struct


class ImageMetadataError(ValueError):
    """The image's container is malformed, so its metadata cannot be removed safely."""


# JPEG APPn segments that hold metadata. APP0 (JFIF) and APP14 (Adobe colour transform) are kept because
# decoders need them; APP2 is kept only when it is an ICC colour profile.
_JPEG_DROPPED_APP = set(range(0xE1, 0xF0)) - {0xEE}
_JPEG_COMMENT = 0xFE
_JPEG_STANDALONE = {0x01, *range(0xD0, 0xD8)}
_PNG_DROPPED = {b"eXIf", b"tEXt", b"zTXt", b"iTXt", b"tIME"}
_WEBP_DROPPED = {b"EXIF", b"XMP "}


def strip_image_metadata(data: bytes, media_type: str) -> bytes:
    if media_type == "image/jpeg":
        return _strip_jpeg(data)
    if media_type == "image/png":
        return _strip_png(data)
    if media_type == "image/webp":
        return _strip_webp(data)
    raise ImageMetadataError("unsupported image type")


def _strip_jpeg(data: bytes) -> bytes:
    if data[:2] != b"\xff\xd8":
        raise ImageMetadataError("not a JPEG")
    out = bytearray(b"\xff\xd8")
    position = 2
    while True:
        if position + 2 > len(data) or data[position] != 0xFF:
            raise ImageMetadataError("JPEG segment expected")
        marker = data[position + 1]
        if marker == 0xFF:  # Fill byte before a marker.
            position += 1
            continue
        if marker in _JPEG_STANDALONE:
            out += data[position:position + 2]
            position += 2
            continue
        if marker == 0xD9:  # End of image before any scan.
            out += data[position:position + 2]
            return bytes(out)
        if position + 4 > len(data):
            raise ImageMetadataError("JPEG segment cut short")
        (length,) = struct.unpack(">H", data[position + 2:position + 4])
        end = position + 2 + length
        if length < 2 or end > len(data):
            raise ImageMetadataError("JPEG segment length invalid")
        payload = data[position + 4:end]
        icc = marker == 0xE2 and payload.startswith(b"ICC_PROFILE\x00")
        if not ((marker in _JPEG_DROPPED_APP and not icc) or marker == _JPEG_COMMENT):
            out += data[position:end]
        position = end
        if marker == 0xDA:  # Start of scan: the rest is image data, copied as it is.
            out += data[position:]
            return bytes(out)


def _strip_png(data: bytes) -> bytes:
    signature = b"\x89PNG\r\n\x1a\n"
    if not data.startswith(signature):
        raise ImageMetadataError("not a PNG")
    out = bytearray(signature)
    position = len(signature)
    while position < len(data):
        if position + 12 > len(data):
            raise ImageMetadataError("PNG chunk cut short")
        (length,) = struct.unpack(">I", data[position:position + 4])
        kind = data[position + 4:position + 8]
        end = position + 12 + length
        if end > len(data):
            raise ImageMetadataError("PNG chunk length invalid")
        if kind not in _PNG_DROPPED:
            out += data[position:end]
        position = end
        if kind == b"IEND":
            return bytes(out)
    raise ImageMetadataError("PNG has no end chunk")


def _strip_webp(data: bytes) -> bytes:
    if len(data) < 12 or data[:4] != b"RIFF" or data[8:12] != b"WEBP":
        raise ImageMetadataError("not a WebP")
    (riff_size,) = struct.unpack("<I", data[4:8])
    limit = min(len(data), 8 + riff_size)
    chunks = bytearray()
    position = 12
    while position < limit:
        if position + 8 > limit:
            raise ImageMetadataError("WebP chunk cut short")
        kind = data[position:position + 4]
        (size,) = struct.unpack("<I", data[position + 4:position + 8])
        end = position + 8 + size + (size & 1)
        if end > limit + (size & 1):
            raise ImageMetadataError("WebP chunk length invalid")
        chunk = bytearray(data[position:min(end, limit)])
        if kind == b"VP8X" and size >= 1:
            chunk[8] &= ~0x0C & 0xFF  # Clear the EXIF (0x08) and XMP (0x04) flags.
        if kind not in _WEBP_DROPPED:
            chunks += chunk
        position = end
    return b"RIFF" + struct.pack("<I", 4 + len(chunks)) + b"WEBP" + bytes(chunks)
