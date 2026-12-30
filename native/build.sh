#!/bin/bash
set -euo pipefail
if [[ $# -ne 2 || ! -f "$1" || "$2" != *.app ]]; then
    echo "Usage: bash work/native/build.sh work/studio.html 'outputs/纸绘.app'" >&2
    exit 64
fi
here="$(cd "$(dirname "$0")" && pwd)"
model="$here/../model"
html="$1"
dest="$2"
if [[ -e "$dest" ]] && [[ "$(plutil -extract CFBundleIdentifier raw -o - "$dest/Contents/Info.plist" 2>/dev/null || true)" != "studio.zhihui.paper" ]]; then
    echo "Refusing to replace an unrelated bundle at $dest" >&2
    exit 1
fi
build="$(mktemp -d "$here/build.XXXXXXXX")"
trap 'rm -rf "$build"' EXIT
app="$build/Paper.app"
contents="$app/Contents"
resources="$contents/Resources"
mkdir -p "$contents/MacOS" "$resources/LaMa-Credits"
cp "$here/Info.plist" "$contents/Info.plist"
cp "$html" "$resources/studio.html"
if [[ ! -e "$here/Paper.icns" || "$here/Icon.swift" -nt "$here/Paper.icns" ]]; then
    mkdir -p "$build/Paper.iconset"
    xcrun swift "$here/Icon.swift" "$build/Paper.iconset"
    iconutil -c icns "$build/Paper.iconset" -o "$here/Paper.icns"
fi
cp "$here/Paper.icns" "$resources/Paper.icns"
cp -cR "$model/LaMa.mlmodelc" "$resources/LaMa.mlmodelc" || cp -R "$model/LaMa.mlmodelc/." "$resources/LaMa.mlmodelc/"
cp "$model/LICENSE" "$model/README.md" "$resources/LaMa-Credits/"
xcrun swiftc -swift-version 5 -O -whole-module-optimization -target arm64-apple-macosx14.0 -D WITH_FILL "$here/App.swift" "$here/VisionService.swift" "$here/Fill.swift" -o "$contents/MacOS/PaperStudio"
plutil -lint "$contents/Info.plist"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict --verbose=1 "$app"
mkdir -p "$(dirname "$dest")"
if [[ -d "$dest" ]]; then mv "$dest" "$build/previous.app"; fi
if ! mv "$app" "$dest"; then
    if [[ -d "$build/previous.app" ]]; then mv "$build/previous.app" "$dest"; fi
    exit 1
fi
echo "Built $dest"
