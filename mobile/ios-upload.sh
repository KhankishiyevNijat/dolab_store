#!/bin/bash
# Arxiv müvəqqəti imza ilə yığılır (icazələr itməsin), göndəriləndə Apple-ın bulud sertifikatı ilə imzalanır:
# Mac və sertifikat faylı lazım deyil
set -euo pipefail
cd "$(dirname "$0")"
for v in TEAM KEY_ID ISSUER KEY_P8 BUILD; do [ -n "${!v:-}" ] || { echo "::error::$v boşdur: GitHub → Settings → Secrets and variables → Actions"; exit 1; }; done
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
(umask 077; printf '%s\n' "$KEY_P8" > "$T/key.p8")
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -archivePath "$T/App.xcarchive" CURRENT_PROJECT_VERSION="$BUILD" DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- AD_HOC_CODE_SIGNING_ALLOWED=YES archive -quiet
cat > "$T/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>destination</key><string>upload</string>
<key>signingStyle</key><string>automatic</string>
<key>teamID</key><string>$TEAM</string>
<key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$T/App.xcarchive" -exportPath "$T/out" -exportOptionsPlist "$T/export.plist" \
  -allowProvisioningUpdates -authenticationKeyPath "$T/key.p8" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER"
echo "::notice::TestFlight-a göndərildi: build $BUILD"
