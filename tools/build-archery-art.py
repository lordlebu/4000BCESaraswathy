"""Extract the approved pose and prop review plates at the courtyard's pixel scale."""
import argparse
import io
import json
from pathlib import Path

from PIL import Image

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


def key(image, background):
    # Key the source backdrop only. Preserve retained pixels' original colours.
    rgba = image.convert('RGBA')
    pixels = rgba.get_flattened_data() if hasattr(rgba, 'get_flattened_data') else list(rgba.getdata())
    rgba.putdata([(0, 0, 0, 0) if background(r, g, b) else (r, g, b, a) for r, g, b, a in pixels])
    return rgba


def sprites():
    atlas = Image.new('RGBA', (CELL[0] * 16, CELL[1] * 3))
    grip_offsets = []
    for pose, filename in enumerate(['archers-lowered.png', 'archers-draw.png']):
        plate = Image.open(SOURCE / filename)
        for row, (top, bottom) in enumerate(Y):
            if pose == 1:
                grip_offsets.append([])
            for column, (left, right) in enumerate(X):
                figure = key(plate.crop((left, top, right, bottom)),
                             lambda r, g, b: r > 65 and b > 65 and min(r, b) - g > 28)
                bounds = figure.getbbox()
                foot_y = top + bounds[3]
                centre = BODY_X[row][column] - left
                crop = figure.crop((
                    round(centre - FOOT[0] * SCALE), round(bounds[3] - FOOT[1] * SCALE),
                    round(centre + (CELL[0] - FOOT[0]) * SCALE), round(bounds[3] + SCALE)
                )).resize(CELL, Image.Resampling.NEAREST)
                # Each silhouette touches the same baseline. Nearest sampling can omit the last
                # fractional pixel of a boot, so translate to the shared anchor after sampling.
                move_y = FOOT[1] - crop.getbbox()[3]
                column_in_atlas = column * 2 + pose
                frame = Image.new('RGBA', CELL)
                frame.paste(crop, (0, move_y))
                atlas.paste(frame, (column_in_atlas * CELL[0], row * CELL[1]))
                if pose == 1:
                    grip_x, grip_y = GRIP[row][column]
                    grip_offsets[row].append([
                        round((grip_x - BODY_X[row][column]) / SCALE), round((grip_y - foot_y) / SCALE) + move_y
                    ])
    return atlas, grip_offsets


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
    sheet, grips = sprites()
    props = Image.open(SOURCE / 'courtyard-props.png')
    images = {
        'archers.png': sheet,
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
        'cell': CELL, 'foot': FOOT, 'grips': grips
    }, separators=(',', ':')) + '\n').encode(), args.check)


if __name__ == '__main__':
    main()
