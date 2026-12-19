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
# Preserve the first 16 frames. The two sheets have different gutters.
for region in lothal dwarka; do
  if [[ $region == lothal ]]; then
    xs=(2 319 633 945)
    ys=(0 319 637 951)
  else
    xs=(5 319 633 945)
    ys=(6 319 632 947)
  fi
  for y in "${ys[@]}"; do
    for x in "${xs[@]}"; do
      convert "assets/source/coast/$region.png" -crop "307x303+$x+$y" +repage \
        -filter Lanczos -resize 62x62 -gravity center -background transparent -extent 64x64 \
        -strip -define png:exclude-chunk=date,time "$tmp/$i.png"
      i=$((i+1))
    done
  done
done
montage "$tmp"/{0..47}.png -tile 8x6 -geometry +0+0 -background transparent \
  -define png:exclude-chunk=date,time assets/coast/districts.png
