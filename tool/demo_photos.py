"""체험판에 쓰는 예시 사진을 만든다: python3 tool/demo_photos.py <scikit-image wheel> <scikit-learn wheel> <출력 폴더>

사진 수백 장을 파일 하나(photos.json)에 담는다. 이어서 tool/demo_metrics.dart 가 픽셀 수치를 채운다.
"""
import base64, io, json, math, os, random, sys, zipfile
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont, ImageOps

ski, skl, out = zipfile.ZipFile(sys.argv[1]), zipfile.ZipFile(sys.argv[2]), sys.argv[3]
os.makedirs(out, exist_ok=True)
FONT = os.path.join(os.path.dirname(__file__), '../assets/fonts/Pretendard-%s.otf')
DAY = 1440
photos = []


def src(name):
    z, p = (skl, 'sklearn/datasets/images/') if name in ('china.jpg', 'flower.jpg') else (ski, 'skimage/data/')
    return Image.open(io.BytesIO(z.read(p + name))).convert('RGB')


def add(img, ago, w=4032, mb=3.2, q=86, side=720, **info):
    """ago: 몇 분 전에 찍었는지."""
    img = img.copy()
    img.thumbnail((side, side))
    i = f'p{len(photos):03d}'
    raw = io.BytesIO()
    img.save(raw, 'JPEG', quality=q)
    photos.append(dict(id=i, data=base64.b64encode(raw.getvalue()).decode(), ago=int(ago), w=w, h=round(w * img.height / img.width),
                       bytes=int(mb * 1e6), **info))


def crop(img, x, y, s, ratio=0.75):
    """왼쪽 위 (x, y)에서 폭 s 만큼(모두 비율) 잘라낸다. ratio = 가로/세로."""
    w = img.width * s
    h = min(w / ratio, img.height * (1 - y))
    w = min(h * ratio, img.width * (1 - x))
    return img.crop((int(img.width * x), int(img.height * y), int(img.width * x + w), int(img.height * y + h)))


cat, coffee, bike = src('chelsea.png'), src('coffee.png'), src('motorcycle_left.png')
astro, rocket, temple, flower = src('astronaut.png'), src('rocket.jpg'), src('china.jpg'), src('flower.jpg')
CAT, CUP, SKY = {'Cat': .95}, {'Coffee': .93, 'Cup': .8}, {'Sky': .9, 'Building': .8}
BIKE, FLOWER = {'Clock': .75, 'Product': .72}, {'Flower': .95, 'Plant': .9}

# 연속으로 찍은 사진과 메신저로 다시 받은 축소본 (중복)
add(cat, 17 * DAY, labels=CAT)
add(crop(cat, .004, .004, .99, 1.5), 17 * DAY + 1, labels=CAT, mb=3.1)
add(crop(cat, .0, .006, .99, 1.5), 17 * DAY + 1, labels=CAT, mb=3.0)
small = cat.resize((300, 200))
add(small, 14 * DAY, w=1280, mb=.2, q=60, labels=CAT)
add(temple, 9 * DAY, labels=SKY, mb=4.6)
add(crop(temple, .004, .004, .99, 1.5), 9 * DAY + 1, labels=SKY, mb=4.5)
add(coffee, 5 * DAY, labels=CUP, mb=3.8)
add(coffee.resize((300, 200)), 26 * DAY, w=1280, mb=.2, q=60, labels=CUP)
add(bike, 20 * DAY, labels=BIKE, mb=5.1)
add(src('motorcycle_right.png'), 20 * DAY, labels=BIKE, mb=5.0)
add(flower, 12 * DAY, labels=FLOWER, mb=3.6)
add(crop(flower, .0, .004, .99, 1.5), 12 * DAY + 1, labels=FLOWER, mb=3.5)

