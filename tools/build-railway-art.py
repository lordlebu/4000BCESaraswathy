#!/usr/bin/env python3
"""Extract native-scale station plates from the approved, character-free review sheet."""
import argparse
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/source/railway-stations.png"
COACH_SOURCE = ROOT / "assets/source/railway-coach-interiors.png"
OUTPUT = ROOT / "assets/railway"
CROPS = {
    "rail-head": (10, 10, 586, 552),
    "plateau": (600, 10, 1176, 552),
    "foothills": (1190, 10, 1766, 552),
}
LAYOUTS = ROOT / "data/rail-station-layouts.json"
COACH_LAYOUTS = ROOT / "data/rail-coach-layouts.json"
COACH_SIZE = (264, 112)


def native(sheet, bounds):
    plate = sheet.crop(bounds).convert("RGB")
    return plate.resize((plate.width // 2, plate.height // 2), Image.Resampling.NEAREST)


def masked(image, outlines):
    cutout = Image.new("RGBA", image.size)
    mask = Image.new("L", image.size)
    for outline in outlines:
        ImageDraw.Draw(mask).polygon([tuple(point) for point in outline], fill=255)
    cutout.paste(image, mask=mask)
    return cutout


def rolling_stock(train, outline, bounds):
    sprite = masked(train, [outline]).crop(bounds)
    # The cream review-board paper sometimes shows through the gaps in the hand-cut outline.
    pixels = sprite.load()
    for y in range(sprite.height):
        for x in range(sprite.width):
            r, g, b, _ = pixels[x, y]
            if r >= 245 and g >= 228 and b >= 199:
                pixels[x, y] = (0, 0, 0, 0)
    return sprite


def artwork(sheet):
    layouts = json.loads(LAYOUTS.read_text())
    for layout in layouts.values():
        name = layout["asset"]
        plate = native(sheet, CROPS[name])
        yield name, plate
        yield f"{name}-foreground", masked(plate, [prop["outline"] for prop in layout["props"]])
    # Two adjacent four-sleeper tiles on ballast. Their joint stays on the approved gauge.
    yield "ground-track", native(sheet, CROPS["rail-head"]).crop((0, 36, 116, 76))
    train = native(sheet, (10, 608, 1766, 844))
    # Art pixels from the approved train. The masks exclude the board paper and rail bed.
    engine = [[75,70],[82,66],[82,45],[86,44],[86,30],[106,29],[106,15],[103,13],[103,5],[126,5],
              [126,23],[133,23],[135,18],[149,18],[151,25],[171,25],[171,18],[189,18],[191,25],
              [195,25],[195,12],[241,12],[242,24],[253,25],[267,29],[281,37],[281,69],[290,69],
              [290,80],[281,81],[277,88],[89,89],[83,84],[76,83]]
    coach = [[290,68],[291,24],[293,17],[304,16],[304,12],[535,12],[536,16],[546,16],[548,37],
             [546,71],[552,72],[552,81],[546,82],[538,89],[311,89],[300,84],[292,83],[289,79]]
    yield "passenger-train", train
    yield "locomotive", rolling_stock(train, engine, (74, 4, 291, 90))
    yield "coach", rolling_stock(train, coach, (289, 11, 553, 90))


def coach_artwork(sheet):
    for layout in json.loads(COACH_LAYOUTS.read_text()).values():
        name = layout["asset"]
        plate = sheet.crop(layout["source"]).resize(COACH_SIZE, Image.Resampling.NEAREST).convert("RGBA")
        if "alcoveCut" in layout:
            x, y, width, height = layout["alcoveCut"]
            # Replace the middle of the partition with the neighbouring approved floorboards.
            floor = plate.crop((x + width, y, x + 2 * width, y + height))
            plate.paste(floor, (x, y))
        yield f"{name}-foreground", masked(plate, [prop["outline"] for prop in layout["props"]])
        frames = Image.new("RGBA", COACH_SIZE)
        panes = Image.new("RGBA", COACH_SIZE)
        for x, y, width, height in layout["windows"]:
            bounds = (x, y, x + width, y + height)
            frames.paste(plate.crop(bounds), (x, y))
            plate.paste((0, 0, 0, 0), bounds)
            opening = (x + 3, y + 3, x + width - 3, y + height - 3)
            frames.paste((0, 0, 0, 0), opening)
            panes.paste((89, 108, 125, 255), opening)
        yield name, plate
        yield f"{name}-window-frames", frames
        yield f"{name}-window-mask", panes


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify committed runtime plates")
    check = parser.parse_args().check
    with Image.open(SOURCE) as sheet, Image.open(COACH_SOURCE) as coaches:
        if sheet.size != (1774, 887):
            raise SystemExit(f"Unexpected railway source dimensions: {sheet.size}")
        if coaches.size != (1254, 1254):
            raise SystemExit(f"Unexpected coach source dimensions: {coaches.size}")
        if not check:
            OUTPUT.mkdir(parents=True, exist_ok=True)
        for name, plate in (*artwork(sheet), *coach_artwork(coaches)):
            target = OUTPUT / f"{name}.webp"
            if check:
                with Image.open(target) as stored:
                    pixels = stored.convert(plate.mode)
                    if plate.mode == "RGBA" and pixels.size == plate.size:
                        pixels = Image.alpha_composite(Image.new("RGBA", plate.size), pixels)
                    if pixels.size != plate.size or pixels.tobytes() != plate.tobytes():
                        raise SystemExit(f"Stale railway artwork: {target.relative_to(ROOT)}")
            else:
                encoded = BytesIO()
                plate.save(encoded, format="WEBP", lossless=True, method=6)
                target.write_bytes(encoded.getvalue())


if __name__ == "__main__":
    main()
