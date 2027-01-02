#!/usr/bin/env python3
"""Extract native-scale station plates from the approved, character-free review sheet."""
import argparse
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps

from railway_cutaway_art import cutaway_artwork


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/source/railway-stations.png"
COACH_SOURCE = ROOT / "assets/source/railway-coach-interiors.png"
LANDSCAPE_SOURCE = ROOT / "assets/source/railway-landscape-concepts.png"
OUTPUT = ROOT / "assets/railway"
CROPS = {
    "rail-head": (10, 10, 586, 552),
    "plateau": (600, 10, 1176, 552),
    "foothills": (1190, 10, 1766, 552),
}
LAYOUTS = ROOT / "data/rail-station-layouts.json"
COACH_LAYOUTS = ROOT / "data/rail-coach-layouts.json"
COACH_SIZE = (264, 112)
LANDSCAPE_WIDTH = 160
LANDSCAPE_HEIGHT = 10
STATION_HEADROOM = 26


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


def meru_crop(bounds, size):
    with Image.open(SOURCE.with_name("meru-rail-plants.png")) as kit:
        return kit.convert("RGBA").crop(bounds).resize(size, Image.Resampling.NEAREST)


def meru_stock(original, bounds, seam):
    # Keep the entire native running gear, couplers, steps and wheel phase.
    result = Image.new("RGBA", original.size)
    result.alpha_composite(meru_crop(bounds, (original.width, seam)), (0, 0))
    result.paste(original.crop((0, seam, original.width, original.height)), (0, seam))
    return result


def station_plate(name):
    # The revised grounds share the original walk grid and railway gauge.
    with Image.open(SOURCE.with_name(f"railway-{name}.webp")) as source:
        plate = source.convert("RGB").resize((288, 271), Image.Resampling.LANCZOS)
    if name == "foothills":
        # Clear the old shelter with neighbouring turf. Its replacement lives
        # only in the depth-sorted foreground, including during departures.
        yard = plate.crop((46, 151, 137, 216))
        turf = plate.crop((37, 76, 128, 86))
        # Carry the meadow down to a ragged line behind the portico.
        for i in range(4):
            yard.paste(ImageOps.flip(turf) if i % 2 == 0 else turf, (0, i * 10))
        mask = Image.new("L", yard.size)
        ImageDraw.Draw(mask).polygon([(1, 0), (90, 0), (90, 31), (85, 39),
                                     (86, 63), (5, 63), (5, 36), (0, 28)], fill=255)
        plate.paste(yard, (46, 86), mask)
    return plate


def artwork(sheet):
    layouts = json.loads(LAYOUTS.read_text())
    for layout in layouts.values():
        name = layout["asset"]
        plate = station_plate(name)
        yield name, plate
        props = layout["props"]
        if name == "foothills":
            foreground = masked(plate, [prop["outline"] for prop in props[1:]])
            foreground.alpha_composite(meru_crop((300, 42, 956, 502), (91, 65)), (46, 86))
        else:
            foreground = masked(plate, [prop["outline"] for prop in props])
        yield f"{name}-foreground", foreground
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
    yield "locomotive", meru_stock(rolling_stock(train, engine, (74, 4, 291, 90)), (29, 579, 495, 782), 62)
    yield "coach", meru_stock(rolling_stock(train, coach, (289, 11, 553, 90)), (540, 586, 1230, 778), 61)


def coach_artwork(sheet):
    for layout in json.loads(COACH_LAYOUTS.read_text()).values():
        name = layout["asset"]
        plate = sheet.crop(layout["source"]).resize(COACH_SIZE, Image.Resampling.NEAREST).convert("RGBA")
        # Only remove review-sheet paper connected to the boundary. Enclosed lamps,
        # cushions and trim retain their original colours.
        paper = Image.new("L", plate.size)
        paper.putdata([255 if r >= 238 and g >= 223 and b >= 192 else 0
                       for r, g, b, _ in plate.getdata()])
        for x in range(plate.width):
            for y in (0, plate.height - 1):
                if paper.getpixel((x, y)) == 255:
                    ImageDraw.floodfill(paper, (x, y), 128)
        for y in range(plate.height):
            for x in (0, plate.width - 1):
                if paper.getpixel((x, y)) == 255:
                    ImageDraw.floodfill(paper, (x, y), 128)
        plate.paste((0, 0, 0, 0), mask=paper.point(lambda v: 255 if v == 128 else 0))
        if "alcoveCut" in layout:
            x, y, width, height = layout["alcoveCut"]
            # Replace the middle of the partition with the neighbouring approved floorboards.
            floor = plate.crop((x + width, y, x + 2 * width, y + height))
            plate.paste(floor, (x, y))
        props = layout["props"]
        if name == "foothills":
            foreground = masked(plate, [prop["outline"] for prop in props[1:]])
            foreground.alpha_composite(meru_crop((300, 42, 956, 502), (91, 65)), (46, 86))
        else:
            foreground = masked(plate, [prop["outline"] for prop in props])
        yield f"{name}-foreground", foreground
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


