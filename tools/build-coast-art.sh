#!/bin/bash
# Rebuild the unapproved review atlas with ImageMagick 6. Row-major frame names
# and display sizes are in coastArt.ts. Insets keep neighbouring cells out.
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -f "$tmp"/*.png; rmdir "$tmp"' EXIT
i=0
for y in 6 319 628 946; do
  for x in 4 318 632 946; do
    convert assets/source/coast/districts.png -crop "304x302+$x+$y" +repage \
      -filter Lanczos -resize 62x62 -gravity center -background transparent -extent 64x64 \
      -strip -define png:exclude-chunk=date,time "$tmp/$i.png"
    i=$((i+1))
  done
done
montage "$tmp"/{0..15}.png -tile 4x4 -geometry +0+0 -background transparent \
  -define png:exclude-chunk=date,time assets/coast/districts.png
