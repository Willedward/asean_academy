"""Tiny, well-formed JPEG, PNG and WebP files for upload tests. A tag makes otherwise equal images differ."""

from __future__ import annotations

import struct
import zlib


def png_chunk(kind: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))


def png(tag: bytes = b"", *extra: bytes) -> bytes:
    header = png_chunk(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 0, 0, 0, 0))
    pixels = png_chunk(b"IDAT", zlib.compress(b"\x00\x00"))
    tagged = png_chunk(b"tsTg", tag) if tag else b""
    return b"\x89PNG\r\n\x1a\n" + header + tagged + b"".join(extra) + pixels + png_chunk(b"IEND", b"")


def jpeg_segment(marker: int, data: bytes) -> bytes:
    return bytes((0xFF, marker)) + struct.pack(">H", len(data) + 2) + data


def jpeg(tag: bytes = b"", *extra: bytes) -> bytes:
    jfif = jpeg_segment(0xE0, b"JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00")
    scan = jpeg_segment(0xDA, b"\x01\x01\x00\x00\x3f\x00")
    return b"\xff\xd8" + jfif + b"".join(extra) + scan + b"scan-data" + tag + b"\xff\xd9"


def webp_chunk(kind: bytes, data: bytes) -> bytes:
    return kind + struct.pack("<I", len(data)) + data + (b"\x00" if len(data) & 1 else b"")


def webp(*chunks: bytes) -> bytes:
    body = b"WEBP" + b"".join(chunks or (webp_chunk(b"VP8L", b"\x2f\x00\x00\x00\x00"),))
    return b"RIFF" + struct.pack("<I", len(body)) + body


PNG = png()