def preview_platforms(sheet):
    """Restore just the baked rolling-stock area using adjacent approved verge and track pixels."""
    track = native(sheet, CROPS["rail-head"]).crop((0, 36, 116, 76))
    for name, first in (("rail-head", 172), ("plateau", 184), ("foothills", 222)):
        plate = station_plate(name)
        width, height = plate.size
        verge = ImageOps.mirror(plate.crop((2 * first - width, 0, first, 36)))
        plate.paste(verge, (first, 0))
        tiled = Image.new("RGB", (width, track.height))
        for x in range(0, width, track.width):
            tiled.paste(track, (x, 0))
        plate.paste(tiled.crop((first, 0, width, track.height)), (first, 36))
        result = Image.new("RGB", (width, height + STATION_HEADROOM))
        result.paste(plate, (0, STATION_HEADROOM))
        result.paste(ImageOps.flip(plate.crop((0, 0, width, STATION_HEADROOM))), (0, 0))
        yield f"{name}-animation", result


def landscape_artwork(sheet):
    """Extract three narrow, mirrored bands per region and lighting palette."""
    width, height = LANDSCAPE_WIDTH, LANDSCAPE_HEIGHT
    atlas = Image.new("RGBA", (2 * width, 18 * height))
    for region, (top, bottom) in enumerate(((140, 289), (319, 479), (507, 664))):
        daytime = sheet.crop((198, top, 827, bottom)).resize((width, height), Image.Resampling.NEAREST)
        for light, (left, right) in enumerate(((198, 827), (854, 1515))):
            view = sheet.crop((left, top, right, bottom)).resize((width, height), Image.Resampling.NEAREST)
            far = view.crop((0, 0, width, 6)).resize((width, height), Image.Resampling.NEAREST)
            # Keep skyline, dark grass and tree tips from the approved pixels. Full lower rows
            # overlap, so movement of the upper planes cannot expose holes.
            for depth in range(3):
                layer = Image.new("RGBA", (width, height))
                if depth == 0:
                    layer.paste(far, (0, 0))
                else:
                    band = 5 if depth == 1 else 8
                    layer.paste(view.crop((0, band, width, height)), (0, band))
                    for x in range(width):
                        for y in (band - 2, band - 1):
                            r, g, b = daytime.getpixel((x, y))[:3]
                            luminance = (r * 2 + g * 3 + b) / 6
                            if luminance < (139 if depth == 1 else 113):
                                rgb = view.getpixel((x, y))[:3]
                                layer.putpixel((x, y), (*rgb, 255))
                row = ((region * 2 + light) * 3 + depth) * height
                atlas.paste(layer, (0, row))
                atlas.paste(ImageOps.mirror(layer), (width, row))
    yield "window-landscapes", atlas
    yield "exterior-landscapes", exterior_planes(sheet)
    # A cloud from the approved daytime panorama supplies the soft steam silhouette.
    cloud = sheet.crop((207, 147, 288, 170)).convert("RGBA")
    cloud.putalpha(Image.frombytes("L", cloud.size, bytes(
        255 if r > b + 10 and r > 208 else 0 for r, g, b, _ in cloud.getdata())))
    cloud = cloud.crop(cloud.getbbox()).resize((12, 4), Image.Resampling.NEAREST)
    yield "steam", Image.alpha_composite(Image.new("RGBA", cloud.size), cloud)


