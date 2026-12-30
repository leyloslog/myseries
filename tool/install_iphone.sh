#!/usr/bin/env bash
# 맥에 연결한 아이폰에 앱을 설치한다. 다시 실행하면 최신 버전으로 바꾼다(정리한 내용은 남는다).
# 받은 것은 모두 ~/photo-tidy 안에 두고, 맥의 다른 설정은 건드리지 않는다.
set -euo pipefail

FLUTTER_VERSION=3.50.4
BRANCH=claude/eloquent-johnson-5i1g7f
HOME_DIR="$HOME/photo-tidy"
APP="$HOME_DIR/app"
FLUTTER="$HOME_DIR/flutter/bin/flutter"
PROJECT="$APP/ios/Runner.xcodeproj/project.pbxproj"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n\033[1m멈췄어요.\033[0m %s\n' "$*" >&2; exit 1; }
wait_enter() { printf '\n다 했으면 엔터를 누르세요. '; read -r _ </dev/tty; }

[ "$(uname)" = Darwin ] || stop "이 명령은 맥에서 실행해야 해요."

say "1/5 Xcode 확인"
if ! xcodebuild -version >/dev/null 2>&1; then
  [ -d /Applications/Xcode.app ] || stop "앱스토어에서 Xcode를 설치한 뒤 다시 실행해 주세요."
  echo "Xcode를 처음 쓰는 준비를 해요. 맥 비밀번호를 물으면 입력하세요(글자는 화면에 안 보여요)."
  sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
  sudo xcodebuild -license accept
fi
xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 || sudo xcodebuild -runFirstLaunch
xcode=$(xcodebuild -version | awk 'NR == 1 { print $2 }')
[ "${xcode%%.*}" -ge 26 ] || stop "Xcode $xcode 은 오래된 버전이에요. 앱스토어에서 26 이상으로 업데이트해 주세요."
if [ "$(xcrun simctl list runtimes | grep -c '^iOS')" = 0 ]; then
  echo "아이폰용 구성 요소를 내려받아요. 용량이 커서 오래 걸릴 수 있어요."
  xcodebuild -downloadPlatform iOS
fi
echo "Xcode $xcode"

say "2/5 앱 코드와 Flutter 받기"
mkdir -p "$HOME_DIR"
if [ -d "$APP/.git" ]; then
  # Xcode에서 고른 팀은 그대로 둔다.
  git -C "$APP" remote set-url origin https://github.com/leyloslog/myseries
  git -C "$APP" pull --quiet --autostash --ff-only
else
  git clone --quiet --branch "$BRANCH" https://github.com/leyloslog/myseries "$APP"
fi
if [ "$(git -C "$HOME_DIR/flutter" describe --tags --exact-match 2>/dev/null || true)" != "$FLUTTER_VERSION" ]; then
  rm -rf "$HOME_DIR/flutter"
  git clone --quiet --depth 1 --branch "$FLUTTER_VERSION" \
    https://github.com/flutter/flutter.git "$HOME_DIR/flutter"
fi
cd "$APP"
"$FLUTTER" --suppress-analytics pub get
"$FLUTTER" build ios --config-only --release --no-codesign

if [ -n "${PREPARE_ONLY:-}" ]; then
  say "준비까지 확인했어요."
  exit 0
fi

say "3/5 내 Apple 계정으로 서명"
while ! grep -q 'DEVELOPMENT_TEAM = [A-Z0-9]' "$PROJECT"; do
  open ios/Runner.xcworkspace
  cat <<'T'
Xcode가 열렸어요. 아래 순서로 한 번만 하면 돼요.
  ① 메뉴 Xcode → Settings → Accounts 에서 Apple 계정을 추가
  ② 왼쪽 목록 맨 위 파란 아이콘 Runner 클릭 → 가운데 TARGETS의 Runner 클릭
  ③ 위쪽 Signing & Capabilities 탭 → Team 에서 내 이름 고르기
T
  wait_enter
done
echo "완료"

say "4/5 아이폰 찾기"
phone() {
  "$FLUTTER" devices --machine --device-timeout 15 2>/dev/null | /usr/bin/python3 -c '
import json, sys
text = sys.stdin.read()
found = json.loads(text[text.index("["):]) if "[" in text else []
print(next((d["id"] for d in found
            if d["targetPlatform"].startswith("ios") and not d["emulator"]), ""))'
}
while id=$(phone || true); [ -z "$id" ]; do
  cat <<'T'
아이폰이 안 보여요.
  ① 아이폰을 케이블로 맥에 꽂고 잠금을 푼 뒤 "이 컴퓨터를 신뢰"를 누르기
  ② 아이폰 설정 → 개인정보 보호 및 보안 → 맨 아래 개발자 모드 켜기(다시 시작돼요)
     개발자 모드가 안 보이면 Xcode를 연 채로 케이블을 다시 꽂아 보세요.
T
  wait_enter
done
echo "완료"

say "5/5 설치"
echo "처음에는 10분 넘게 걸릴 수 있어요. 아이폰 잠금을 풀어 두세요."
echo "키체인 암호를 물으면 맥 비밀번호를 넣고 '항상 허용'을 누르세요."
if "$FLUTTER" run --release --no-resident -d "$id"; then
  say "설치했어요. 아이폰에서 '나의 사진'을 열어 보세요."
else
  cat <<'T'

앱이 바로 열리지 않았어요. 아이폰 홈 화면에 '나의 사진'이 있는지 보세요.
  있으면: 설정 → 일반 → VPN 및 기기 관리 → 내 Apple 계정 → 신뢰. 그다음 앱을 여세요.
  없으면: 위에 나온 글을 복사해서 보내 주세요.
T
  exit 1
fi
