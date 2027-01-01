"""스토어 화면에 쓰는 예시 보관함을 언어마다 만든다.

    python3 store/photos.py <원본 사진 폴더> <scikit-image wheel> <NotoSansCJK 폴더> <출력 폴더>

사진은 퍼블릭 도메인·CC0만 모은 PD12M(store/photos.json에 번호)과 scikit-image의 CC0 사진(고양이, 커피)이다.
캡처 화면과 영수증은 언어마다 지어내 그린다. 이어서 tool/demo_metrics.dart 가 픽셀 수치를 채운다.
"""
import base64, io, json, os, random, sys, urllib.request, zipfile
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

cache, wheel, noto, out = sys.argv[1:]
here = os.path.dirname(os.path.abspath(__file__))
os.makedirs(cache, exist_ok=True)
os.makedirs(out, exist_ok=True)
URL = 'https://pd12m.s3.us-west-2.amazonaws.com/images/%s.jpeg'
DAY = 1440
HOME, VENICE, ALPS, JEJU = (37.55, 126.99), (45.437, 12.333), (46.686, 7.863), (33.46, 126.7)


def load(i):
    f = f'{cache}/{i}.jpg'
    if not os.path.exists(f):
        im = ImageOps.exif_transpose(Image.open(io.BytesIO(urllib.request.urlopen(URL % i, timeout=60).read()))).convert('RGB')
        im.thumbnail((1400, 1400))
        im.save(f, quality=92)
    return Image.open(f).convert('RGB')


pics = {k: [load(i) for i in v] for k, v in json.load(open(f'{here}/photos.json')).items()}
with zipfile.ZipFile(wheel) as z:
    cat, coffee = [Image.open(io.BytesIO(z.read(f'skimage/data/{n}.png'))).convert('RGB') for n in ('chelsea', 'coffee')]

