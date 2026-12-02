"""Extract the approved pose and prop review plates at the courtyard's pixel scale."""
import argparse
import io
import json
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets/source/archery'
OUTPUT = ROOT / 'assets/archery'
CELL = (44, 42)
FOOT = (22, 41)
HAND_CELL = 9
ARROW_LENGTH = 18
ARROW_CELL = 41
ARROW_ANGLES = 32
SCALE = 4.75
X = [(212, 366), (388, 545), (604, 770), (783, 942),
     (1007, 1161), (1180, 1344), (1394, 1555), (1570, 1728)]
Y = [(117, 323), (364, 564), (623, 817)]
BODY_X = [
    [285, 455, 689, 857, 1068, 1244, 1480, 1663],
    [285, 453, 687, 853, 1069, 1247, 1483, 1661],
    [284, 454, 689, 853, 1076, 1243, 1489, 1658],
]
GRIP = [
    [(337, 244), (506, 266), (626, 197), (801, 230), (1123, 222), (1301, 260), (1423, 222), (1601, 260)],
    [(334, 486), (506, 510), (625, 432), (801, 470), (1134, 465), (1306, 501), (1420, 466), (1604, 500)],
    [(334, 733), (501, 759), (629, 681), (800, 724), (1128, 709), (1300, 748), (1428, 708), (1604, 749)],
]

PULL = [
    [(246, 218), (417, 246), (736, 211), (905, 243), (1084, 228), (1258, 268), (1464, 228), (1641, 265)],
    [(246, 465), (417, 500), (736, 454), (903, 485), (1093, 470), (1268, 506), (1459, 471), (1641, 510)],
    [(247, 706), (421, 739), (724, 702), (895, 738), (1086, 717), (1256, 751), (1465, 713), (1645, 752)],
]
LOW_GRIP = [
    [(310, 259), (484, 283), (657, 262), (821, 279), (1098, 255), (1272, 282), (1451, 255), (1631, 280)],
    [(309, 498), (480, 520), (660, 500), (820, 514), (1101, 498), (1280, 520), (1451, 499), (1630, 520)],
    [(310, 738), (482, 772), (658, 736), (826, 759), (1098, 740), (1273, 770), (1452, 736), (1629, 769)],
]

# Source swatches for the adult-m action art, paired with the overworld body's existing
# skin and shoulder-dye slots. Leave outlines, hair, eyes and the cream garment alone.
SKIN = ('#a65e38', '#cc7b49', '#ea9552', '#f2b576', '#fac897')
SASH = ('#352f43', '#4e4462', '#574d6b', '#61597d')


def lightness(rgb):
    return max(rgb[:3]) + min(rgb[:3])


def ramp(colours):
    return [ImageColor.getrgb(colour) for colour in colours]


def shade(pixel, colours):
    return (*min(colours, key=lambda colour: abs(lightness(colour) - lightness(pixel))), pixel[3])


def skin(pixel):
    r, g, b, a = pixel
    return a and r >= 118 and r - g >= 12 and g - b >= 13


def adult_colours(image, column, grip, hand, top):
    skin_ramp, sash_ramp = ramp(SKIN), ramp(SASH)
    facing = column // 2
    face_x = (13, 13, 17, 9)[facing]
    for y in range(CELL[1]):
        for x in range(CELL[0]):
            pixel = image.getpixel((x, y))
            r, g, b, a = pixel
            on_face = (facing != 1 and face_x <= x <= face_x + 17 and top + 5 <= y <= top + 18)
            near_hand = any(abs(x - px) <= 5 and abs(y - py) <= 3 for px, py in (grip, hand))
            if skin(pixel) and (on_face or near_hand):
                image.putpixel((x, y), shade(pixel, skin_ramp))
            elif a and top + 15 <= y <= 38 and 34 <= r <= 145 and b >= r + 4 and b >= g + 7:
                image.putpixel((x, y), shade(pixel, sash_ramp))


