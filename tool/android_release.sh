#!/usr/bin/env bash
# 맥에서 구글 플레이에 올릴 파일(.aab)을 내 열쇠로 서명해 만든다.
# 열쇠는 처음 한 번만 만들고, 다시 실행하면 같은 열쇠를 쓴다.
# 받은 도구는 ~/photo-tidy, 열쇠는 ~/photo-tidy-key 에 둔다.
set -euo pipefail

FLUTTER_VERSION=3.50.4
BRANCH=claude/eloquent-johnson-5i1g7f
HOME_DIR="$HOME/photo-tidy"
APP="$HOME_DIR/app"
KEY_DIR="$HOME/photo-tidy-key"
OUT="$HOME/Desktop/나의사진_구글플레이.aab"

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n\033[1m멈췄어요.\033[0m %s\n' "$*" >&2; exit 1; }

# fetch 주소 저장할곳 알고리즘 확인값
fetch() {
  curl -fL --progress-bar -o "$2" "$1"
  [ "$(shasum -a "$3" "$2" | cut -d' ' -f1)" = "$4" ] || { rm -f "$2"; stop "내려받은 파일이 원본과 달라요. 다시 실행해 주세요."; }
}

[ "$(uname)" = Darwin ] || stop "이 명령은 맥에서 실행해야 해요."
xcode-select -p >/dev/null 2>&1 || stop "앱스토어에서 Xcode를 설치한 뒤 다시 실행해 주세요."

case "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" in
  1) jdk=aarch64 jdk_sum=59422c2292ae4e76b87e00d8808dbe49cffa39af731e08bb0292ddb0af4e0261 ;;
  *) jdk=x64 jdk_sum=0ceaf7060b2c9dbbe8ecc4fb9351c6b4cf24e4350d58772c9656589933a4fdeb ;;
esac

say "1/4 도구와 앱 코드 받기"
mkdir -p "$HOME_DIR"
if [ -d "$APP/.git" ]; then
  git -C "$APP" remote set-url origin https://github.com/leyloslog/myphotos
  git -C "$APP" pull --quiet --autostash --ff-only
else
  git clone --quiet --branch "$BRANCH" https://github.com/leyloslog/myphotos "$APP"
fi
if [ "$(git -C "$HOME_DIR/flutter" describe --tags --exact-match 2>/dev/null || true)" != "$FLUTTER_VERSION" ]; then
  rm -rf "$HOME_DIR/flutter"
  git clone --quiet --depth 1 --branch "$FLUTTER_VERSION" \
    https://github.com/flutter/flutter.git "$HOME_DIR/flutter"
fi

export JAVA_HOME="$HOME_DIR/jdk/Contents/Home"
if [ ! -x "$JAVA_HOME/bin/keytool" ]; then
  fetch "https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.8%2B9/OpenJDK21U-jdk_${jdk}_mac_hotspot_21.0.8_9.tar.gz" \
    "$HOME_DIR/jdk.tgz" 256 "$jdk_sum"
  rm -rf "$HOME_DIR/jdk"; mkdir "$HOME_DIR/jdk"
  tar -xzf "$HOME_DIR/jdk.tgz" -C "$HOME_DIR/jdk" --strip-components 1
  rm "$HOME_DIR/jdk.tgz"
fi

export ANDROID_HOME="$HOME_DIR/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
sdkmanager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [ ! -x "$sdkmanager" ]; then
  # 더 새 도구(24)는 사용 조건을 묻지도, 동의를 기록하지도 않아 앱 만들기가 멈춘다.
  fetch https://dl.google.com/android/repository/commandlinetools-mac-14742923_latest.zip \
    "$HOME_DIR/sdk.zip" 1 cc27cca4b84bfdbc7df17e3d0a01d0c640d8ee71
  rm -rf "$ANDROID_HOME/cmdline-tools"; mkdir -p "$ANDROID_HOME/cmdline-tools"
  unzip -q "$HOME_DIR/sdk.zip" -d "$ANDROID_HOME/cmdline-tools"
  mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm "$HOME_DIR/sdk.zip"
fi

say "2/4 구글 사용 조건"
if [ ! -f "$ANDROID_HOME/licenses/android-sdk-license" ]; then
  if [ -n "${ACCEPT_LICENSES:-}" ]; then
    echo y | "$sdkmanager" platform-tools >/dev/null
  else
    echo "안드로이드 도구의 사용 조건이 나와요. 읽어 보고 동의하면 y를 누르고 엔터를 누르세요."
    "$sdkmanager" platform-tools </dev/tty || true
  fi
  [ -f "$ANDROID_HOME/licenses/android-sdk-license" ] || stop "사용 조건에 동의해야 이어서 할 수 있어요."
fi
echo "완료"

say "3/4 서명 열쇠"
export PHOTO_TIDY_KEY="$KEY_DIR/key.properties"
if [ -f "$PHOTO_TIDY_KEY" ] && [ -f "$KEY_DIR/upload.jks" ]; then
  echo "전에 만든 열쇠를 써요."
elif [ -e "$PHOTO_TIDY_KEY" ] || [ -e "$KEY_DIR/upload.jks" ]; then
  stop "$KEY_DIR 안의 파일 두 개 중 하나가 없어요. 백업해 둔 폴더를 되돌려 놓고 다시 실행해 주세요."
else
  (
    umask 077
    mkdir -p "$KEY_DIR"
    KEY_PASS=$(openssl rand -hex 16)
    export KEY_PASS
    "$JAVA_HOME/bin/keytool" -genkeypair -keystore "$KEY_DIR/new.jks" -storetype PKCS12 \
      -alias upload -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=My Photos" \
      -storepass:env KEY_PASS -keypass:env KEY_PASS 2>/dev/null
    printf 'storePassword=%s\nkeyAlias=upload\n' "$KEY_PASS" > "$PHOTO_TIDY_KEY"
    mv "$KEY_DIR/new.jks" "$KEY_DIR/upload.jks"
  )
  echo "새 열쇠를 만들었어요."
fi

say "4/4 앱 만들기"
echo "처음에는 20분 넘게 걸릴 수 있어요."
cd "$APP"
"$HOME_DIR/flutter/bin/flutter" --suppress-analytics pub get
"$HOME_DIR/flutter/bin/flutter" build appbundle --release
aab=build/app/outputs/bundle/release/app-release.aab

# 만든 파일이 정말 내 열쇠로 서명됐는지 지문을 견준다.
print_of() { LC_ALL=C "$JAVA_HOME/bin/keytool" -J-Duser.language=en "$@" 2>/dev/null | awk '/SHA256:/ { print $2; exit }'; }
KEY_PASS=$(sed -n 's/^storePassword=//p' "$PHOTO_TIDY_KEY")
export KEY_PASS
mine=$(print_of -list -v -keystore "$KEY_DIR/upload.jks" -alias upload -storepass:env KEY_PASS)
made=$(print_of -printcert -jarfile "$aab")
[ -n "$mine" ] && [ "$mine" = "$made" ] || stop "서명이 열쇠와 달라요. 위에 나온 글을 복사해서 보내 주세요."

mkdir -p "$(dirname "$OUT")"
cp "$aab" "$OUT"
say "다 만들었어요. 바탕화면의 '$(basename "$OUT")' 을 구글 플레이에 올리면 돼요."
cat <<T
꼭 해 두세요: $KEY_DIR 폴더를 USB나 개인 클라우드에 통째로 백업하세요.
  업데이트할 때마다 이 열쇠가 필요해요. 폴더 안에 비밀번호도 있으니 다른 사람에게 보내지 마세요.
T