# 언어마다 지어낸 캡처 속 글자
TEXT = dict(
    ko=dict(
        chat=[['토요일에 시간 돼?', '응 두 시쯤 어때', '좋아, 역 앞에서 봐', '사진도 보내줄게'], ['도착하면 연락해', '지금 가는 중', '천천히 와', '고마워!']],
        am='오후 3:2%d', shop=[('종이 공예 조명', '39,000원'), ('도자기 화병', '52,000원')], buy=['무료 배송', '장바구니 담기'],
        place=['골목 식당', '바다 식당', '언덕 카페'], info=['영업 중 · 21:00에 종료', '방문자 리뷰 128', '예약하기'],
        size=('사이즈표', ['     총장  어깨너비  가슴단면', 'S   62   44   50', 'M   64   46   52', 'L   66   48   54']),
        bill=('영수증', [('커피', '4,500'), ('케이크', '6,500'), ('합계', '11,000원')], '승인번호 00000000'),
        code='인증번호 482913', code2='[예시] 3분 안에 입력해 주세요', ship=('배송 완료', ['[예시] 문 앞에 도착했어요'])),
    en=dict(
        chat=[['Free on Saturday?', 'Yes, around two?', 'See you at the station', 'I’ll send the photos'], ['Text me when you arrive', 'On my way', 'Take your time', 'Thank you!']],
        am='3:2%d PM', shop=[('Paper Craft Lamp', '$39.00'), ('Porcelain Vase', '$52.00')], buy=['Free shipping', 'Add to cart'],
        place=['Corner Kitchen', 'Seaside Grill', 'Hilltop Food Hall'], info=['Open now · Closes at 9 PM', '128 reviews', 'Directions'],
        size=('Size chart', ['      Length  Shoulder  Chest', 'S    24.4   17.3   19.7', 'M    25.2   18.1   20.5', 'L    26.0   18.9   21.3']),
        bill=('Receipt', [('Coffee', '4.50'), ('Cake', '6.50'), ('Total', '$11.00')], 'Approval 00000000'),
        code='Verification code 482913', code2='[Sample] Valid for 3 minutes', ship=('Package delivered', ['[Sample] Your package is', 'at the front door'])),
    ja=dict(
        chat=[['土曜日、空いてる？', '2時ごろはどう？', 'じゃあ駅前で', '写真も送るね'], ['着いたら連絡してね', '今向かってる', 'ゆっくりでいいよ', 'ありがとう！']],
        am='午後 3:2%d', shop=[('ペーパークラフト照明', '¥3,900'), ('陶器の花瓶', '¥5,200')], buy=['送料無料', 'カートに入れる'],
        place=['路地裏食堂', '海辺の食堂', '丘の上カフェ'], info=['営業中 · 21:00まで', '口コミ 128件', 'ルート案内'],
        size=('サイズ表', ['     着丈   肩幅   身幅', 'S   62   44   50', 'M   64   46   52', 'L   66   48   54']),
        bill=('領収書', [('コーヒー', '450'), ('ケーキ', '650'), ('合計', '¥1,100')], '承認番号 00000000'),
        code='認証番号 482913', code2='［見本］3分以内に入力してください', ship=('配達完了', ['［見本］お荷物を玄関前に', 'お届けしました'])),
    hans=dict(
        chat=[['周六有空吗？', '两点左右怎么样', '好，车站前见', '照片也发给你'], ['到了告诉我', '正在路上', '慢慢来', '谢谢！']],
        am='下午 3:2%d', shop=[('纸艺灯', '¥199'), ('陶瓷花瓶', '¥259')], buy=['包邮', '加入购物车'],
        place=['巷子餐厅', '海边餐厅', '山坡咖啡馆'], info=['营业中 · 21:00 打烊', '128 条评价', '导航'],
        size=('尺码表', ['     衣长   肩宽   胸围', 'S   62   44   100', 'M   64   46   104', 'L   66   48   108']),
        bill=('收据', [('咖啡', '25'), ('蛋糕', '35'), ('合计', '¥60')], '授权号 00000000'),
        code='验证码 482913', code2='[示例] 3 分钟内有效', ship=('包裹已签收', ['[示例] 已放在门口'])),
    hant=dict(
        chat=[['週六有空嗎？', '兩點左右如何', '好，車站前見', '照片也傳給你'], ['到了跟我說', '正在路上', '慢慢來', '謝謝！']],
        am='下午 3:2%d', shop=[('紙藝燈', 'NT$990'), ('陶瓷花瓶', 'NT$1,290')], buy=['免運', '加入購物車'],
        place=['巷弄餐廳', '海邊餐廳', '山坡咖啡館'], info=['營業中 · 21:00 打烊', '128 則評論', '導航'],
        size=('尺寸表', ['     衣長   肩寬   胸圍', 'S   62   44   100', 'M   64   46   104', 'L   66   48   108']),
        bill=('收據', [('咖啡', '120'), ('蛋糕', '180'), ('合計', 'NT$300')], '授權碼 00000000'),
        code='驗證碼 482913', code2='[範例] 3 分鐘內有效', ship=('包裹已送達', ['[範例] 已放在門口'])),
)


def crop(im, x, y, s, ratio):
    """왼쪽 위 (x, y)에서 폭 s만큼(비율) 자른다. ratio = 가로/세로."""
    w = im.width * s
    h = min(w / ratio, im.height * (1 - y))
    w = min(h * ratio, im.width * (1 - x))
    return im.crop((int(im.width * x), int(im.height * y), int(im.width * x + w), int(im.height * y + h)))


