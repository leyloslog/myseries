#!/bin/bash
# 시뮬레이터에서 앱을 두 번 켜 본다. 처음에 예시 단어장을 넣고, 다시 켰을 때 남아 있는지, 글꼴과 목소리가 들어왔는지 본다.
set -u
app=build/Build/Products/Debug-iphonesimulator/MyCards.app; id=com.soyellll.mycards; mkdir -p shots
ls "$app" "$app/offline" "$app/vendor"
dev=$(xcrun simctl list devices available -j | python3 -c "import json,sys; print([d['udid'] for r,l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in l if d['name'].startswith('iPhone')][-1])")
xcrun simctl boot "$dev"; xcrun simctl bootstatus "$dev" -b >/dev/null
xcrun simctl install "$dev" "$app" || exit 1
run() { # 이름, 언어, 자바스크립트, 있어야 할 결과
  xcrun simctl terminate "$dev" $id 2>/dev/null
  SIMCTL_CHILD_CARDS_JS="$3" xcrun simctl launch --stdout="$PWD/shots/$1.txt" --stderr="$PWD/shots/$1.err" "$dev" $id -AppleLanguages "($2)" || exit 1
  for i in $(seq 40); do grep -q CHECK "shots/$1.txt" 2>/dev/null && break; sleep 1; done
  sleep 2; xcrun simctl io "$dev" screenshot "shots/$1.png" >/dev/null 2>&1
  echo "::notice title=$1::$(grep CHECK "shots/$1.txt" | cut -c1-900)"
  grep CHECK "shots/$1.txt" | grep -q "$4" || { echo "::error title=$1::결과가 다름: $(cat "shots/$1.txt" "shots/$1.err" | tail -c 900 | tr '\n' ' ')"; exit 1; }
}
wait='const until = async f => { for (let i = 0; i < 100; i++) { if (f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error("기다리다 끝남 " + f); }; await until(() => window.__cards && document.querySelector("h1"));'
run 1-ko ko "$wait document.querySelector('[data-a=sample]').click(); await until(() => __cards.cards.size === 12); document.querySelector('[data-a=back]').click(); await document.fonts.load('600 16px \"Pretendard Variable\"', '가'); await new Promise(r => setTimeout(r, 1500)); const cs = getComputedStyle(document.querySelector('#app')); return ['nav=' + document.querySelector('#nav').innerText.split('\\n')[0], 'font=' + document.fonts.check('600 16px \"Pretendard Variable\"', '가') + [...document.fonts].map(f => f.status), 'voices=' + speechSynthesis.getVoices().length, 'top=' + cs.borderTopWidth, 'wide=' + (document.documentElement.scrollWidth - innerWidth), 'ok=' + (document.fonts.check('600 16px \"Pretendard Variable\"', '가') && speechSynthesis.getVoices().length > 0)].join(' ')" "nav=단어장.*wide=0 ok=true"
run 2-ja ja "$wait const n = __cards.cards.size; document.querySelector('[data-a=study]').click(); await until(() => document.querySelector('.study')); document.querySelector('[data-a=show]').click(); await new Promise(r => setTimeout(r, 800)); return 'cards=' + n + ' title=' + document.title" "cards=12 title=わたしの単語帳"
run 3-zh zh-Hans "$wait document.querySelector('[data-a=settings]').click(); await new Promise(r => setTimeout(r, 500)); return 'saved=' + document.body.innerText.includes('保存在此手机')" "saved=true"
run 4-en en "$wait document.querySelector('[data-a=tab][data-v=add]').click(); return 'nav=' + document.querySelector('#nav').innerText.split('\\n')[0]" "nav=Decks"
# 사진을 내려받지 못하는 곳에서도 볼 수 있게 작게 줄여 기록에 싣는다.
echo "::group::화면 사진(base64)"
for f in shots/*.png; do sips -Z 700 -s format jpeg -s formatOptions 45 "$f" --out "$f.jpg" >/dev/null; echo "SHOT $(basename "$f" .png) $(base64 -i "$f.jpg" | tr -d '\n')"; done
echo "::endgroup::"
