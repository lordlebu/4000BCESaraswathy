"""Native pixel artwork for the approved passenger-train cutaway composition."""
import math
import random

from PIL import Image, ImageDraw


OUTLINE = "#211915"
IRON = "#37302e"
IRON_LIGHT = "#6a5950"
BRASS = "#b47740"
GLINT = "#e9b878"


def patina(image, bounds, palette, seed):
    """Small shaded pixel clusters on broad surfaces, leaving silhouettes and fittings crisp."""
    rng = random.Random(seed)
    allowed = {tuple(bytes.fromhex(color[1:])) for color in palette}
    pixels = image.load()
    x0, y0, x1, y1 = bounds
    for y in range(y0, y1):
        shade = rng.randrange(-5, 8)
        for x in range(x0, x1):
            if (x - x0) % 3 == 0:
                fleck = rng.choice((-11, -6, -3, 0, 0, 4, 8, 12))
            r, g, b, alpha = pixels[x, y]
            if alpha and (r, g, b) in allowed:
                pixels[x, y] = tuple(max(0, min(255, channel + shade + fleck)) for channel in (r, g, b)) + (alpha,)


def rear_wall():
    wall = Image.new("RGBA", (264, 43))
    draw = ImageDraw.Draw(wall)
    draw.rectangle((5, 4, 258, 42), fill="#6a381c")
    rng = random.Random(316)
    x = 9
    while x < 256:
        width = min(rng.randint(5, 9), 256 - x)
        shade = rng.randint(-12, 13)
        for strip in range(1, width):
            light = shade + (17 if strip == 1 else 5 if strip < 4 else -6)
            draw.line((x + strip, 8, x + strip, 42), fill=(164 + light, 84 + light, 34 + light // 2))
        for _ in range(4):
            grain_x = x + rng.randrange(width)
            y = rng.randrange(8, 40)
            if grain_x != x:
                draw.line((grain_x, y, grain_x, min(y + rng.randrange(1, 8), 42)),
                          fill=(153 + shade, 75 + shade, 31 + shade // 2))
        x += width
    draw.rectangle((8, 2, 255, 8), fill=OUTLINE)
    draw.rectangle((9, 3, 254, 7), fill=BRASS)
    draw.line((10, 4, 253, 4), fill=GLINT, width=2)
    for x in (2, 253):
        draw.polygon([(x, 37), (x, 8), (x + 3, 4), (x + 5, 4), (x + 5, 0),
                      (x + 12, 0), (x + 12, 37)], fill=OUTLINE)
        draw.rectangle((x + 3, 7, x + 9, 35), fill="#ac6d36")
        draw.line((x + 4, 9, x + 4, 35), fill="#e2a65e", width=2)
        draw.rectangle((x + 5, 1, x + 11, 7), fill=GLINT, outline=OUTLINE)
    # Keep the lower ends of the original posts and fittings. Cover the old upper trim
    # only between the posts, then place the untouched window frames over this layer.
    draw.rectangle((0, 37, 10, 42), fill=(0, 0, 0, 0))
    draw.rectangle((253, 37, 263, 42), fill=(0, 0, 0, 0))
    patina(wall, (2, 1, 262, 36), (BRASS, GLINT, "#ac6d36", "#e2a65e"), 3)
    return wall


def rim(phase):
    wheel = Image.new("RGBA", (25, 25))
    draw = ImageDraw.Draw(wheel)
    for inset, color in enumerate((OUTLINE, "#5a4840", "#a18770", "#634c40", "#2e2422", "#1b1718")):
        draw.ellipse((inset, inset, 24 - inset, 24 - inset), fill=color)
    draw.arc((2, 2, 22, 22), 187, 311, fill="#d6ae87")
    draw.arc((2, 2, 22, 22), 12, 156, fill="#b79072")
    for spoke in range(8):
        angle = (spoke / 8 + phase / 32) * math.tau
        x = round(12 + math.cos(angle) * 8)
        y = round(12 + math.sin(angle) * 8)
        draw.line((12, 12, x, y), fill="#715746", width=2)
        draw.line((12, 11, x, y - 1), fill="#b89777")
    draw.ellipse((8, 8, 16, 16), fill=OUTLINE)
    draw.ellipse((9, 9, 15, 15), fill=BRASS, outline=IRON_LIGHT)
    draw.point((11, 11), fill=GLINT)
    return wheel


def running_gear():
    gear = Image.new("RGBA", (264, 24))
    draw = ImageDraw.Draw(gear)
    draw.polygon([(4, 2), (259, 2), (256, 9), (247, 11), (16, 11), (10, 8)], fill=OUTLINE)
    draw.rectangle((11, 3, 252, 6), fill=IRON)
    draw.line((14, 3, 249, 3), fill=IRON_LIGHT)
    for left, right in ((28, 99), (165, 236)):
        draw.polygon([(left - 3, 5), (right + 3, 5), (right, 18), (right - 13, 15),
                      (left + 15, 18), (left, 17)], fill=IRON, outline=OUTLINE)
        draw.line([(left, 10), (left + 9, 7), (left + 20, 8), (left + 29, 14),
                   (right - 24, 14), (right - 14, 8), (right - 4, 10)], fill=IRON_LIGHT, width=2)
        center = (left + right) // 2
        draw.rectangle((center - 7, 8, center + 7, 22), fill=OUTLINE, outline=IRON_LIGHT)
        for y in (10, 13, 16, 19):
            draw.line((center - 5, y, center + 5, y), fill="#a18972")
            draw.line((center - 5, y + 1, center + 5, y + 1), fill="#4d3e36")
        for x in (left + 8, right - 8):
            draw.point((x, 11), fill="#b99879")
    return gear


def closed_coach():
    body = Image.new("RGBA", (264, 70))
    draw = ImageDraw.Draw(body)
    draw.polygon([(2, 19), (4, 12), (12, 5), (22, 1), (242, 1), (251, 6),
                  (259, 13), (262, 20), (262, 25), (258, 26), (258, 68), (5, 68), (5, 26), (2, 25)],
                 fill=OUTLINE)
    draw.rounded_rectangle((4, 3, 259, 25), radius=12, fill="#342d30", outline="#aa7a50", width=2)
    draw.rounded_rectangle((7, 8, 256, 22), radius=7, fill="#50434a")
    draw.rectangle((9, 16, 254, 22), fill="#625153")
    draw.line((15, 16, 247, 16), fill="#806b67")
    for x in range(16, 251, 11):
        draw.line((x, 8, x - 3, 21), fill="#30282b")
        draw.line((x + 1, 8, x - 2, 21), fill="#8b7368")
    draw.rectangle((6, 24, 257, 66), fill="#603117")
    draw.rectangle((7, 24, 256, 28), fill=BRASS)
    draw.line((8, 25, 255, 25), fill=GLINT)
    for x in range(13, 249, 34):
        draw.rectangle((x, 29, x + 29, 63), fill="#8f4923", outline=OUTLINE)
        draw.rectangle((x + 4, 31, x + 25, 51), fill="#4c3528", outline=BRASS)
        draw.rectangle((x + 6, 33, x + 23, 48), fill="#91a6b4")
        ridge = (x // 34) % 3
        draw.polygon([(x + 6, 45), (x + 10, 40 + ridge), (x + 15, 44), (x + 19, 43 - ridge),
                      (x + 23, 45), (x + 23, 48), (x + 6, 48)], fill="#b79b88")
        draw.line((x + 6, 47, x + 23, 47), fill="#d4af7e")
        draw.point((x + 10 + ridge, 47), fill="#766b4e")
        draw.line((x + 6, 34, x + 22, 34), fill="#e1ded4")
        draw.rectangle((x + 4, 54, x + 25, 61), fill="#713716", outline="#c7834d")
        draw.line((x + 1, 30, x + 1, 61), fill="#d49552")
        for board in range(x + 7, x + 25, 4):
            draw.line((board, 56, board, 60), fill="#a4552b")
    draw.rectangle((6, 64, 257, 67), fill="#d39151")
    draw.line((8, 65, 255, 65), fill="#efbd7c")
    patina(body, (5, 4, 257, 24), ("#342d30", "#50434a", "#625153", "#806b67"), 11)
    patina(body, (6, 24, 258, 67), (BRASS, "#603117", "#8f4923", "#713716", "#d39151"), 29)
    return body


def locomotive():
    engine = Image.new("RGBA", (144, 92))
    draw = ImageDraw.Draw(engine)
    draw.polygon([(0, 90), (15, 69), (23, 69), (23, 87), (138, 87), (142, 79),
                  (142, 20), (139, 15), (98, 15), (93, 21), (93, 32), (17, 32),
                  (10, 42), (10, 64), (15, 68), (15, 88)], fill=OUTLINE)
    draw.polygon([(2, 88), (16, 70), (22, 70), (21, 88)], fill="#8c3f2d", outline="#512c24")
    for x in range(3, 20, 4):
        draw.line((x, 87, min(x + 10, 20), 72), fill="#d08b60")
    draw.rounded_rectangle((8, 36, 106, 66), radius=10, fill="#383231", outline=BRASS, width=2)
    draw.rounded_rectangle((12, 39, 103, 47), radius=4, fill="#686064")
    draw.line((13, 46, 101, 46), fill="#585051", width=2)
    draw.line((12, 49, 101, 49), fill="#494041", width=3)
    draw.line((15, 40, 97, 40), fill="#918380")
    draw.line((15, 58, 101, 58), fill="#221c1b", width=2)
    for x in (20, 47, 77):
        draw.line((x, 37, x, 64), fill=BRASS, width=3)
        draw.line((x, 39, x, 51), fill=GLINT)
        for y in (41, 47, 54, 62):
            draw.point((x + 3, y), fill="#a47c5e")
    draw.rectangle((20, 16, 30, 39), fill=IRON, outline=OUTLINE)
    draw.line((22, 17, 22, 35), fill=IRON_LIGHT, width=2)
    draw.rounded_rectangle((16, 12, 34, 18), radius=2, fill=BRASS, outline=OUTLINE)
    draw.line((18, 14, 32, 14), fill=GLINT)
    for x, y in ((48, 23), (76, 26)):
        draw.rounded_rectangle((x - 7, y, x + 7, 39), radius=4, fill=BRASS, outline=OUTLINE)
        draw.line((x - 4, y + 3, x + 4, y + 3), fill=GLINT)
        draw.rectangle((x - 6, y + 8, x + 6, 36), fill=IRON)
    draw.rectangle((94, 26, 137, 76), fill="#784021", outline=OUTLINE)
    draw.rounded_rectangle((91, 12, 141, 28), radius=4, fill="#50434a", outline=OUTLINE, width=2)
    draw.line((96, 15, 137, 15), fill="#8b7469")
    for x in range(96, 140, 8):
        draw.line((x, 16, x - 1, 24), fill="#2e292c")
    draw.line((96, 25, 137, 25), fill=BRASS, width=2)
    draw.rectangle((100, 32, 132, 55), fill="#57341e", outline=BRASS, width=2)
    for x in (104, 118):
        draw.rectangle((x, 36, x + 10, 51), fill="#627b94", outline="#312b2a")
        draw.polygon([(x + 2, 47), (x + 8, 40), (x + 8, 43), (x + 2, 51)], fill="#b5c5cd")
    draw.rectangle((100, 58, 132, 69), fill="#4a2c1c", outline=BRASS)
    draw.line([(18, 60), (18, 65), (44, 65), (44, 55), (82, 55), (82, 45), (93, 45)], fill=GLINT, width=2)
    draw.rectangle((23, 71, 142, 77), fill="#5e3128", outline=OUTLINE)
    draw.line((26, 72, 139, 72), fill="#b97c58")
    draw.rectangle((25, 78, 139, 86), fill=IRON, outline=OUTLINE)
    draw.line((29, 80, 135, 80), fill=IRON_LIGHT)
    patina(engine, (7, 14, 141, 86), (IRON, IRON_LIGHT, BRASS, "#383231", "#494041", "#585051",
                                    "#686064", "#50434a", "#784021", "#5e3128", "#b97c58"), 41)
    return engine


def track_tile():
    track = Image.new("RGBA", (96, 26))
    draw = ImageDraw.Draw(track)
    rng = random.Random(314)
    for x in range(96):
        for y in range(4, 26):
            if y < 22 or rng.randrange(6) >= y - 21:
                draw.point((x, y), fill=rng.choice(("#957965", "#a6876f", "#b7977d", "#664d40", "#c39f80")))
    for x in range(1, 96, 12):
        draw.polygon([(x + 2, 5), (x + 8, 5), (x + 9, 22), (x, 22)], fill="#5a3525", outline="#3a2822")
        draw.line((x + 1, 20, x + 8, 20), fill="#ad6e45", width=2)
    for y in (5, 13):
        draw.rectangle((0, y, 95, y + 4), fill="#34282a")
        draw.line((0, y, 95, y), fill="#b5a295")
        draw.line((0, y + 1, 95, y + 1), fill="#6b5852")
    return track


def cutaway_artwork():
    coupling = Image.new("RGBA", (24, 14))
    draw = ImageDraw.Draw(coupling)
    draw.rectangle((0, 4, 23, 9), fill=OUTLINE)
    draw.rectangle((1, 5, 22, 7), fill=IRON_LIGHT)
    for x in (5, 13):
        draw.rounded_rectangle((x, 2, x + 4, 12), radius=1, fill=IRON, outline=OUTLINE)
        draw.line((x + 1, 3, x + 1, 10), fill="#9e8268")
    atlas = Image.new("RGBA", (264, 295))
    for image, row in ((rear_wall(), 0), (closed_coach(), 43), (running_gear(), 113),
                       (locomotive(), 137), (coupling, 254), (track_tile(), 268)):
        atlas.paste(image, (0, row))
    for phase in range(4):
        atlas.paste(rim(phase), (phase * 25, 229))
    yield "cutaway-perimeter", atlas
