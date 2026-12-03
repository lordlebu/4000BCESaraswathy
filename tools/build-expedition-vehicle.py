#!/usr/bin/env python3
"""Pack the approved Gorur Gari artwork and its pixel-snapped movement frames."""
import argparse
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


def wheel_step(cart, direction):
    # Side views expose the disk. Rotate an interior sample around its hub.
    if direction < 2:
        return cart
    x = 22 if direction == 2 else cart.width - 22
    y = cart.height - 10
    out = cart.copy()
    sample = cart.crop((x - 4, y - 4, x + 4, y + 4))
    if sample.getchannel('A').getextrema() == (255, 255):
        out.paste(sample.transpose(Image.Transpose.ROTATE_90), (x - 4, y - 4))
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
    out = Image.new('RGBA', (4 * CELL[0], 8 * CELL[1]))
    for direction in range(4):
        cart, ox, hitch, cargo = [component(source, row, direction) for row in range(4)]
        yoke, shafts = hitch_parts(hitch, direction)
        front = direction < 2
        frames = [
            (cart, 55 if front else 51), (ox, 48), (gait(ox, 0), 48), (gait(ox, 1), 48),
            (yoke, 46 if front else 40), (cargo, 42 if front else 40),
            (shafts, 46 if front else 40), (wheel_step(cart, direction), 55 if front else 51),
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
