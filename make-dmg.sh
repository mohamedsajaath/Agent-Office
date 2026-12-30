#!/bin/zsh
# Builds the app and packs it into "build/Agent Office.dmg" with a shortcut to Applications.
set -e
cd "${0:A:h}"
./build.sh
S=$(mktemp -d)
ditto "build/Agent Office.app" "$S/Agent Office.app"
ln -s /Applications "$S/Applications"
hdiutil create -volname "Agent Office" -srcfolder "$S" -fs HFS+ -format ULMO -ov "build/Agent Office.dmg" -quiet
rm -r "$S"
echo "Made build/Agent Office.dmg"