def build(lang, t):
    r, photos = random.Random(4), []

    def font(size, bold=False):
        w = 'Bold' if bold else 'Regular'
        if lang in ('hans', 'hant'):
            return ImageFont.truetype(f'{noto}/NotoSansCJK-{w}.ttc', size, index=2 if lang == 'hans' else 3)
        return ImageFont.truetype(f'{here}/../assets/fonts/Pretendard{"JP" if lang == "ja" else ""}-{w}.otf', size)

    def add(im, ago, at=HOME, mb=None, side=1000, w=4032, **info):
        im = im.copy()
        im.thumbnail((side, side))
        raw = io.BytesIO()
        im.save(raw, 'JPEG', quality=88)
        photos.append(dict(id=f'p{len(photos):03d}', data=base64.b64encode(raw.getvalue()).decode(), ago=int(ago), w=w, h=round(w * im.height / im.width),
                           bytes=int((mb or r.uniform(1.8, 5.2)) * 1e6), at=[round(c + r.uniform(-.02, .02), 4) for c in at], **info))

    SKY, FLOWER, CAT, CUP = {'Sky': .9, 'Mountain': .8}, {'Flower': .95, 'Plant': .9}, {'Cat': .95}, {'Coffee': .93, 'Cup': .8}
    # 맨 앞에는 '한 장씩 정리' 화면에 나올 세로 사진을 둔다.
    first = [('flower', 13), ('sky', 6), ('town', 3)]
    for i, (k, n) in enumerate(first):
        add(pics[k][n], 300 + i * 200, labels=SKY if k != 'flower' else FLOWER)
    # 여행
    for i, im in enumerate(pics['venice']):
        add(im, 71 * DAY + i * 300, VENICE, labels=SKY)
        add(crop(im, .0, .3, .55, .75), 71.8 * DAY + i * 310, VENICE, labels=SKY)
        add(crop(im, .45, .1, .55, 1), 72.6 * DAY + i * 320, VENICE, labels=SKY)
    for i, im in enumerate(pics['alps']):
        add(im, 66.4 * DAY + i * 500, ALPS, labels=SKY)
    for i, im in enumerate(pics['jeju']):
        add(im, 23 * DAY + i * 400, JEJU, labels=SKY)
    # 비슷하게 이어 찍은 사진
    for im, ago, at, labels in [(cat, 2, HOME, CAT), (pics['sky'][0], 4, HOME, SKY), (pics['cake'][0], 9, HOME, {'Cake': .95}),
                                (coffee, 6, HOME, CUP), (pics['sky'][3], 11, HOME, SKY)]:
        add(im, ago * DAY, at, 4.4, labels=labels)
        add(crop(im, .004, .004, .99, im.width / im.height), ago * DAY + 1, at, 4.1, labels=labels)
        add(crop(im, .0, .006, .985, im.width / im.height), ago * DAY + 2, at, 3.9, labels=labels)
    # 평소 사진
    rest = [(im, dict(labels=SKY)) for k in ('sky', 'town') for i, im in enumerate(pics[k]) if (k, i) not in [*first, ('sky', 0), ('sky', 3)]]
    rest += [(im, dict(labels=FLOWER)) for i, im in enumerate(pics['flower']) if ('flower', i) not in first]
    rest += [(im, dict(labels={'Animal': .9})) for im in pics['animal']]
    rest += [(crop(cat, x, y, s, q), dict(labels=CAT)) for x, y, s, q in [(.2, .0, .6, 1), (.0, .0, .5, .75), (.45, .1, .5, .75)]]
    rest += [(im, dict(labels={'Food': .95, 'Meal': .9})) for im in pics['meal']]
    rest += [(im, dict(labels={'Fruit': .9, 'Food': .8, 'Lunch': .7})) for im in pics['cake'][1:]]
    rest += [(crop(coffee, .28, .02, .62, 1), dict(labels=CUP)), (crop(coffee, .5, .4, .45, 1), dict(labels=CUP))]
    rest += [(im, dict(labels={'Product': .9})) for im in pics['thing'][:2]]
    r.shuffle(rest)
    for i, (im, info) in enumerate(rest):
        add(im, (1.2 + i * .9) * DAY + r.randint(0, 900) if i < 22 else (30 + (i - 22) * 1.1) * DAY + r.randint(0, 900), **info)
    # 동영상과 큰 사진
    for (k, i), mb, ago in [(('jeju', 1), 612, 25.5), (('alps', 3), 344, 68.4), (('animal', 4), 128, 34), (('sky', 11), 73, 47)]:
        add(crop(pics[k][i], .02, .02, .9, .8 if k == 'animal' else 1), ago * DAY, mb=mb, video=True, seconds=int(mb / 2), at=dict(jeju=JEJU, alps=ALPS).get(k, HOME))
    for k, i, mb in [('sky', 5, 41), ('sky', 7, 28)]:
        add(crop(pics[k][i], .0, .02, .97, 1.4), r.randint(80, 100) * DAY, mb=mb, w=8064, labels=SKY)
    # 흔들리거나 까맣게 나온 사진
    for im, ago in [(pics['meal'][2], 13), (cat, 19), (pics['flower'][3], 31), (coffee, 44), (pics['meal'][0], 52), (pics['flower'][5], 57)]:
        small = im.copy()
        small.thumbnail((500, 500))
        w, h = small.size
        blur = sum_shift(small)
        add(blur.filter(ImageFilter.GaussianBlur(6)), ago * DAY, mb=r.uniform(1.2, 2.2))
    dark = Image.new('RGB', (180, 240))
    dark.putdata([(r.randint(0, 14),) * 3 for _ in range(180 * 240)])
    add(dark.resize((540, 720), 0), 26 * DAY, w=3024, mb=1.2)

    # 지어낸 캡처 화면(두 배 크기로 그린다)
    def shot(ago, text, draw, bg='white'):
        im = Image.new('RGB', (720, 1560), bg)
        g = ImageDraw.Draw(im)
        g.text((48, 28), '12:00', font=font(30, True), fill='black')
        draw(im, g)
        add(im, ago * DAY, w=1206, mb=r.uniform(.4, 1.1), shot=True, text=text)

    def chat(ago, lines):
        def draw(im, g):
            y = 180
            for k, s in enumerate(lines):
                w = g.textlength(s, font=font(36)) + 60
                x = 684 - w if k % 2 else 36
                g.rounded_rectangle((x, y, x + w, y + 84), 40, fill='#111' if k % 2 else 'white')
                g.text((x + 30, y + 42), s, font=font(36), fill='white' if k % 2 else '#111', anchor='lm')
                y += 112
        shot(ago, '\n'.join(lines + [t['am'] % k for k in range(4)]), draw, '#E9E9EE')

    def page(ago, title, rows, pic=None):
        def draw(im, g):
            y = 560
            if pic is not None:
                im.paste(ImageOps.fit(pic, (720, 660)), (0, 110))
                y = 830
            g.text((48, y), title, font=font(50, True), fill='#111')
            for k, s in enumerate(rows):
                g.text((48, y + 96 + k * 64), s, font=font(33), fill='#555')
        shot(ago, '\n'.join([title, *rows]), draw)

    for k, c in enumerate(t['chat']):
        chat(8.3 + k * 17, c)
    for k, (name, price) in enumerate(t['shop']):
        page(5.1 + k * 14, name, [price, *t['buy']], pics['thing'][k])
    for k, name in enumerate(t['place']):
        page(3.2 + k * 12, name, t['info'], [pics['meal'][3], pics['meal'][6], coffee][k])
    page(12.4, *t['size'], pics['thing'][1])
    page(16.2, t['code'], [t['code2']])
    page(33.1, t['code'].replace('482913', '075261'), [t['code2']])
    page(39.5, *t['ship'])
    bill = Image.new('RGB', (900, 1200), '#8d8a84')
    g = ImageDraw.Draw(bill)
    g.rectangle((130, 90, 770, 1110), fill='#f9f8f4')
    title, rows, note = t['bill']
    g.text((450, 190), title, font=font(56, True), fill='#222', anchor='mm')
    for k, (a, b) in enumerate(rows):
        g.text((190, 330 + k * 100), a, font=font(42), fill='#222', anchor='lm')
        g.text((710, 330 + k * 100), b, font=font(42), fill='#222', anchor='rm')
    g.line((190, 480, 710, 480), fill='#999', width=3)
    g.text((190, 720), note, font=font(32), fill='#777', anchor='lm')
    add(bill, 6 * DAY + 20, w=3024, mb=2.1, text='\n'.join([title, *(f'{a} {b}' for a, b in rows), note]), labels={'Paper': .8})

    with open(f'{out}/{lang}.json', 'w') as f:
        f.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in photos) + '\n]')
    print(lang, len(photos), '장', os.path.getsize(f'{out}/{lang}.json') // 1024, 'KB')


def sum_shift(im):
    """손이 흔들린 것처럼 옆으로 번지게 한다."""
    acc = im
    for k in range(1, 9):
        moved = im.transform(im.size, Image.Transform.AFFINE, (1, 0, k * 3, 0, 1, k * 1.5))
        acc = Image.blend(acc, moved, 1 / (k + 1))
    w, h = im.size
    return acc.crop((0, 0, w - 26, h - 14))


for name, words in TEXT.items():
    build(name, words)