def split_hand(body, hand, grip, row, column):
    hx, hy = hand
    facing = column // 2
    # Select the small skin cluster around the authored hand point and its one-pixel edge.
    # The side poses overlap the torso, so restore the handful of covered sleeve pixels there.
    inside = [(x, y) for x in range(hx - 3, hx + 4) for y in range(hy - 2, hy + 3)
              if skin(body.getpixel((x, y)))]
    hand_art = Image.new('RGBA', (HAND_CELL, HAND_CELL))
    half = HAND_CELL // 2
    sleeve = ImageColor.getrgb(('#263d61', '#846743', '#4e4462')[row])
    for x in range(hx - half, hx + half + 1):
        for y in range(hy - half, hy + half + 1):
            pixel = body.getpixel((x, y))
            if not pixel[3] or not any(abs(x - sx) <= 1 and abs(y - sy) <= 1 for sx, sy in inside):
                continue
            # Keep the upper-arm seam on the body side of the cut.
            if facing < 2 and (x - hx) * (-1 if hx < FOOT[0] else 1) < -2:
                continue
            hand_art.putpixel((x - hx + half, y - hy + half), pixel)
            fixed_arm = facing >= 2 and abs(y - grip[1]) <= 1 and min(FOOT[0], grip[0]) <= x <= max(FOOT[0], grip[0])
            on_torso = facing >= 2 and abs(x - FOOT[0]) <= 5
            body.putpixel((x, y), (*sleeve, 255) if fixed_arm or on_torso else (0, 0, 0, 0))
    if not hand_art.getbbox():
        raise ValueError(f'Missing draw hand for row {row}, column {column}')
    side = -1 if hx < FOOT[0] else 1
    attachment = (FOOT[0] + side * 4, hy + 3) if facing < 2 else (hx - (1 if grip[0] > hx else -1) * 3, hy + 3)
    return hand_art, attachment


def fold_bow_arm(body, resting, hand, *, left=False, front=False):
    """Restore the resting outline only where the raised arm leaves the body."""
    gx, gy = hand
    for y in range(gy - 4, gy + (5 if front else 10)):
        row = resting.crop((0, y, CELL[0], y + 1)).getbbox()
        if not row:
            continue
        contour = row[0] if left else row[2] - 1
        edge = min(contour, FOOT[0] + 7) if front else contour
        outside = range(edge) if left else range(edge + 1, CELL[0])
        if (left and edge <= gx) or (not left and edge >= gx):
            continue
        if not any(body.getpixel((x, y))[3] for x in outside):
            continue
        for x in outside:
            body.putpixel((x, y), (0, 0, 0, 0))
        if body.getpixel((edge, y))[3]:
            body.putpixel((edge, y), resting.getpixel((contour, y)))


