#!/bin/bash
# Debug APK-nı emulyatorda açır, ekran şəklini çəkir, çökmə olub-olmadığını yoxlayır
set -euo pipefail
cd "$(dirname "$0")/.."; mkdir -p shots
SDK=${ANDROID_HOME:?}; BIN=$SDK/cmdline-tools/latest/bin; PATH=$SDK/platform-tools:$SDK/emulator:$BIN:$PATH
sudo chmod 666 /dev/kvm
IMG="system-images;android-35;google_apis;x86_64"
yes | sdkmanager --install "$IMG" emulator platform-tools >/dev/null || true
# avdmanager və emulator eyni qovluğa baxsın
export ANDROID_AVD_HOME=$HOME/.android/avd; mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd -n dolab -k "$IMG" -d pixel_6 --force
adb start-server >/dev/null 2>&1 # fonda qalan adb addımın bitməsinə mane olmasın
emulator -avd dolab -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -no-snapshot >shots/emulator.log 2>&1 &
trap 'c=$?; [ $c = 0 ] || tail -4 shots/emulator.log | sed "s/^/::error::/"; adb emu kill >/dev/null 2>&1; adb kill-server >/dev/null 2>&1; exit $c' EXIT
sleep 5; kill -0 $! || { echo '::error::emulyator açılmadı'; exit 1; }
timeout 240 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done'
echo '::notice::emulyator açıldı'; timeout 90 adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb logcat -c
timeout 60 adb shell am start -W -n store.dolab.app/.MainActivity
sleep 20; adb exec-out screencap -p > shots/android-1.png
PID=$(adb shell pidof store.dolab.app | tr -d '\r')
adb forward tcp:9222 "localabstract:webview_devtools_remote_$PID"
echo '::notice::tətbiq açıldı'; timeout 150 node test/android-page.mjs
sleep 3; adb exec-out screencap -p > shots/android-2-google.png
timeout 60 adb shell am start -W -a android.intent.action.VIEW -d "store.dolab.app://auth?error=access_denied" store.dolab.app
sleep 5; adb exec-out screencap -p > shots/android-3-qayidis.png
adb logcat -d > shots/logcat.txt
adb shell pidof store.dolab.app
! grep -E "FATAL EXCEPTION|Uncaught (Type|Reference|Syntax)Error" shots/logcat.txt
