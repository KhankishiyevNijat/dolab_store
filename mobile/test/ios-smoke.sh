#!/bin/bash
# Tətbiqi iPhone simulyatoru üçün yığır, açır və ekran şəklini çəkir
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots
# Səhv olsa, hansı addım və niyə olduğu bildirişə yazılır (logu yükləmədən görünsün)
set -E; exec 2>shots/err.txt
trap 'c=$?; echo "::error::$c: $BASH_COMMAND | $(tail -c 700 shots/err.txt | tr "\n" " ")"' ERR
node test/ios-probe.mjs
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
# Tətbiqin öz loqu: səhifələrin nəticəsi oradan oxunur
SIMCTL_CHILD_NSUnbufferedIO=YES xcrun simctl launch --console-pty "$ID" store.dolab.app > shots/console.txt 2>&1 &
sleep 12; xcrun simctl io "$ID" screenshot shots/ios-1.png || true
for i in $(seq 75); do grep -q DOLAB-TEST-END shots/console.txt && break; sleep 1; done
xcrun simctl io "$ID" screenshot shots/ios-2.png || true
xcrun simctl spawn "$ID" launchctl list | grep store.dolab.app
xcrun simctl terminate "$ID" store.dolab.app || true
python3 - <<'PY'
import json, re, sys
log = open('shots/console.txt', errors='replace').read()
rows = {r['page']: r for r in map(json.loads, re.findall(r'DOLAB-TEST (\{.*?\})(?=\s*$)', log, re.M))}
bad = [p for p in ('index.html', 'category.html', 'login.html') if p not in rows]
for page, r in rows.items():
    ok = r['platform'] == 'ios' and r['found'] and r['img'] and r['wide'] <= 0 and not r['errors'] and float(r['top'].rstrip('px')) > 20
    bad += [] if ok else [page]
    print(f"::{'notice' if ok else 'error'}::iPhone {'OK' if ok else 'SƏHV'} {json.dumps(r, ensure_ascii=False)}")
if bad: print('::error::iPhone alınmadı:', bad, '| loq:', re.sub(r'\s+', ' ', log)[-600:]); sys.exit(1)
PY
