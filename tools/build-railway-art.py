#!/usr/bin/env python3
"""Extract native-scale station plates from the approved, character-free review sheet."""
import argparse
from io import BytesIO
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "assets/source/railway-stations.png"
OUTPUT = ROOT / "assets/railway"
CROPS = {
    "rail-head": (10, 10, 586, 552),
    "plateau": (600, 10, 1176, 552),
    "foothills": (1190, 10, 1766, 552),
    "passenger-train": (10, 608, 1766, 844),
}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify committed runtime plates")
    check = parser.parse_args().check
    with Image.open(SOURCE) as sheet:
        if sheet.size != (1774, 887):
            raise SystemExit(f"Unexpected railway source dimensions: {sheet.size}")
        if not check:
            OUTPUT.mkdir(parents=True, exist_ok=True)
        for name, bounds in CROPS.items():
            plate = sheet.crop(bounds).convert("RGB")
            plate = plate.resize((plate.width // 2, plate.height // 2), Image.Resampling.NEAREST)
            target = OUTPUT / f"{name}.webp"
            if check:
                with Image.open(target) as stored:
                    if stored.size != plate.size or stored.convert("RGB").tobytes() != plate.tobytes():
                        raise SystemExit(f"Stale railway artwork: {target.relative_to(ROOT)}")
            else:
                encoded = BytesIO()
                plate.save(encoded, format="WEBP", lossless=True, method=6)
                target.write_bytes(encoded.getvalue())


if __name__ == "__main__":
    main()
