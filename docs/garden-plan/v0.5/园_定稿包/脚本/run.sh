#!/bin/sh
# 依赖: pip install cairosvg shapely pillow ; 在本目录执行, 结果在 out/
set -e
mkdir -p out/院落细化
for f in m gy gy2 gr gr2 y9 plan draw5; do python3 $f.py >/dev/null; echo ok $f; done
