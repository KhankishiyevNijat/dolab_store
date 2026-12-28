#!/bin/bash
# Tətbiqi iPhone simulyatoru üçün yığır, açır və ekran şəklini çəkir
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots
XCODE=$(ls -d /Applications/Xcode*.app | sort -V | tail -1); sudo xcode-select -s "$XCODE"; xcodebuild -version | tee shots/xcode.txt
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO build > shots/build.log 2>&1 \
  || { grep -E "error:" shots/build.log | sort -u | head -8 | sed 's/^/::error::/'; tail -20 shots/build.log; exit 1; }
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if x['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$ID"; xcrun simctl bootstatus "$ID" >/dev/null
xcrun simctl install "$ID" /tmp/dd/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch "$ID" store.dolab.app
sleep 25; xcrun simctl io "$ID" screenshot shots/ios-1.png
xcrun simctl spawn "$ID" launchctl list | grep store.dolab.app
TEXT=$(swift test/ocr.swift shots/ios-1.png); echo "::notice::iPhone ekranı: $TEXT"
echo "$TEXT" | grep -qi "kataloq"
