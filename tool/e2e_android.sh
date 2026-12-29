#!/usr/bin/env bash
# 에뮬레이터 갤러리에 사진을 넣고 분석·삭제·복구를 실제로 확인한다.
# 연결된 기기의 사진을 지우므로 에뮬레이터에서만 돈다.
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ "$(adb shell getprop ro.kernel.qemu | tr -d '\r')" != 1 ]]; then
  echo "에뮬레이터가 아니어서 멈춥니다." >&2
  exit 1
fi

camera=(cat cat_small coffee portrait rocket bike bike_blurry dark receipt trip_1 trip_2 trip_3 trip_4 trip_5)
shots=(chat_a chat_b otp)
# 부팅 직후에는 저장소가 아직 쓰기를 받지 않을 수 있다.
for _ in $(seq 60); do
  adb shell 'mkdir -p /sdcard/DCIM/Camera /sdcard/DCIM/Screenshots &&
    touch /sdcard/DCIM/Camera/ready.jpg && rm /sdcard/DCIM/Camera/ready.jpg' 2>/dev/null && break
  sleep 2
done
for f in "${camera[@]}"; do adb push "test/fixtures/$f.jpg" /sdcard/DCIM/Camera/ >/dev/null; done
for f in "${shots[@]}"; do adb push "test/fixtures/$f.jpg" /sdcard/DCIM/Screenshots/ >/dev/null; done
adb push test/fixtures/clip.mp4 /sdcard/DCIM/Camera/ >/dev/null
adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null

mkdir -p build
rm -f build/service_seen build/reminder_*

check_reminder() {
  adb shell cmd jobscheduler run -f com.soyellll.photo_tidy 7304 >&2
  sleep 4
  adb shell dumpsys notification --noredact | grep -o '새 사진 [0-9,]*장이 있어요' | head -1
}

# 시스템 확인 창이 뜨면 "Allow"(또는 "허용") 버튼을 찾아 누른다.
(
  service=none
  while true; do
    # 앱을 나간 채로 정리하는 동안 서비스가 떠 있는지 보고, 끝나면 앱을 다시 연다.
    # (grep -q는 먼저 끝나 앞 명령을 실패로 만들 수 있어 개수로 센다.)
    if [[ "$(adb shell dumpsys activity services com.soyellll.photo_tidy 2>/dev/null | grep -c 'isForeground=true')" != 0 ]]; then
      [[ $service == none ]] && service=seen && touch build/service_seen && echo "백그라운드 서비스 확인"
    elif [[ $service == seen ]]; then
      service=over
      adb exec-out screencap -p >build/dialog_background.png || true
      adb shell am start -n com.soyellll.photo_tidy/.MainActivity >/dev/null
      echo "앱을 다시 염"
    fi
    # 앱이 알림을 맡겼으면, 하루에 한 번 도는 확인을 앞당겨 새 사진이 없을 때와 있을 때를 본다.
    # (flutter test가 끝나면 앱을 지우므로 그 전에 해야 한다.)
    if [[ ! -f build/reminder_after ]] &&
      [[ "$(adb shell run-as com.soyellll.photo_tidy cat files/e2e_ready 2>/dev/null)" == 1 ]]; then
      echo "알림 확인 시작"
      check_reminder >build/reminder_before || true
      for f in cat coffee bike; do adb push "test/fixtures/$f.jpg" "/sdcard/DCIM/Camera/new_$f.jpg" >/dev/null; done
      adb shell content call --uri content://media --method scan_volume --arg external_primary >/dev/null
      check_reminder >build/reminder_after || true
      echo "알림: $(cat build/reminder_after)"
      # 화면을 계속 읽으면 접근성 기능이 켜진 채 테스트가 끝나 실패로 잡힌다. 할 일을 마쳤으니 그만둔다.
      break
    fi
    adb shell uiautomator dump /sdcard/window.xml >/dev/null 2>&1 || true
    xy=$(adb shell cat /sdcard/window.xml 2>/dev/null | tr '>' '\n' |
      grep -iE 'text="(allow|allow all|허용|모두 허용|move to trash|restore)"' | grep 'clickable="true"' | head -1 |
      sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/' || true)
    if [[ -n "$xy" ]]; then
      read -r a b c d <<<"$xy"
      adb exec-out screencap -p >"build/dialog_$(date +%s).png" || true
      echo "확인 창 누름: $(((a + c) / 2)) $(((b + d) / 2))"
      adb shell input tap $(((a + c) / 2)) $(((b + d) / 2))
      sleep 2
    fi
    sleep 1
  done
) &
tapper=$!
trap 'kill $tapper 2>/dev/null || true; adb logcat -d -s photo_tidy' EXIT

flutter build apk --debug --target integration_test/real_gallery_test.dart --target-platform android-x64
adb install -r -g build/app/outputs/flutter-apk/app-debug.apk
# 에뮬레이터는 영어라, 휴대폰 설정에서 이 앱만 한국어로 바꾼 것과 같게 한다. 앱과 알림이 따라와야 통과한다.
adb shell cmd locale set-app-locales com.soyellll.photo_tidy --locales ko-KR
flutter test integration_test/real_gallery_test.dart -d emulator-5554

[[ -f build/service_seen ]] || { echo "앱을 나간 동안 백그라운드 서비스가 보이지 않았다" >&2; exit 1; }
# 앱의 기억이 아니라 파일 위치로 확인한다.
adb shell ls -R /sdcard/Pictures/사진정리
[[ "$(adb shell 'ls /sdcard/Pictures/사진정리/26나고야' | grep -c trip_)" == 5 ]]

[[ "$(cat build/reminder_before)" == "" ]] || { echo "새 사진이 없는데 알렸다" >&2; exit 1; }
[[ "$(cat build/reminder_after)" == "새 사진 3장이 있어요" ]]
