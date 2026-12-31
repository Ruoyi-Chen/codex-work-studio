#!/bin/bash
# 始终在空目录构建。压缩包不携带 Finder 元数据或本机用户 ID。
set -euo pipefail
cd "$(dirname "$0")"/..
mkdir -p dist
root=$PWD
tmp=$(mktemp -d "$PWD/dist/package.XXXXXXXX")
trap 'rm -rf "$tmp"' EXIT
app="Codex Work Studio.app"
version=$(/usr/bin/plutil -extract CFBundleShortVersionString raw native/Info.plist)
archive="Codex-Work-Studio-v${version}-macOS-arm64.zip"
QA=0 bash build.sh "$tmp/$app"
(
  cd "$tmp"
  /usr/bin/codesign --verify --deep --strict "$app"
  /usr/bin/zip -q -X -r "$archive" "$app"
  mkdir check
  /usr/bin/unzip -q "$archive" -d check
  /usr/bin/codesign --verify --deep --strict "check/$app"
  test -x "check/$app/Contents/MacOS/CodexStudio"
  /usr/bin/shasum -a 256 "$archive" > "$archive.sha256"
  mv "$archive" "$archive.sha256" "$root/dist/"
)
echo "dist/$archive"
