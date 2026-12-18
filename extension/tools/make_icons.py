#!/usr/bin/env python3
"""Generate ScamScan toolbar icons (green rounded square, white check) using only the stdlib.

Usage: python3 extension/tools/make_icons.py   (writes extension/icons/icon{16,32,48,128}.png)
"""
import math
import os
import struct
import zlib

GREEN = (0x2F, 0x6B, 0x4F)
WHITE = (0xFF, 0xFF, 0xFF)
SS = 4  # supersampling factor for anti-aliasing


def in_rounded_rect(x, y, size, radius):
    cx = min(max(x, radius), size - radius)
    cy = min(max(y, radius), size - radius)
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2


def dist_to_segment(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def render(size):
    radius = size * 0.22
    stroke = max(1.2, size * 0.11)
    # Check mark points, as fractions of the icon size.
    a = (0.27 * size, 0.53 * size)
    b = (0.43 * size, 0.69 * size)
    c = (0.74 * size, 0.33 * size)
    rows = []
    for y in range(size):
        row = bytearray([0])  # filter type 0
        for x in range(size):
            bg = ck = 0
            for sy in range(SS):
                for sx in range(SS):
                    px = x + (sx + 0.5) / SS
                    py = y + (sy + 0.5) / SS
                    if in_rounded_rect(px, py, size, radius):
                        bg += 1
                        d = min(dist_to_segment(px, py, *a, *b), dist_to_segment(px, py, *b, *c))
                        if d <= stroke / 2:
                            ck += 1
            n = SS * SS
            alpha = bg / n
            if bg:
                mix = ck / bg
                rgb = [round(GREEN[i] * (1 - mix) + WHITE[i] * mix) for i in range(3)]
            else:
                rgb = [0, 0, 0]
            row += bytes(rgb) + bytes([round(alpha * 255)])
        rows.append(bytes(row))
    return b"".join(rows)


def png(size, raw):
    def chunk(tag, data):
        body = tag + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr)
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def main():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    for size in (16, 32, 48, 128):
        path = os.path.join(out, f"icon{size}.png")
        with open(path, "wb") as f:
            f.write(png(size, render(size)))
        print("wrote", os.path.normpath(path))


if __name__ == "__main__":
    main()
