"""Draw the native-pixel Gorur Gari component atlas used in the expedition."""
from argparse import ArgumentParser
from pathlib import Path

from PIL import Image, ImageDraw

FRAME = (80, 64)
ANCHOR = (40, 40)
INK = "#39271f"
DARK = "#613a28"
WOOD = "#995a35"
LIGHT = "#bf8250"
GOLD = "#dda764"
HIDE = "#c6bbae"
CREAM = "#e4dbcb"
SHADE = "#a99988"
HORN = "#dfc89b"
ROPE = "#e3bd80"


def vehicle_atlas():
    atlas = Image.new("RGBA", (FRAME[0] * 4, FRAME[1] * 6))

    def draw_frame(col, row, paint):
        image = Image.new("RGBA", FRAME)
        pen = ImageDraw.Draw(image)

        def coord(x, y):
            return ANCHOR[0] + x, ANCHOR[1] + y

        def fill(x, y, w, h, color):
            pen.rectangle([coord(x, y), coord(x + w - 1, y + h - 1)], fill=color)

        def polygon(points, color, outline=None):
            pen.polygon([coord(x, y) for x, y in points], fill=color, outline=outline)

        def line(points, color, width=1):
            pen.line([coord(x, y) for x, y in points], fill=color, width=width)

        paint(fill, polygon, line)
        atlas.paste(image, (col * FRAME[0], row * FRAME[1]))

    def cart(face, fill, polygon, line):
        if face in ("up", "down"):
            # Two edge-on solid wheels, a plank bed and the warm rim of its load box.
            for x in (-23, 17):
                polygon([(x + 2, -10), (x + 5, -10), (x + 7, -6), (x + 7, 12),
                         (x + 5, 15), (x + 2, 15), (x, 11), (x, -6)], DARK, INK)
                fill(x + 2, -5, 3, 17, WOOD)
                fill(x + 2, -4, 1, 13, LIGHT)
                fill(x + 1, 5, 6, 3, INK)
            polygon([(-17, -19), (17, -19), (20, -13), (20, 10), (16, 15),
                     (-16, 15), (-20, 10), (-20, -13)], DARK, INK)
            fill(-16, -16, 33, 26, WOOD)
            for y in (-13, -7, -1, 5):
                fill(-15, y, 31, 1, DARK)
                fill(-14, y + 1, 27, 2, LIGHT)
                fill(-12, y + 4, 8, 1, GOLD)
            for x in (-17, 15):
                fill(x, -19, 3, 31, LIGHT)
                fill(x + 2, -18, 1, 28, GOLD)
            rim = 9 if face == "down" else -18
            fill(-16, rim, 33, 5, DARK)
            fill(-15, rim, 31, 2, LIGHT)
            fill(-14, rim + 1, 1, 2, GOLD)
            fill(13, rim + 1, 1, 2, GOLD)
        else:
            for x in (-15, 9):
                polygon([(x - 4, -1), (x + 4, -1), (x + 7, 2), (x + 7, 10),
                         (x + 4, 13), (x - 4, 13), (x - 7, 10), (x - 7, 2)], DARK, INK)
            polygon([(-23, -21), (20, -21), (24, -17), (24, -8), (20, 2),
                     (-21, 2), (-24, -5), (-24, -17)], WOOD, INK)
            fill(-21, -19, 42, 9, LIGHT)
            fill(-19, -17, 39, 2, GOLD)
            fill(-23, -9, 46, 4, DARK)
            fill(-20, -7, 42, 4, LIGHT)
            for x in (-16, -6, 6, 16):
                fill(x, -8, 2, 8, DARK)
                fill(x + 1, -6, 1, 4, GOLD)
            for x in (-14, 14):
                polygon([(x - 5, -2), (x + 5, -2), (x + 9, 2), (x + 9, 11),
                         (x + 5, 15), (x - 5, 15), (x - 9, 11), (x - 9, 2)], DARK, INK)
                polygon([(x - 4, 1), (x + 4, 1), (x + 6, 4), (x + 6, 9),
                         (x + 4, 12), (x - 4, 12), (x - 6, 9), (x - 6, 4)], WOOD)
                fill(x - 4, 4, 9, 1, LIGHT)
                fill(x - 3, 7, 7, 2, DARK)
                fill(x - 1, 6, 3, 3, GOLD)
            hitch = 20 if face == "right" else -25
            fill(hitch, -8, 6, 3, INK)
            fill(hitch + 1, -7, 4, 1, GOLD)

    def ox(face, stride, fill, polygon, line):
        if face in ("up", "down"):
            for i, x in enumerate((-9, 5)):
                end = 14 + (stride if i == 0 else -stride)
                fill(x, 2, 5, end - 1, INK)
                fill(x + 1, 4, 3, end - 5, SHADE)
            polygon([(-8, -22), (7, -22), (12, -16), (13, 3), (8, 10),
                     (-8, 10), (-13, 3), (-12, -16)], HIDE, INK)
            polygon([(-7, -20), (6, -20), (10, -14), (9, -5), (-9, -5), (-10, -13)], CREAM)
            line([(-10, 0), (-7, 6), (6, 6), (10, 1)], SHADE)
            if face == "down":
                polygon([(-8, -5), (-14, -7), (-17, -13), (-15, -16), (-12, -10), (-7, -12)], HORN, INK)
                polygon([(8, -5), (14, -7), (17, -13), (15, -16), (12, -10), (7, -12)], HORN, INK)
                polygon([(-8, -7), (8, -7), (11, 0), (9, 8), (6, 12), (-6, 12), (-9, 8), (-11, 0)], CREAM, INK)
                fill(-7, 0, 2, 3, INK)
                fill(6, 0, 2, 3, INK)
                fill(-6, 7, 13, 4, SHADE)
                fill(-4, 8, 2, 1, DARK)
                fill(3, 8, 2, 1, DARK)
            else:
                polygon([(-7, -16), (-14, -19), (-16, -25), (-14, -27), (-10, -22), (-5, -22)], HORN, INK)
                polygon([(7, -16), (14, -19), (16, -25), (14, -27), (10, -22), (5, -22)], HORN, INK)
                line([(0, -4), (1, 3), (4, 9)], DARK, 2)
                fill(3, 8, 3, 3, INK)
        else:
            sign = 1 if face == "right" else -1

            def mirror(points):
                return [(sign * x, y) for x, y in points]

            def block(x, y, w, h, color):
                fill(x if sign > 0 else 1 - x - w, y, w, h, color)

            for i, x in enumerate((-14, -7, 6, 12)):
                end = 13 + (stride if i % 2 else -stride)
                block(x, -2, 4, end + 2, INK)
                block(x + 1, 1, 2, end - 3, SHADE)
            polygon(mirror([(-18, -16), (-14, -20), (-4, -20), (1, -25), (8, -24), (13, -18),
                            (14, -7), (9, 2), (-11, 3), (-17, -2)]), HIDE, INK)
            polygon(mirror([(-16, -15), (-12, -18), (-4, -17), (1, -22), (7, -22), (11, -17),
                            (8, -11), (-12, -10)]), CREAM)
            polygon(mirror([(-15, -4), (-10, -1), (6, -1), (10, -6), (8, -8), (-12, -8)]), SHADE)
            block(-9, -11, 4, 1, CREAM)
            block(2, -18, 4, 1, CREAM)
            line(mirror([(-18, -14), (-21, -9), (-21, -1)]), DARK, 2)
            polygon(mirror([(10, -15), (13, -22), (17, -24), (16, -20), (15, -16), (21, -13),
                            (24, -7), (22, -3), (16, -4), (11, -9)]), CREAM, INK)
            block(17, -13, 2, 2, INK)
            block(19, -7, 4, 2, SHADE)
            block(21, -7, 1, 1, INK)
            line(mirror([(11, -13), (13, -9), (14, -3)]), DARK, 2)
            block(12, -7, 2, 2, GOLD)

    def yoke(face, fill, polygon, line):
        if face in ("up", "down"):
            sign = 1 if face == "down" else -1
            for x in (-8, 7):
                line([(x, -10 * sign), (x + 1, 7 * sign)], INK, 4)
                line([(x, -10 * sign), (x + 1, 7 * sign)], WOOD, 2)
            bar = 5 * sign
            fill(-12, bar - 2, 25, 5, INK)
            fill(-11, bar - 1, 23, 3, LIGHT)
            for x in (-9, 7):
                fill(x, bar - 2, 2, 5, ROPE)
        else:
            sign = 1 if face == "right" else -1
            for y in (-7, 0):
                line([(-11 * sign, y), (12 * sign, y + 1)], INK, 4)
                line([(-11 * sign, y), (12 * sign, y + 1)], LIGHT, 2)
            line([(8 * sign, -10), (8 * sign, 4)], ROPE, 2)

    def cargo(face, fill, polygon, line):
        narrow = face in ("up", "down")
        width = 12 if narrow else 16
        polygon([(-width, -8), (-width, -19), (-width + 4, -23), (width - 4, -23),
                 (width, -19), (width, -8), (width - 3, -5), (-width + 3, -5)], GOLD, INK)
        fill(-width + 2, -10, width * 2 - 3, 3, LIGHT)
        fill(-width + 4, -21, width * 2 - 7, 2, ROPE)
        for x in (-5, 4):
            fill(x, -23, 2, 17, DARK)
            fill(x, -23, 1, 16, ROPE)
        fill(-width + 1, -15, width * 2 - 1, 2, ROPE)
        knot = {"down": -1, "up": 1, "right": width - 6, "left": 3 - width}[face]
        fill(knot, -16, 3, 4, CREAM)
        fill(knot + 2, -13, 1, 2, DARK)

    for col, face in enumerate(("down", "up", "right", "left")):
        draw_frame(col, 0, lambda *draw: cart(face, *draw))
        for row, stride in enumerate((0, -2, 2), start=1):
            draw_frame(col, row, lambda *draw: ox(face, stride, *draw))
        draw_frame(col, 4, lambda *draw: yoke(face, *draw))
        draw_frame(col, 5, lambda *draw: cargo(face, *draw))
    return atlas


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = Path(__file__).resolve().parent.parent / "assets" / "expedition-vehicle.png"
    atlas = vehicle_atlas()
    if args.check:
        with Image.open(target) as current:
            if (current.mode, current.size, current.tobytes()) != (atlas.mode, atlas.size, atlas.tobytes()):
                raise SystemExit("Expedition vehicle atlas differs from its native-pixel source")
    else:
        atlas.save(target, optimize=True)
