#!/usr/bin/env bash
# 公開するゲームのファイルだけを _site/ に集める。
# Cloudflare に出すとき（npm run deploy:cf）に使う。
# 載せるファイルを足したときは、下の cp の行だけを直す。
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
cp -r index.html lab.html robots.txt manifest.webmanifest src vendor assets _site/
echo "_site/ に集めました"
