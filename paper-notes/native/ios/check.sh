#!/bin/bash
# 시뮬레이터에서 앱을 켠다. PDF를 넣고 필기한 뒤 앱을 껐다 켜서 남아 있는지, 글꼴·PDF 일꾼·PubMed·백업이 되는지 본다.
set -u
app=build/Build/Products/Debug-iphonesimulator/MyNotes.app; id=com.soyellll.mynotes; mkdir -p shots
ls "$app" "$app/app" "$app/web" "$app/PlugIns/MyNotesWidget.appex" || exit 1
dev=$(xcrun simctl list devices available -j | python3 -c "import json,sys; print([d['udid'] for r,l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in l if d['name'].startswith('$1')][-1])")
xcrun simctl boot "$dev"; xcrun simctl bootstatus "$dev" -b >/dev/null
xcrun simctl install "$dev" "$app" || exit 1
photos() { for f in shots/*.png; do sips -Z 700 -s format jpeg -s formatOptions 45 "$f" --out "$f.jpg" >/dev/null; echo "SHOT $(basename "$f" .png) $(base64 -i "$f.jpg" | tr -d '\n')"; done; }
why() { # 실패했을 때: 화면, 앱이 살아 있는지, 꺼진 기록
  photos; echo "살아 있음: $(xcrun simctl spawn "$dev" launchctl list | grep -c $id)"; ls -t ~/Library/Logs/DiagnosticReports 2>/dev/null | head -5
  for f in $(ls -t ~/Library/Logs/DiagnosticReports/MyNotes* 2>/dev/null | head -1); do head -c 6000 "$f"; done
  xcrun simctl spawn "$dev" log show --last 5m --style compact --predicate 'process == "MyNotes" AND messageType >= 16' 2>/dev/null | tail -25 | cut -c1-300
}
run() { # 이름, 자바스크립트, 있어야 할 결과
  xcrun simctl terminate "$dev" $id 2>/dev/null
  SIMCTL_CHILD_NOTES_JS="$until $2" xcrun simctl launch --stdout="$PWD/shots/$1.txt" --stderr="$PWD/shots/$1.err" "$dev" $id || exit 1
  for i in $(seq ${wait:-60}); do grep -q CHECK "shots/$1.txt" 2>/dev/null && break; sleep 1; done
  sleep 2; xcrun simctl io "$dev" screenshot "shots/$1.png" >/dev/null 2>&1
  echo "$1: $(grep CHECK "shots/$1.txt" | cut -c1-900)"
  grep CHECK "shots/$1.txt" | grep -q "$3" || { echo "::error title=$1::결과가 다름: $(cat "shots/$1.txt" "shots/$1.err" | tail -c 900 | tr '\n' ' ')"; why; exit 1; }
}
until='const until = async f => { for (let i = 0; i < 200; i++) { if (await f()) return; await new Promise(r => setTimeout(r, 100)); } throw new Error("기다리다 끝남 " + f + " " + document.body.innerText.slice(0, 200)); }; await until(() => Store.state.remote === "off");'
# 막 켠 시뮬레이터는 첫 실행이 몇 분 걸릴 때가 있다
wait=300 run 1-home 'await until(async () => (await document.fonts.load("600 16px \"Pretendard Variable\"", "가")).length); return "home top=" + Math.round(document.body.getBoundingClientRect().top) + " sync=" + document.querySelector("#sync").textContent;' '이 기기에만 저장됨'
# 7MB가 넘는 PDF로, 3MB씩 나누어 저장하는 자리까지 지난다. 파일을 고르는 창 대신 앱이 받는 자리에 바로 넣는다.
run 2-write 'const d = await PDFLib.PDFDocument.create(), g = d.addPage([400, 560]); g.drawText("Angelica gigas test page", { x: 40, y: 480 }); const pdf = new Uint8Array(await new Blob([await d.save(), "\n%" + "x".repeat(7e6) + "\n"]).arrayBuffer()); const t = new DataTransfer(); t.items.add(new File([pdf], "시험 노트.pdf", { type: "application/pdf" })); const f = document.querySelector("#file"); f.files = t.files; f.dispatchEvent(new Event("change")); await until(() => document.querySelector(".modal footer .primary")); document.querySelector(".modal footer .primary").click(); await until(() => V.pages[0] && V.pages[0].ink); V.memoAt(V.pages[0], 0, 100, { v: "아이폰 메모" }, false); const b = await Store.getPDF(V.it); __leave(); document.dispatchEvent(new Event("visibilitychange")); await new Promise(r => setTimeout(r, 1500)); return "write same=" + (b.byteLength === pdf.length && Zip.crc(new Uint8Array(b)) === Zip.crc(pdf)) + " text=" + (await V.pageText(1)).trim();' 'same=true text=Angelica gigas test page'
run 3-again 'await until(() => V.pages[0] && V.pages[0].ink && V.all("n").length); return "again " + V.all("n")[0].o.v + " / " + V.it.title;' 'again 아이폰 메모'
run 4-backup 'await until(() => V.pages[0] && V.pages[0].ink); document.querySelector("#bback").click(); await until(() => !document.querySelector("#library").hidden); Exp.backup(true); await new Promise(r => setTimeout(r, 4000)); return "backup " + document.querySelector("#toast").textContent;' 'backup'
# 유튜브 재생 창이 뜨고 제목과 그림을 받는지 본다(화면 사진으로 재생도 확인)
run 6-tube 'await until(() => !document.querySelector("#library").hidden || V.pages[0]); await App.open(Store.live()[0]); await until(() => V.pages[0] && V.pages[0].pics); Media.words("https://youtu.be/aqz-KE-bpKQ"); await until(() => V.all("i").some(x => x.o.k === "y" && x.o.im && x.o.v)); Media.off(); V.hidePop(); document.querySelector("button.play").click(); await new Promise(r => setTimeout(r, 6000)); return "tube " + V.all("i")[0].o.v;' 'tube '
run 5-pubmed 'let r; try { r = await PM.search("35486828"); } catch (e) { return "pubmed error " + e.message; } return "pubmed " + r[0].title + " | " + r[0].journal + " | " + r[0].year + " | " + r[0].doi;' '10.1080/19440049.2022.2069291'
echo "::group::화면 사진(base64)"
photos
echo "::endgroup::"
