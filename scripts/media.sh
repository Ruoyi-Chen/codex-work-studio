#!/bin/bash
# 图片均来自隔离的浏览器演示。只拷贝明确列出的文件。
set -euo pipefail
cd "$(dirname "$0")"/..
mkdir -p docs/media
cp tests/all-rooms.png docs/media/studio.png
cp tests/employee-pet.png docs/media/pet-working.png
cp tests/employee-pet-2.png docs/media/pet-complete.png
cp tests/pip-first.png docs/media/pip.png
cp tests/composer.png docs/media/chat.png
cp tests/dictation.png docs/media/dictation.png
cp tests/preview-441.png docs/media/visit.png
cp tests/preview-241.png docs/media/break.png
cp tests/new-demo.mp4 docs/media/studio-tour.mp4
ffmpeg -hide_banner -loglevel error -ss 2.32 -t 5.25 -i docs/media/studio-tour.mp4 \
  -filter_complex 'fps=10,scale=704:-2:flags=lanczos,split[palette][clip];[palette]palettegen=max_colors=224[p];[clip][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle' \
  -an -map_metadata -1 -loop 0 -y docs/media/doors.gif
