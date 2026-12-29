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
python3 tool/demo_clips.py
dart run tool/demo_metrics.dart build/web/assets/demo/photos.json
# 중국어 화면에 나올 수 있는 한자만 담은 글꼴(pip install fonttools).
for w in Regular Bold; do
  cat lib/core/words.dart demo/main.dart assets/cities.tsv | python3 -m fontTools.subset "$3/NotoSansCJK-$w.ttc" \
    --font-number=2 --text-file=/dev/stdin --desubroutinize --output-file="build/web/assets/demo/Chinese-$w.otf"
done
# 쓰지 않는 렌더러를 뺀다.
find build/web/canvaskit -type f ! -path 'build/web/canvaskit/canvaskit.js' ! -path 'build/web/canvaskit/canvaskit.wasm' -delete
find build/web -type d -empty -delete
