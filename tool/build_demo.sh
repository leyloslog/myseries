#!/usr/bin/env bash
# 웹 체험판을 build/web 에 만든다.
#   tool/build_demo.sh <scikit-image wheel> <scikit-learn wheel> <NotoSansCJK 폴더>
# 예시 사진은 휴대폰 앱에 들어가지 않도록 자산 목록 대신 빌드 결과에만 넣는다.
set -euo pipefail
cd "$(dirname "$0")/.."
flutter build web --release -t demo/main.dart --no-web-resources-cdn --no-wasm-dry-run --base-href /
sed -i '/<base href/d' build/web/index.html
rm -rf build/web/assets/demo
python3 tool/demo_photos.py "$1" "$2" build/web/assets/demo
# 예시 동영상: 그림을 천천히 훑는 짧은 영상과 잔잔한 소리(ffmpeg).
python3 - <<'PY'
import base64, json, subprocess
at = 'build/web/assets/demo/'
for p in json.load(open(at + 'photos.json')):
    if not p.get('video'):
        continue
    n = min(p['seconds'], 12)
    subprocess.run(
        ['ffmpeg', '-v', 'error', '-y', '-f', 'mjpeg', '-loop', '1', '-framerate', '25', '-i', '-',
         '-f', 'lavfi', '-i', f'sine=220:duration={n}', '-t', str(n),
         '-vf', f"scale=1440:-2,zoompan=z='1+0.25*on/{n * 25}':x='(iw-iw/zoom)*on/{n * 25}':y='(ih-ih/zoom)/2':d=1:fps=25:s=540x{round(540 * p['h'] / p['w'] / 2) * 2}",
         '-af', 'volume=0.15', '-c:v', 'libx264', '-crf', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '48k',
         '-movflags', '+faststart', f"{at}{p['id']}.mp4"],
        input=base64.b64decode(p['data']), check=True)
PY
dart run tool/demo_metrics.dart build/web/assets/demo/photos.json
# 중국어 화면에 나올 수 있는 한자만 담은 글꼴(pip install fonttools).
for w in Regular Bold; do
  cat lib/core/words.dart demo/main.dart assets/cities.tsv | python3 -m fontTools.subset "$3/NotoSansCJK-$w.ttc" \
    --font-number=2 --text-file=/dev/stdin --desubroutinize --output-file="build/web/assets/demo/Chinese-$w.otf"
done
# 쓰지 않는 렌더러를 뺀다.
find build/web/canvaskit -type f ! -path 'build/web/canvaskit/canvaskit.js' ! -path 'build/web/canvaskit/canvaskit.wasm' -delete
find build/web -type d -empty -delete
