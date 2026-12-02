"""Extract the approved pose and prop review plates at the courtyard's pixel scale."""
import argparse
import io
import json
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets/source/archery'
OUTPUT = ROOT / 'assets/archery'
CELL = (44, 42)
FOOT = (22, 41)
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


def arrow_sprite():
    image = Image.new('RGBA', (22, 5))
    draw = ImageDraw.Draw(image)
    draw.line((2, 2, 20, 2), fill='#71503b')
    draw.line((5, 2, 17, 2), fill='#e6bc72')
    draw.polygon([(0, 0), (4, 0), (6, 2), (4, 4), (0, 4), (2, 2)], fill='#bb7158')
    draw.point((2, 1), fill='#f4d69a')
    draw.polygon([(17, 0), (21, 2), (17, 4)], fill='#aaafaa')
    draw.point((19, 2), fill='#e2e4ce')
    return image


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
                atlas.paste(frame, ((column * 2 + pose) * CELL[0] + x, row * CELL[1] + y))

                def offset(point):
                    return [round((point[0] - BODY_X[row][column]) / pose_scale),
                            round((point[1] - (top + y1)) / pose_scale)]

                grip = GRIP[row][column] if pose else LOW_GRIP[row][column]
                poses[pose][row].append({
                    'grip': offset(grip),
                    'hand': offset(PULL[row][column]) if pose else offset(grip)
                })
    return atlas, poses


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
    sheet, poses = sprites()
    props = Image.open(SOURCE / 'courtyard-props.png')
    images = {
        'archers.png': sheet,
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
        'cell': CELL, 'foot': FOOT, 'poses': poses
    }, separators=(',', ':')) + '\n').encode(), args.check)


if __name__ == '__main__':
    main()
