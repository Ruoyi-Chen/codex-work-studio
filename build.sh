#!/bin/bash
set -eu
cd "$(dirname "$0")"
mkdir -p dist/Studio.iconset
OUT="${1:-./dist/Codex 工作室.app}"
mkdir -p "$OUT/Contents/MacOS" "$OUT/Contents/Resources"
cp native/Info.plist "$OUT/Contents/"
cp src/index.html "$OUT/Contents/Resources/"
cat src/style.css src/board.css src/pet-extra.css > "$OUT/Contents/Resources/style.css"
cp node_modules/three/LICENSE "$OUT/Contents/Resources/Three-LICENSE.txt"
for pkg in markdown-it entities argparse linkify-it mdurl punycode.js uc.micro; do
    cp node_modules/"$pkg"/LICENSE* "$OUT/Contents/Resources/$pkg-LICENSE.txt"
done
./node_modules/.bin/esbuild src/main.js --bundle --minify --target=safari16.4 --outfile="$OUT/Contents/Resources/app.js"
args=(-D STUDIO_RELEASE)
if [ "${QA:-}" = 1 ]; then
    args=(-D STUDIO_QA tests/Check.swift tests/FocusCheck.swift)
    /usr/bin/plutil -replace CFBundleIdentifier -string local.voxel.studio.check "$OUT/Contents/Info.plist"
fi
/usr/bin/swiftc -swift-version 5 -target arm64-apple-macosx13.0 -O native/StudioData.swift native/Relay.swift native/Voice.swift native/Attachments.swift native/main.swift "${args[@]}" -o "$OUT/Contents/MacOS/CodexStudio" -framework AppKit -framework WebKit -framework Speech -framework AVFoundation -lsqlite3
/usr/bin/swift native/Icon.swift dist/Studio.iconset
/usr/bin/iconutil -c icns dist/Studio.iconset -o "$OUT/Contents/Resources/Studio.icns"
# Finder may decorate a new .app in iCloud Drive during compilation.
# Only clear this generated bundle's Finder metadata, leaving all other attributes alone.
if /usr/bin/xattr -p com.apple.FinderInfo "$OUT" >/dev/null 2>&1; then
    /usr/bin/xattr -d com.apple.FinderInfo "$OUT"
fi
/usr/bin/codesign --force --sign - "$OUT"
/usr/bin/codesign --verify --deep --strict "$OUT"
