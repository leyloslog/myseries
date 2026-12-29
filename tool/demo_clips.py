"""체험판의 예시 동영상: 그림을 천천히 훑는 짧은 영상과 잔잔한 소리(ffmpeg가 있어야 한다)."""
import base64, json, os, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor

OUT = 'build/web/assets/demo/'


def clip(p):
    n = min(p['seconds'], 12)
    k = f"on/{n * 25}"
    size = f"540x{round(540 * p['h'] / p['w'] / 2) * 2}"
    move = f"scale=1440:-2,zoompan=z='1+0.25*{k}':x='(iw-iw/zoom)*{k}':y='(ih-ih/zoom)/2':d=1:fps=25:s={size}"
    with tempfile.NamedTemporaryFile(suffix='.jpg') as f:
        f.write(base64.b64decode(p['data']))
        f.flush()
        subprocess.run(
            ['ffmpeg', '-v', 'error', '-y', '-loop', '1', '-framerate', '25', '-i', f.name,
             '-f', 'lavfi', '-i', f'sine=220:duration={n}', '-t', str(n), '-vf', move, '-af', 'volume=0.15',
             '-c:v', 'libx264', '-crf', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '48k',
             '-movflags', '+faststart', f"{OUT}{p['id']}.mp4"], check=True)


with ThreadPoolExecutor(os.cpu_count()) as pool:
    list(pool.map(clip, [p for p in json.load(open(OUT + 'photos.json')) if p.get('video')]))
