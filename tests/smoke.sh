#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="build/纸绘.app"
if [[ ! -f "$app/Contents/Resources/studio.html" ]]; then
    echo '请先执行 bash build.sh 。' >&2
    exit 1
fi
codesign --verify --deep --strict "$app"
xcrun swiftc -swift-version 5 tests/Smoke.swift -o build/check-editor
build/check-editor "$app/Contents/Resources/studio.html" tests/editor.js
