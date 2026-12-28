#!/bin/bash
# Tətbiqi iPhone simulyatoru üçün yığır, açır və ekran şəklini çəkir
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots
# Səhv olsa, hansı addım və niyə olduğu bildirişə yazılır (logu yükləmədən görünsün)
set -E; exec 2>shots/err.txt
trap 'c=$?; echo "::error::$c: $BASH_COMMAND | $(tail -c 700 shots/err.txt | tr "\n" " ")"' ERR
sudo xcode-select -s /Applications/Xcode.app; xcodebuild -version | tee shots/xcode.txt
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath /tmp/dd CODE_SIGNING_ALLOWED=NO build > shots/build.log 2>&1 \
  || { grep -E "error:" shots/build.log | sort -u | head -8 | sed 's/^/::error::/'; tail -20 shots/build.log; exit 1; }
ID=$(xcrun simctl list devices available -j | python3 -c "import json,re,sys; d=json.load(sys.stdin)['devices']; print([x['udid'] for k in sorted(d) if 'iOS' in k for x in d[k] if re.match(r'iPhone \d+', x['name'])][-1])")
test -f /tmp/dd/Build/Products/Debug-iphonesimulator/App.app/PrivacyInfo.xcprivacy
echo "::notice::yığıldı; simulyator: $(xcrun simctl list devices available | grep "$ID" | xargs)"
# macOS-da timeout yoxdur: ilişən addımı 5 dəqiqədən sonra dayandırır
limit() { perl -e 'alarm shift; exec @ARGV' 300 "$@"; }
limit xcrun simctl bootstatus "$ID" -b >/dev/null
echo "::notice::simulyator açıldı"
limit xcrun simctl install "$ID" /tmp/dd/Build/Products/Debug-iphonesimulator/App.app
echo "::notice::quraşdırıldı"
limit xcrun simctl launch "$ID" store.dolab.app
echo "::notice::tətbiq açıldı"
sleep 25; limit xcrun simctl io "$ID" screenshot shots/ios-1.png
xcrun simctl spawn "$ID" launchctl list | grep store.dolab.app
echo "::notice::ekran şəkli çəkildi"
TEXT=$(limit swift test/ocr.swift shots/ios-1.png); echo "::notice::iPhone ekranı: $TEXT"
echo "$TEXT" | grep -qi "kataloq"
