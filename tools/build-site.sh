#!/usr/bin/env bash
# 公開するゲームのファイルだけを _site/ に集める。
# GitHub Pages（.github/workflows/pages.yml）と Cloudflare（npm run deploy:cf）の両方がこれを使う。
# 載せるファイルを足したときは、下の cp の行だけを直す。
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir _site
cp -r index.html lab.html robots.txt manifest.webmanifest src vendor assets _site/
echo "_site/ に集めました"