# 서로 다른 사진
add(crop(cat, .22, .0, .62, 1), 6 * DAY, labels=CAT)
add(crop(cat, .0, .0, .5), 15 * DAY, labels=CAT)
add(crop(cat, .45, .1, .5), 33 * DAY, labels=CAT)
add(crop(coffee, .28, .02, .62, 1), 7 * DAY, labels=CUP)
add(crop(coffee, .5, .45, .4, 1), 18 * DAY, labels=CUP)
add(crop(coffee, .1, .1, .5), 41 * DAY, labels=CUP)
add(crop(temple, .08, .0, .5), 9 * DAY + 30, labels=SKY, mb=4.1)
add(crop(temple, .5, .3, .5, 1.4), 9 * DAY + 55, labels={'Sky': .9, 'Lake': .8}, mb=3.9)
add(crop(temple, .15, .5, .4, 1), 9 * DAY + 80, labels={'Building': .8, 'Palace': .75}, mb=4.0)
add(rocket, 50 * DAY, labels={'Sky': .85, 'Tower': .8}, mb=2.6)
add(crop(rocket, .35, .2, .35), 50 * DAY + 20, labels={'Sky': .85, 'Tower': .8}, mb=2.4)
add(crop(flower, .3, .1, .45, 1), 12 * DAY + 40, labels=FLOWER)
add(crop(flower, .0, .3, .55), 28 * DAY, labels=FLOWER)
add(crop(bike, .0, .2, .5, 1), 21 * DAY, labels=BIKE)
add(crop(bike, .5, .2, .5, 1), 22 * DAY, labels=BIKE)
add(crop(astro, .1, .0, .6), 60 * DAY, faces=1, face=.05, labels={'Person': .9})
add(crop(astro, .25, .0, .4, 1), 61 * DAY, faces=1, face=.2, labels={'Selfie': .8})
add(src('grass.png'), 70 * DAY, labels={'Pattern': .6})
add(src('brick.png'), 71 * DAY, labels={'Pattern': .6})
add(crop(temple, .3, .02, .45, 1.7), 9 * DAY + 100, video=True, seconds=24, mb=48)
add(crop(cat, .1, .1, .8, 1.7), 16 * DAY, video=True, seconds=9, mb=17)

# 흔들리거나 까맣게 나온 사진
add(coffee.filter(ImageFilter.GaussianBlur(17)), 7 * DAY + 2, mb=1.9)
add(bike.filter(ImageFilter.GaussianBlur(18)), 23 * DAY, mb=2.0)
add(crop(cat, .2, .0, .6, 1).filter(ImageFilter.GaussianBlur(13)), 34 * DAY, mb=1.7)
random.seed(1)
dark = Image.new('RGB', (180, 240))
dark.putdata([(random.randint(0, 14),) * 3 for _ in range(180 * 240)])
add(dark.resize((540, 720), 0), 26 * DAY, w=3024, mb=1.2)


# 지어낸 캡처 화면
def f(size, weight='Regular'):
    return ImageFont.truetype(FONT % weight, size)


def screen(ago, text, draw, bg='white', mb=.6):
    im = Image.new('RGB', (360, 780), bg)
    g = ImageDraw.Draw(im)
    g.text((24, 14), '12:00', font=f(15, 'SemiBold'), fill='black')
    draw(g)
    add(im, ago, w=1080, mb=mb, shot=True, text=text)


def chat(ago, lines):
    def draw(g):
        y = 80
        for t, me in lines:
            w = g.textlength(t, font=f(17)) + 28
            x = 344 - w if me else 16
            g.rounded_rectangle((x, y, x + w, y + 40), 18, fill='#111' if me else 'white')
            g.text((x + 14, y + 10), t, font=f(17), fill='white' if me else '#111')
            y += 54
    screen(ago, '\n'.join(t for t, _ in lines) + '\n오후 3:20\n오후 3:25', draw, bg='#E9E9E9')


def page(ago, title, rows, bg='white', box=None):
    def draw(g):
        y = 310
        if box:
            g.rounded_rectangle((24, 80, 336, 340), 16, fill=box)
            y = 366
        g.text((24, y), title, font=f(26, 'SemiBold'), fill='#111')
        for k, r in enumerate(rows):
            g.text((24, y + 50 + k * 34), r, font=f(17), fill='#555')
    screen(ago, '\n'.join([title, *rows]), draw, bg)


