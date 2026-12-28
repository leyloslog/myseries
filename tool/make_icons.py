"""tool/icon.svg로 아이폰·안드로이드 앱 아이콘을 모두 다시 만든다.

사용: python3 tool/make_icons.py   (Pillow, Playwright의 Chromium 필요)
안드로이드 8 이상은 res/drawable/ic_launcher_art.xml(같은 그림)을 쓰므로 그림을 바꾸면 함께 고친다.
"""
import json, os, subprocess, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = """
const {chromium}=require('playwright');(async()=>{
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1024,height:1024}});
await p.setContent('<style>*{margin:0}svg{display:block}</style>'+require('fs').readFileSync(process.argv[1],'utf8'));
await p.screenshot({path:process.argv[2]});await b.close()})()"""

with tempfile.TemporaryDirectory() as d:
    out = f'{d}/icon.png'
    subprocess.run(['node', '-e', SHOT, f'{ROOT}/tool/icon.svg', out], check=True)
    art = Image.open(out).convert('RGB')  # 스토어는 투명한 아이콘을 받지 않는다.

ios = f'{ROOT}/ios/Runner/Assets.xcassets/AppIcon.appiconset'
sizes = {i['filename']: round(float(i['size'].split('x')[0]) * int(i['scale'][0]))
         for i in json.load(open(f'{ios}/Contents.json'))['images']}
for name, px in sizes.items():
    art.resize((px, px), Image.LANCZOS).save(f'{ios}/{name}', optimize=True)
for name, px in dict(mdpi=48, hdpi=72, xhdpi=96, xxhdpi=144, xxxhdpi=192).items():
    art.resize((px, px), Image.LANCZOS).save(
        f'{ROOT}/android/app/src/main/res/mipmap-{name}/ic_launcher.png', optimize=True)
