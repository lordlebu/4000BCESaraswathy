#!/usr/bin/env python3
"""Pack the approved Gorur Gari artwork and its pixel-snapped movement frames."""
import argparse
import math
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets/source/expedition/gorur-gari-approved.png'
OUTPUT = ROOT / 'assets/expedition-vehicle.png'
CELL = (80, 64)


def component(sheet, row, direction):
    x, y = direction * 56, row * 52
    image = sheet.crop((x, y, x + 56, y + 52))
    return image.crop(image.getbbox())


def frame(image, bottom):
    out = Image.new('RGBA', CELL)
    out.alpha_composite(image, ((CELL[0] - image.width) // 2, bottom - image.height))
    return out


def gait(ox, stride):
    # Move only leg pixels. The shoulders and the yoke attachment stay in place.
    cut = ox.height - 8
    out = ox.copy()
    out.paste((0, 0, 0, 0), (0, cut + 1, ox.width, ox.height))
    for i in range(4):
        x0, x1 = (ox.width * i // 4, ox.width * (i + 1) // 4)
        lift = (i + stride) % 2
        foot = ox.crop((x0, cut, x1, ox.height))
        out.alpha_composite(foot, (x0, cut - lift * 2))
    return out


def cart_layers(cart, cargo, direction):
    """All masks use the packed 80x64 frame, pivot (40,40)."""
    front = direction < 2
    bed = frame(cart, 55 if front else 51)
    edge = Image.new('RGBA', CELL)
    load = Image.new('RGBA', CELL)
    # Keep the load between the stakes, resting behind the nearest rail.
    x, bottom, width = [(29, 41, 22), (29, 35, 22), (19, 29, 32), (29, 29, 32)][direction]
    height = round(cargo.height * width / cargo.width)
    load.alpha_composite(cargo.resize((width, height), Image.Resampling.NEAREST),
                         (x, bottom - height))
    for x in range(80):
        for y in range(64):
            if front:
                near = x < 30 or x >= 50 or y >= (40 if direction == 0 else 29)
            else:
                u = x if direction == 2 else 79 - x
                near = y >= 24 or any(abs(u - post) <= 1 for post in (21, 36, 52))
            if near:
                edge.putpixel((x, y), bed.getpixel((x, y)))
                bed.putpixel((x, y), (0, 0, 0, 0))
    return bed, load, edge


def wheel_step(edge, direction, phase):
    out = edge.copy()
    if direction < 2:
        # A moving tread highlight on both narrow tyres. Leave silhouettes fixed.
        for x in (*range(20, 24), *range(56, 60)):
            for y in range(32, 52):
                r, g, b, a = edge.getpixel((x, y))
                if not a or 40 <= y <= 43:
                    continue
                band = (y + (2 if direction == 0 else -2) * phase) % 8
                shift = 50 if band < 2 else -32 if band == 2 else 0
                out.putpixel((x, y), (r+shift, g+shift, b+shift, a))
    else:
        # Four spokes, a quarter revolution per cycle. Keep hub and rim registered.
        cx = 36 if direction == 2 else 43
        angle = phase * math.pi / 8 * (1 if direction == 2 else -1)
        for x in range(cx-10, cx+11):
            for y in range(32, 49):
                dx, dy = x-cx, (y-40)*1.25
                radius = math.hypot(dx, dy)
                if not 3.4 < radius < 10 or not edge.getpixel((x, y))[3]:
                    continue
                theta = math.atan2(dy, dx) - angle
                across = radius * math.sin(theta * 2) / 2
                if abs(across) < 1.45:
                    colour = (247, 177, 96) if across < 0 else (107, 49, 30)
                    out.putpixel((x, y), (*colour, 255))
    return out


def hitch_parts(image, direction):
    yoke, shafts = image.copy(), image.copy()
    for y in range(image.height):
        for x in range(image.width):
            on_shaft = (y < 14 if direction == 0 else y > 10 if direction == 1
                        else x < image.width - 10 if direction == 2 else x > 9)
            (yoke if on_shaft else shafts).putpixel((x, y), (0, 0, 0, 0))
    return yoke, shafts


def build():
    source = Image.open(SOURCE).convert('RGBA')
    if source.size != (224, 208):
        raise ValueError('Expected the approved four-by-four atlas')
    out = Image.new('RGBA', (4 * CELL[0], 11 * CELL[1]))
    for direction in range(4):
        cart, ox, hitch, cargo = [component(source, row, direction) for row in range(4)]
        yoke, shafts = hitch_parts(hitch, direction)
        front = direction < 2
        bed, load, edge = cart_layers(cart, cargo, direction)
        frames = [
            (bed, 64), (ox, 48), (gait(ox, 0), 48), (gait(ox, 1), 48),
            (yoke, 46 if front else 40), (load, 64),
            (shafts, 46 if front else 40),
            *((wheel_step(edge, direction, phase), 64) for phase in range(4)),
        ]
        for row, (image, bottom) in enumerate(frames):
            out.alpha_composite(frame(image, bottom), (direction * CELL[0], row * CELL[1]))
    b = BytesIO()
    out.save(b, format='PNG', optimize=True)
    return b.getvalue()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    data = build()
    if args.check:
        with Image.open(OUTPUT) as current, Image.open(BytesIO(data)) as expected:
            if (current.mode, current.size, current.tobytes()) != (expected.mode, expected.size, expected.tobytes()):
                raise SystemExit('The Gorur Gari atlas is out of date')
    else:
        OUTPUT.write_bytes(data)