chat(3 * DAY, [('토요일에 시간 돼?', 0), ('응 두 시쯤', 1), ('그럼 역 앞에서 봐', 0), ('좋아!', 1)])
chat(24 * DAY, [('자료 다 봤어', 1), ('고마워 내일 얘기하자', 0), ('몇 시가 편해?', 1), ('열 시', 0)])
page(8 * DAY, '인증번호 482913', ['[예시] 본인 확인을 위해', '입력해 주세요'])
page(30 * DAY, '인증번호 075261', ['[예시] 3분 안에', '입력해 주세요'])
page(38 * DAY, '배송 완료', ['[예시] 주문하신 상품이', '문 앞에 도착했어요'], box='#EDEDED')
page(10 * DAY, '골목 식당', ['영업 중 · 21:00에 종료', '방문자 리뷰 128', '예약하기'], box='#D8D8D8')
page(11 * DAY, '린넨 셔츠', ['39,000원', '무료 배송', '장바구니 담기'], box='#E4E0D8')
page(14 * DAY, '스탠드 조명', ['52,000원', '10% 할인 쿠폰', '구매하기'], box='#DCDCDC')

bill = Image.new('RGB', (540, 720), '#8d8a84')
g = ImageDraw.Draw(bill)
g.rectangle((90, 50, 450, 670), fill='#f7f5f0')
rows = ['영수증 (예시)', '아메리카노      4,500', '카페라떼        5,000', '합계            9,500원', '승인번호     00000000']
for k, r in enumerate(rows):
    g.text((120, 100 + k * 62), r, font=f(26), fill='#222')
add(bill, 5 * DAY + 20, w=3024, mb=2.1, text='\n'.join(rows), labels={'Paper': .8})


# ---- 갤러리가 꽉 차 보이도록 서로 다른 예시를 더 만든다. ----

R = random.Random(20)
SMALL = dict(side=300, q=72)


def when():
    return R.randint(14, 330) * DAY + R.randint(0, 1200)


def vary(img):
    """좌우 뒤집기와 밝기·색 차이로 서로 다른 날 찍은 느낌을 낸다."""
    if R.random() < .5:
        img = ImageOps.mirror(img)
    img = ImageEnhance.Brightness(img).enhance(R.uniform(.72, 1.18))
    img = ImageEnhance.Color(img).enhance(R.choice([.0, .7, 1, 1.15, 1.35]))
    return img


SEOUL = (37.55, 126.99)
# 여행: (며칠 전에 시작, 며칠 동안, 위치)
BEIJING, JEJU, NAGOYA = (62, 4, (39.99, 116.27)), (205, 3, (33.46, 126.7)), (124, 5, (35.17, 136.90))


def spot(trip):
    """찍은 때와 곳. 여행이 아니면 집 근처."""
    start, days, at = trip or (0, 0, SEOUL)
    ago = start * DAY - R.randint(0, days * DAY - 600) if trip else when()
    return ago, [round(c + R.uniform(-.03, .03), 4) for c in at]


def some(img, n, lo, hi, trip=None, **info):
    for _ in range(n):
        ago, at = spot(trip)
        s = R.uniform(lo, hi)
        add(vary(crop(img, R.uniform(0, 1 - s), R.uniform(0, .55), s, R.choice([.75, 1, 1.33]))), ago, at=at,
            mb=R.uniform(1.6, 5.2), **SMALL, **info)


def scenery():
    """해 질 녘 하늘과 산 능선."""
    w, h = 300, R.choice([225, 400])
    top, low = [tuple(R.randint(a, b) for a, b in c) for c in R.choice([
        [((20, 60), (40, 90), (90, 160)), ((230, 255), (130, 190), (90, 140))],
        [((90, 140), (150, 200), (210, 250)), ((225, 250), (235, 250), (245, 255))],
        [((10, 30), (12, 34), (40, 80)), ((90, 150), (60, 110), (120, 170))]])]
    im = Image.new('RGB', (w, h))
    g = ImageDraw.Draw(im)
    for y in range(h):
        k = y / h
        g.line((0, y, w, y), fill=tuple(int(a + (b - a) * k) for a, b in zip(top, low)))
    x, y, r = R.randint(40, 260), int(h * R.uniform(.2, .5)), R.randint(8, 22)
    g.ellipse((x - r, y - r, x + r, y + r), fill=(255, 246, 225))
    for layer in range(3):
        base, a, f, p = h * (.55 + .14 * layer), R.uniform(8, 30), R.uniform(.012, .04), R.uniform(0, 6)
        shade = tuple(int(c * (.5 - .14 * layer)) for c in low)
        g.polygon([(0, h)] + [(i, base + a * math.sin(i * f + p) + a / 3 * math.sin(i * f * 3.1 + p)) for i in
                              range(0, w + 1, 4)] + [(w, h)], fill=shade)
    return im


