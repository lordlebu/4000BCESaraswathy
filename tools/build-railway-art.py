#!/usr/bin/env python3
"""Extract native-scale station plates from the approved, character-free review sheet."""
import argparse
from io import BytesIO
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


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


def cutaway_artwork(exterior, engine, interiors):
    """Compose the cutaway perimeter from the approved teak and rolling-stock pixels."""
    closed = exterior.copy()
    # The station sprite has its steps down. Replace just the boarding bay with a window bay.
    closed.paste(exterior.crop((75, 25, 105, 60)), (116, 25))
    closed.paste(exterior.crop((80, 60, 110, 68)), (116, 60))
    # The body ends before its coupling. Use a common coupling between all sections.
    closed.paste((0, 0, 0, 0), (257, 59, 264, 67))
    coupling = Image.new("RGBA", (13, 13))
    pin = ImageDraw.Draw(coupling)
    pin.rectangle((0, 4, 12, 8), fill="#302823")
    pin.rectangle((1, 5, 11, 6), fill="#776357")
    pin.rounded_rectangle((2, 2, 5, 10), radius=1, fill="#463a33", outline="#282220")
    pin.rounded_rectangle((8, 2, 11, 10), radius=1, fill="#463a33", outline="#282220")
    pin.line((3, 3, 3, 8), fill="#9c8570")
    pin.line((9, 3, 9, 8), fill="#9c8570")
    gear = Image.new("RGBA", (264, 21))
    wheel = masked(engine, [[(120, 74), (122, 68), (126, 65), (132, 65), (136, 68), (138, 74),
                             (136, 80), (132, 83), (126, 83), (122, 80)]]).crop((120, 65, 139, 84))
    for center in (38, 70, 194, 226):
        gear.alpha_composite(wheel, (center - 9, 2))
    beams = ImageDraw.Draw(gear)
    beams.rectangle((10, 1, 253, 5), fill="#302823")
    beams.line((15, 5, 248, 5), fill="#6c5647")
    for left, right in ((29, 79), (185, 235)):
        beams.rounded_rectangle((left, 6, right, 10), radius=1, fill="#3e3430", outline="#292421")
        beams.line((left + 3, 7, right - 3, 7), fill="#756150")
    gear.alpha_composite(closed.crop((7, 62, 255, 68)), (7, 0))
    atlas = Image.new("RGBA", (264, 160))
    atlas.paste(closed.crop((0, 0, 264, 62)), (0, 0))
    atlas.paste(gear, (0, 62))
    atlas.paste(coupling, (0, 83))
    for row, interior in enumerate(interiors):
        wall = Image.new("RGBA", (264, 32))
        timber = interior.crop((12, 11, 25, 24) if row == 0 else (229, 9, 242, 19))
        for y in range(7, 32, timber.height):
            for x in range(9, 255, timber.width):
                board = timber if x % 2 else ImageOps.mirror(timber)
                wall.paste(board.crop((0, 0, min(board.width, 255 - x), min(board.height, 32 - y))), (x, y))
        rail = interior.crop((45, 2, 68, 7))
        for x in range(17, 247, rail.width):
            wall.alpha_composite(rail, (x, 24))
        # Retain the rounded end uprights and cap from each original cabin.
        for x, width in ((0, 17), (247, 17)):
            post = interior.crop((x, 8, x + width, 21))
            for y in (7, 20):
                wall.alpha_composite(post.crop((0, 0, width, min(post.height, 32 - y))), (x, y))
        for x in ((28, 77, 130, 183, 234) if row == 0 else (28, 74, 130, 180, 213, 234)):
            post = interior.crop((99, 8, 104, 21) if row == 0 else (49, 8, 54, 21))
            wall.alpha_composite(post, (x, 7))
            wall.alpha_composite(post.crop((0, 0, 5, 12)), (x, 20))
        wall.alpha_composite(interior.crop((0, 0, 264, 8)), (0, 0))
        atlas.paste(wall, (0, 96 + row * 32))
    yield "cutaway-perimeter", atlas


def preview_platforms(sheet):
    """Restore just the baked rolling-stock area using adjacent approved verge and track pixels."""
    track = native(sheet, CROPS["rail-head"]).crop((0, 36, 116, 76))
    for name, first in (("rail-head", 172), ("plateau", 184), ("foothills", 222)):
        plate = native(sheet, CROPS[name])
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
    check = parser.parse_args().check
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
        interiors = dict(coach_artwork(coaches))
        cutaway = cutaway_artwork(stock["coach"], stock["locomotive"], (interiors["coach-a"], interiors["coach-b"]))
        for name, plate in (*stock.items(), *interiors.items(), *cutaway, *preview_platforms(sheet), *landscape_artwork(landscapes)):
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