def compact_fist(source, centre):
    x, y = centre
    shades = [pixel for pixel in (source.getpixel((px, py))
                                  for px in range(x - 3, x + 4) for py in range(y - 2, y + 3))
              if skin(pixel)]
    if not shades:
        raise ValueError('Missing paint for a foreshortened hand')
    shades.sort(key=lightness)
    fist = Image.new('RGBA', (5, 5))
    draw = ImageDraw.Draw(fist)
    draw.rounded_rectangle((0, 0, 4, 4), radius=1, fill=shades[len(shades) // 2], outline='#39261f')
    draw.line((1, 3, 3, 3), fill=shades[0])
    return fist


def arrow_sprite():
    image = Image.new('RGBA', (ARROW_CELL, ARROW_CELL))
    draw = ImageDraw.Draw(image)
    tip = ARROW_CELL // 2
    tail = tip - ARROW_LENGTH
    draw.line((tail, tip, tip, tip), fill='#65462e')
    draw.line((tail + 4, tip, tip - 4, tip), fill='#ac7949')
    draw.line((tail + 2, tip - 1, tail + 4, tip - 1), fill='#ac9274')
    draw.line((tail + 1, tip + 1, tail + 3, tip + 1), fill='#887461')
    draw.polygon([(tip - 3, tip - 1), (tip, tip), (tip - 3, tip + 1)], fill='#8a9282')
    draw.point((tip - 2, tip), fill='#c1bda4')
    atlas = Image.new('RGBA', (ARROW_CELL * 8, ARROW_CELL * (ARROW_ANGLES // 8)))
    for index in range(ARROW_ANGLES):
        rotated = image.rotate(-360 * index / ARROW_ANGLES, resample=Image.Resampling.NEAREST)
        atlas.paste(rotated, (ARROW_CELL * (index % 8), ARROW_CELL * (index // 8)))
    return atlas


def key(image, background):
    # Key the source backdrop only. Preserve retained pixels' original colours.
    rgba = image.convert('RGBA')
    pixels = rgba.get_flattened_data() if hasattr(rgba, 'get_flattened_data') else list(rgba.getdata())
    rgba.putdata([(0, 0, 0, 0) if background(r, g, b) else (r, g, b, a) for r, g, b, a in pixels])
    return rgba


def body_only(image):
    # Ignore detached flecks at the edge of a removed weapon. Keep the connected body.
    alpha = image.getchannel('A')
    pixels = alpha.load()
    available = {(x, y) for y in range(image.height) for x in range(image.width) if pixels[x, y]}
    body = []
    while available:
        pending = [available.pop()]
        component = []
        while pending:
            x, y = pending.pop()
            component.append((x, y))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    neighbor = (x + dx, y + dy)
                    if neighbor in available:
                        available.remove(neighbor)
                        pending.append(neighbor)
        if len(component) > len(body):
            body = component
    clean = Image.new('RGBA', image.size)
    for point in body:
        clean.putpixel(point, image.getpixel(point))
    return clean


def sprites():
    atlas = Image.new('RGBA', (CELL[0] * 16, CELL[1] * 3))
    arms = Image.new('RGBA', (HAND_CELL * 8, HAND_CELL * 3))
    poses = [[], []]
    for pose, filename in enumerate(['archers-lowered.png', 'archers-draw.png']):
        plate = Image.open(SOURCE / filename)
        for row, (top, bottom) in enumerate(Y):
            poses[pose].append([])
            for column, (left, right) in enumerate(X):
                figure = key(plate.crop((left, top, right, bottom)),
                             lambda r, g, b: r > 65 and b > 65 and min(r, b) - g > 28)
                figure = body_only(figure)
                x0, y0, x1, y1 = figure.getbbox()
                if column % 2 == 0:
                    # Varuna and Mithra's standing overworld frames are visibly 40 px tall.
                    pose_scale = (y1 - y0) / 40 if row < 2 else SCALE
                centre = BODY_X[row][column] - left
                width = round((x1 - x0) / pose_scale)
                height = round((y1 - y0) / pose_scale)
                frame = figure.crop((x0, y0, x1, y1)).resize((width, height), Image.Resampling.NEAREST)
                x = FOOT[0] + round((x0 - centre) / pose_scale)
                y = FOOT[1] - height
                if x < 0 or x + width > CELL[0] or y < 0:
                    raise ValueError(f'Pose extends beyond its cell: {filename} row {row} column {column}')
                def offset(point):
                    return [round((point[0] - BODY_X[row][column]) / pose_scale),
                            round((point[1] - (top + y1)) / pose_scale)]

                grip = GRIP[row][column] if pose else LOW_GRIP[row][column]
                grip_offset = offset(grip)
                hand_offset = offset(PULL[row][column]) if pose else grip_offset
                body = Image.new('RGBA', CELL)
                body.paste(frame, (x, y))
                grip_point, hand_point = ((FOOT[0] + dx, FOOT[1] + dy) for dx, dy in (grip_offset, hand_offset))
                if row == 2:
                    adult_colours(body, column, grip_point, hand_point, y)
                anchors = {'grip': grip_offset}
                if pose:
                    hand_art, attachment = split_hand(body, hand_point, grip_point, row, column)
                    anchors.update(attachment=[attachment[0] - FOOT[0], attachment[1] - FOOT[1]],
                                   startPull=3, fullPull=10 if column < 4 else 8)
                    if column < 4:
                        left = column * 2 * CELL[0]
                        resting = atlas.crop((left, row * CELL[1], left + CELL[0], (row + 1) * CELL[1]))
                        north = column >= 2
                        if not north:
                            fixed_hand = compact_fist(body, grip_point)
                        if north:
                            fold_bow_arm(body, resting, grip_point, left=True)
                            fold_bow_arm(body, resting, hand_point)
                            anchors.update(grip=[0, y - FOOT[1] + 6], startPull=7, halfSpan=4, setback=2)
                        else:
                            fold_bow_arm(body, resting, grip_point, front=True)
                            gx, gy = FOOT[0], grip_point[1]
                            sleeve = ImageColor.getrgb(('#263d61', '#846743', '#4e4462')[row])
                            for sx in range(gx + 4, gx + 8):
                                for sy in range(gy - 2, gy + 3):
                                    if skin(body.getpixel((sx, sy))):
                                        body.putpixel((sx, sy), (*sleeve, 255))
                            body.alpha_composite(fixed_hand, (gx - 2, gy - 2))
                            small_hand = compact_fist(hand_art, (HAND_CELL // 2, HAND_CELL // 2))
                            hand_art = Image.new('RGBA', (HAND_CELL, HAND_CELL))
                            hand_art.paste(small_hand, (2, 2))
                            anchors.update(grip=[0, gy - FOOT[1]], attachment=[3, gy - FOOT[1] - 7],
                                           startPull=4, fullPull=8, halfSpan=6, setback=2)
                    arms.paste(hand_art, (HAND_CELL * column, HAND_CELL * row))
                    body = body_only(body)
                elif column < 2:
                    anchors.update(halfSpan=6, setback=2)
                elif column < 4:
                    anchors.update(grip=[0, y - FOOT[1] + 13], halfSpan=4, setback=2)
                atlas.paste(body, ((column * 2 + pose) * CELL[0], row * CELL[1]))
                poses[pose][row].append(anchors)
    return atlas, arms, poses


def prop(plate, bounds, size):
    art = key(plate.crop(bounds),
              lambda r, g, b: r > 242 and g > 217 and b > 179 and g - b < 42)
    # The review plate is enlarged raster art. Point sampling retains its warm RGB swatches.
    return art.crop(art.getbbox()).resize(size, Image.Resampling.NEAREST)


def output(path, data, check):
    if check:
        if not path.exists() or path.read_bytes() != data:
            raise SystemExit(f'Archery art differs from its source: {path.relative_to(ROOT)}')
    else:
        path.write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    sheet, hands, poses = sprites()
    props = Image.open(SOURCE / 'courtyard-props.png')
    images = {
        'archers.png': sheet,
        'hands.png': hands,
        'arrow.png': arrow_sprite(),
        'target.png': prop(props, (265, 181, 531, 497), (30, 37)),
        'rack.png': prop(props, (853, 254, 1172, 483), (34, 24)),
        'boundary.png': prop(props, (1386, 350, 1839, 451), (32, 7)),
        'boundary-end.png': prop(props, (1940, 350, 2049, 451), (8, 7)),
    }
    for name, image in images.items():
        with io.BytesIO() as data:
            image.save(data, format='PNG', optimize=True)
            output(OUTPUT / name, data.getvalue(), args.check)
    output(OUTPUT / 'anchors.json', (json.dumps({
        'cell': CELL, 'foot': FOOT, 'poses': poses, 'handCell': HAND_CELL,
        'arrow': {'cell': ARROW_CELL, 'length': ARROW_LENGTH, 'angles': ARROW_ANGLES},
        'adultSwatches': {'skin': SKIN, 'second': SASH}
    }, separators=(',', ':')) + '\n').encode(), args.check)


if __name__ == '__main__':
    main()