some(temple, 44, .35, .8, BEIJING, labels=SKY)
some(rocket, 18, .4, .9, labels={'Sky': .85, 'Tower': .8})
some(flower, 14, .4, .8, labels=FLOWER)
some(flower, 8, .4, .8, NAGOYA, labels=FLOWER)
some(cat, 34, .4, .8, labels=CAT)
some(coffee, 22, .4, .8, labels=CUP)
some(coffee, 12, .4, .8, NAGOYA, labels=CUP)
some(bike, 30, .35, .8, labels=BIKE)
some(src('brick.png'), 5, .4, .9, labels={'Pattern': .6})
some(src('gravel.png'), 5, .4, .9, labels={'Pattern': .6})
for i in range(34):
    ago, at = spot(NAGOYA if i % 3 == 0 else JEJU)
    add(scenery(), ago, at=at, mb=R.uniform(1.5, 4), labels={'Sky': .92}, **SMALL)


def bowl():
    """위에서 내려다본 비빔밥."""
    im = Image.new('RGB', (300, 300), R.choice(['#7A5A42', '#D9D2C7', '#3B3A38']))
    g = ImageDraw.Draw(im)
    x, y, r = 150 + R.randint(-20, 20), 150 + R.randint(-20, 20), R.randint(100, 128)
    g.ellipse((x - r, y - r, x + r, y + r), fill=R.choice(['#1E1E1E', '#F4F1EA', '#4A5A60']))
    r -= 12
    a = R.randint(0, 90)
    tops = R.sample(['#D9772B', '#5E8C3A', '#F0E3B8', '#7B4A2B', '#C9412E', '#E9D26A', '#8A6B4F'], 6)
    for k, c in enumerate(tops):
        g.pieslice((x - r, y - r, x + r, y + r), a + k * 60, a + k * 60 + 60, fill=c)
    for _ in range(160):
        q, d = R.uniform(0, 6.3), R.uniform(0, r - 6)
        px, py = x + d * math.cos(q), y + d * math.sin(q)
        c = im.getpixel((int(px), int(py)))
        g.line((px, py, px + R.randint(-9, 9), py + R.randint(-9, 9)), fill=tuple(int(v * R.uniform(.75, 1.2)) for v in c), width=3)
    g.ellipse((x - 30, y - 30, x + 30, y + 30), fill='#FBF7EE')
    g.ellipse((x - 15, y - 15, x + 15, y + 15), fill='#F3A712')
    return im


for i in range(20):
    ago, at = spot(NAGOYA if i % 4 == 0 else JEJU if i % 4 == 1 else None)
    add(vary(bowl()), ago, at=at, mb=R.uniform(1.6, 4), labels={'Food': .95, 'Bento': .8, 'Tableware': .8}, **SMALL)
for i, mb in enumerate([612, 344, 128, 73]):
    add(vary(crop([temple, cat, rocket, bike][i], .1, .05, .6, .75)), when(), mb=mb, video=True, seconds=int(mb / 2), **SMALL)
for img in [temple, rocket, flower]:
    add(vary(crop(img, .05, .05, .85, 1.33)), when(), w=8064, mb=R.uniform(18, 46), labels=SKY, **SMALL)

TALK = ['내일 몇 시?', '도착하면 연락해', '사진 보내줘', '응 알겠어', '오늘 저녁 뭐 먹지', '거기 좋더라', '회의 끝났어', '주말에 보자', '고마워!', '잠깐만', '지금 가는 중', '생일 축하해', '표 예매했어', '비 온대']
WORDS = [('캔버스 가방', '원'), ('머그컵 세트', '원'), ('러닝화', '원'), ('무선 이어폰', '원'), ('책상 의자', '원'), ('겨울 코트', '원')]
SPOTS = ['언덕 카페', '바다 식당', '골목 국수', '정원 카페', '시장 분식', '숲속 식당']