def exterior_planes(sheet):
    """Separate the three painted distances at native aspect, shared by day and night."""
    width, height = 600, 150
    atlas = Image.new("RGBA", (width, 18 * height))
    # Coordinates measured on a 400 x 100 reference. Trace the nearer terrain's skyline.
    regions = [
        (140, 289, (164, 0, 300, 49),
         [(0,33),(27,39),(48,36),(77,32),(91,32),(92,30),(123,30),(146,37),
          (174,46),(223,47),(263,49),(289,56),(327,56),(350,61),(399,63)]),
        (319, 479, (67, 0, 183, 43),
         [(0,41),(14,39),(25,42),(32,31),(43,27),(54,28),(62,33),(72,50),
          (100,49),(113,40),(131,44),(145,49),(168,48),(179,42),(195,50),
          (215,35),(253,33),(265,26),(280,26),(285,14),(314,13),(320,10),(399,7)]),
        (507, 664, (278, 0, 399, 63),
         [(0,28),(10,4),(18,26),(29,28),(38,8),(48,37),(61,22),(67,35),
          (75,3),(86,32),(99,48),(110,25),(120,43),(127,30),(141,58),(153,51),
          (165,32),(177,55),(187,43),(201,76),(219,59),(228,52),(238,72),
          (253,56),(268,86),(284,94),(297,84),(305,69),(316,91),(399,96)])
    ]
    for region, (top, bottom, vista, skyline) in enumerate(regions):
        terrain = Image.new("L", (width, height))
        outline = [(round(x * 1.5), round(y * 1.5)) for x, y in skyline]
        outline[-1] = (width - 1, outline[-1][1])
        ImageDraw.Draw(terrain).polygon(outline + [(width-1,height),(0,height)], fill=255)
        for night, (left, right) in enumerate(((198, 827), (854, 1515))):
            view = ImageOps.fit(sheet.crop((left, top, right, bottom)), (width, height),
                                method=Image.Resampling.NEAREST).convert("RGBA")
            far = view.crop(tuple(round(v * 1.5) for v in vista))
            # Enlarge uniformly, then reflect the available mountain vista across the panel.
            span = round(far.width * height / far.height)
            far = far.resize((span, height), Image.Resampling.NEAREST)
            mountain = Image.new("RGBA", view.size)
            for col in range(0, width, span):
                mountain.paste(ImageOps.mirror(far) if (col // span) % 2 else far, (col, 0))
            if not night:
                # Isolate dark grass and leaf clusters along the near verge. The same
                # alpha for both palettes prevents foliage crawling through the dusk blend.
                edges = [
                    [(0,66),(4,56),(15,57),(31,76),(54,73),(65,90),(91,83),(107,100),
                     (114,100),(126,79),(142,74),(162,82),(183,99),(285,100),(309,83),
                     (331,83),(344,100),(358,89),(383,75),(399,82)],
                    [(0,72),(20,72),(39,81),(63,88),(82,94),(108,100),(137,93),
                     (152,93),(178,100),(297,100),(318,88),(339,86),(351,73),(399,73)],
                    [(0,65),(19,69),(37,79),(57,89),(95,98),(114,100),(304,100),
                     (326,94),(348,89),(366,91),(386,77),(399,74)]
                ]
                foliage = Image.new("L", view.size)
                edge = [(round(x*1.5), round(y*1.5)) for x, y in edges[region]]
                edge[-1] = (width-1, edge[-1][1])
                ImageDraw.Draw(foliage).polygon(edge + [(width-1,height),(0,height)], fill=255)
                for y in range(height):
                    for x in range(width):
                        if foliage.getpixel((x, y)):
                            r, g, b, _ = view.getpixel((x, y))
                            if (r + 2*g + b) / 4 > 116 or g < .8 * r:
                                foliage.putpixel((x, y), 0)
                # Keep only rooted stems. This discards isolated dark terrain pixels.
                for x in range(width):
                    if foliage.getpixel((x,height-1)) == 255:
                        ImageDraw.floodfill(foliage,(x,height-1),128)
                foliage = foliage.point(lambda v: 255 if v == 128 else 0)
            middle, near = view.copy(), view.copy()
            middle.putalpha(terrain)
            near.putalpha(foliage)
            for depth, plane in enumerate((mountain, middle, near)):
                atlas.alpha_composite(plane, (0, ((region * 2 + night) * 3 + depth) * height))
    return atlas


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify committed runtime plates")
    parser.add_argument("--meru", action="store_true", help="only the foothill station and passenger stock")
    args = parser.parse_args()
    check = args.check
    with Image.open(SOURCE) as sheet, Image.open(COACH_SOURCE) as coaches, Image.open(LANDSCAPE_SOURCE) as landscapes:
        if sheet.size != (1774, 887):
            raise SystemExit(f"Unexpected railway source dimensions: {sheet.size}")
        if coaches.size != (1254, 1254):
            raise SystemExit(f"Unexpected coach source dimensions: {coaches.size}")
        if landscapes.size != (1536, 1024):
            raise SystemExit(f"Unexpected landscape source dimensions: {landscapes.size}")
        if not check:
            OUTPUT.mkdir(parents=True, exist_ok=True)
        stock = dict(artwork(sheet))
        stock.update(preview_platforms(sheet))
        # The still platform and the arriving train share the very same coach.
        # Align its central door to the registered boarding cell.
        layout = json.loads(LAYOUTS.read_text())["station_meru_foothills"]
        door = layout["boarding"][0] * 8 + 4
        plate = stock["foothills-animation"].crop((0, STATION_HEADROOM, 288, STATION_HEADROOM + 271))
        coach = stock["coach"]
        plate.paste(coach, (door - 128, 67 - coach.height), coach)
        stock["foothills"] = plate
        if args.meru:
            selected = ((key, stock[key]) for key in
                        ("foothills", "foothills-foreground", "foothills-animation", "locomotive", "coach"))
        else:
            selected = (*stock.items(), *coach_artwork(coaches), *cutaway_artwork(),
                        *landscape_artwork(landscapes))
        for name, plate in selected:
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
