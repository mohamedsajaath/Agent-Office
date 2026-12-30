#!/bin/zsh
# Builds "Agent Office.app" into ./build. Needs only Apple's Command Line Tools.
set -e
cd "${0:A:h}"
# AO_OUT=<folder> builds somewhere else, for tests.
OUT="${AO_OUT:-build}"
APP="$OUT/Agent Office.app"
mkdir -p build "$OUT"; [[ -d "$APP" ]] && rm -r "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
swiftc -O -target arm64-apple-macosx13.0 Sources/*.swift -o "$APP/Contents/MacOS/AgentOffice"
cp Resources/* "$APP/Contents/Resources/"
# The natural voices are a program of their own. Without the voice files the app uses the voices of macOS.
[[ -f Voices/model.int8.onnx ]] || ./get-voices.sh || echo "No natural voices in this build"
if [[ -f Voices/model.int8.onnx ]]; then
  mkdir -p "$APP/Contents/Helpers"; ditto Voices "$APP/Contents/Resources/Voices"; rm "$APP/Contents/Resources/Voices/lib/c-api.h"; cp Voice/NOTICE.txt "$APP/Contents/Resources/Voices/"
  swiftc -O -target arm64-apple-macosx13.0 Voice/*.swift -import-objc-header Voices/lib/c-api.h -L Voices/lib -lsherpa-onnx-c-api -Xlinker -rpath -Xlinker @executable_path/../Resources/Voices/lib -o "$APP/Contents/Helpers/AgentVoice"
  codesign --force --sign - "$APP/Contents/Resources/Voices/lib/"*.dylib "$APP/Contents/Helpers/AgentVoice" 2>/dev/null
fi
if [[ ! -f build/AppIcon.icns ]]; then
  swiftc Tools/icon.swift -o build/icon-tool && build/icon-tool build/icon.png
  mkdir -p build/AppIcon.iconset
  for s in 16 32 128 256 512; do
    sips -z $s $s build/icon.png --out build/AppIcon.iconset/icon_${s}x${s}.png >/dev/null
    sips -z $((s*2)) $((s*2)) build/icon.png --out build/AppIcon.iconset/icon_${s}x${s}@2x.png >/dev/null
  done
  iconutil -c icns build/AppIcon.iconset -o build/AppIcon.icns
fi
cp build/AppIcon.icns "$APP/Contents/Resources/"
cat > "$APP/Contents/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Agent Office</string>
<key>CFBundleDisplayName</key><string>Agent Office</string>
<key>CFBundleIdentifier</key><string>local.agent-office</string>
<key>CFBundleExecutable</key><string>AgentOffice</string>
<key>CFBundleIconFile</key><string>AppIcon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>2.3</string>
<key>CFBundleVersion</key><string>6</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
codesign --force --sign - "$APP" 2>/dev/null
echo "Built $APP"