def capture(text, draw, bg):
    im = Image.new('RGB', (240, 520), bg)
    draw(ImageDraw.Draw(im))
    add(im, when(), w=1080, mb=R.uniform(.3, 1.2), shot=True, text=text, **SMALL)


def small_chat():
    lines, dark = R.sample(TALK, R.randint(4, 7)), R.random() < .3

    def draw(g):
        y = R.randint(30, 120)
        for t in lines:
            me = R.random() < .5
            w = g.textlength(t, font=f(13)) + 20
            x = 232 - w if me else 8
            fill = ('#fff' if dark else '#111') if me else ('#2c2c2e' if dark else '#fff')
            ink = ('#111' if dark else '#fff') if me else ('#fff' if dark else '#111')
            g.rounded_rectangle((x, y, x + w, y + 30), 14, fill=fill)
            g.text((x + 10, y + 7), t, font=f(13), fill=ink)
            y += 40
    capture('\n'.join(lines) + '\n오후 3:20\n오후 4:05', draw, '#000' if dark else R.choice(['#E9E9E9', '#DDE4EA', '#EFEAE2']))


def small_page(title, rows):
    def draw(g):
        tone = tuple(R.randint(120, 235) for _ in range(3))
        g.rectangle((0, 60, 240, 270), fill=tone)
        a, b = R.randint(20, 90), R.randint(80, 160)
        g.ellipse((a, b, a + 110, b + 90), fill=tuple(int(c * .7) for c in tone))
        g.text((16, 286), title, font=f(19, 'SemiBold'), fill='#111')
        for k, t in enumerate(rows):
            g.text((16, 318 + k * 24), t, font=f(13), fill='#555')
    capture('\n'.join([title, *rows]), draw, 'white')


for _ in range(46):
    small_chat()
for _ in range(26):
    small_page(R.choice(WORDS)[0], [f'{R.randint(19, 189)},000원', R.choice(['무료 배송', '10% 할인', '오늘 출발']), '장바구니 담기'])
for _ in range(22):
    small_page(R.choice(SPOTS), ['영업 중', f'방문자 리뷰 {R.randint(20, 900)}', '예약하기'])
for _ in range(13):
    rows = [f'{s}   {60 + k * 2}   {44 + k * 2}   {50 + k * 2}' for k, s in enumerate('S M L XL'.split())]
    small_page('사이즈표', ['     총장  어깨너비  가슴단면', *rows])
for _ in range(12):
    total = R.randint(8, 90) * 500

    def slip(g):
        g.text((78, 60), '전자 영수증', font=f(17, 'SemiBold'), fill='#111')
        for k, (a, b) in enumerate([('커피', total // 2), ('빵', total - total // 2), ('합계', total)]):
            g.text((24, 120 + k * 34), a, font=f(14), fill='#333')
            g.text((150, 120 + k * 34), f'{b:,}원', font=f(14), fill='#333')
        g.line((24, 180, 216, 180), fill='#bbb')
        g.text((24, 250), '승인번호 00000000 (예시)', font=f(12), fill='#777')
    capture(f'전자 영수증\n합계 {total}원\n승인번호', slip, 'white')
for _ in range(9):
    code = f'인증번호 {R.randint(100000, 999999)}'
    capture(f'{code}\n[예시] 입력해 주세요', lambda g: (g.text((20, 210), code, font=f(18, 'SemiBold'), fill='#111'),
                                              g.text((20, 242), '[예시] 입력해 주세요', font=f(13), fill='#555')), 'white')
for img in [temple, coffee, cat, bike, flower, rocket]:
    small = img.copy()
    small.thumbnail((300, 300))
    add(vary(small).filter(ImageFilter.GaussianBlur(9)), when(), mb=R.uniform(1.2, 2.4), **SMALL)

with open(f'{out}/photos.json', 'w') as file:
    file.write('[\n' + ',\n'.join(json.dumps(p, ensure_ascii=False) for p in photos) + '\n]')
print(len(photos), '장', os.path.getsize(f'{out}/photos.json') // 1024, 'KB')
