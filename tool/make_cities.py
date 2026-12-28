"""여행 이름에 쓰는 도시표를 만든다: python3 tool/make_cities.py <geonamescache wheel>

원본은 GeoNames(CC BY 4.0). 한글 이름이 있는 도시만 쓰고, 없으면 아주 큰 도시만 원래 이름으로 넣는다.
결과: assets/cities.tsv (위도, 경도, 인구, 나라, 이름)
"""
import json, os, re, sys, zipfile

rows = json.load(zipfile.ZipFile(sys.argv[1]).open('geonamescache/data/cities5000.json')).values()

# 한글 이름이 여럿이거나 없는 곳. (나라, 원래 이름) → 이름
FIX = {
    ('KR', 'Seoul'): '서울', ('KR', 'Seogwipo'): '서귀포', ('KR', 'Tongyeong'): '통영', ('KR', 'Donghae City'): '동해',
    ('KR', 'Buan'): '부안', ('KR', 'Eisen'): '연천', ('KR', 'Munsan'): '파주', ('KR', 'Kimje'): '김제', ('KR', 'Muan'): '무안',
    ('KR', 'Jungpyong'): '증평', ('KR', 'Kwangyang'): '', ('KR', 'Masan'): '창원',
    ('AT', 'Vienna'): '빈', ('AU', 'Melbourne'): '멜버른', ('AU', 'Cairns'): '케언스', ('CN', 'Shanghai'): '상하이',
    ('CN', 'Beijing'): '베이징', ('CN', 'Nanjing'): '난징', ('CN', 'Hangzhou'): '항저우', ('CN', 'Guangzhou'): '광저우',
    ('CN', 'Tianjin'): '톈진', ('CN', 'Shenzhen'): '선전', ('CN', 'Dalian'): '다롄', ('CN', 'Yantai'): '옌타이',
    ('CN', 'Weihai'): '웨이하이', ('CN', 'Shenyang'): '선양', ('CN', 'Changchun'): '창춘', ('CN', 'Yanji'): '옌지',
    ('CN', 'Shaoxing'): '사오싱', ('CN', 'Lhasa'): '라싸', ('IT', 'Venice'): '베네치아', ('IT', 'Florence'): '피렌체',
    ('IT', 'Turin'): '토리노', ('JP', 'Tokyo'): '도쿄', ('KH', 'Siem Reap'): '씨엠립', ('MX', 'Cancún'): '칸쿤',
    ('MX', 'Mexico City'): '멕시코시티', ('GT', 'Guatemala City'): '과테말라시티', ('PA', 'Panama City'): '파나마시티',
    ('MY', 'Kota Kinabalu'): '코타키나발루', ('MN', 'Ulan Bator'): '울란바토르', ('RU', 'Saint Petersburg'): '상트페테르부르크',
    ('TH', 'Phuket'): '푸껫', ('TR', 'Istanbul'): '이스탄불', ('TW', 'Taipei'): '타이베이', ('US', 'Los Angeles'): '로스앤젤레스',
    ('US', 'San Diego'): '샌디에이고', ('US', 'San Francisco'): '샌프란시스코', ('US', 'San Jose'): '새너제이',
    ('US', 'Las Vegas'): '라스베이거스', ('US', 'Atlanta'): '애틀랜타', ('US', 'New York City'): '뉴욕',
    ('VN', 'Ho Chi Minh City'): '호찌민', ('VN', 'Nha Trang'): '나트랑', ('BR', 'São Paulo'): '상파울루',
    ('KW', 'Kuwait City'): '쿠웨이트시티',
}
# 인구가 적어 표에 없거나 묻히는 여행지. 세 번째 값은 끌어당기는 힘(인구 대신).
SPOTS = [
    (33.2650, 131.3550, 120000, 'JP', '유후인'), (35.2324, 139.1069, 120000, 'JP', '하코네'),
    (35.3192, 139.5467, 200000, 'JP', '가마쿠라'), (43.1907, 140.9947, 200000, 'JP', '오타루'),
    (43.3420, 142.3830, 80000, 'JP', '후라노'), (43.5880, 142.4670, 80000, 'JP', '비에이'),
    (36.2550, 136.9060, 60000, 'JP', '시라카와고'), (35.4960, 138.7680, 120000, 'JP', '가와구치코'),
    (24.3400, 124.1560, 80000, 'JP', '이시가키'), (24.8050, 125.2810, 80000, 'JP', '미야코지마'),
    (11.9674, 121.9248, 80000, 'PH', '보라카이'), (9.6500, 123.8500, 120000, 'PH', '보홀'),
    (15.8801, 108.3380, 250000, 'VN', '호이안'), (10.2270, 103.9670, 150000, 'VN', '푸꾸옥'),
    (22.3364, 103.8438, 80000, 'VN', '사파'), (-8.5069, 115.2625, 400000, 'ID', '발리'),
    (-8.7230, 115.1720, 900000, 'ID', '발리'), (13.4850, 144.7800, 150000, 'GU', '괌'),
    (15.2000, 145.7500, 80000, 'MP', '사이판'), (4.1755, 73.5093, 200000, 'MV', '몰디브'),
    (46.6863, 7.8632, 80000, 'CH', '인터라켄'), (36.3932, 25.4615, 60000, 'GR', '산토리니'),
    (37.4846, 130.9057, 20000, 'KR', '울릉도'), (36.9846, 128.3655, 40000, 'KR', '단양'),
    (38.0754, 128.6190, 40000, 'KR', '양양'), (36.7456, 126.2980, 60000, 'KR', '태안'),
    (34.7270, 127.7450, 60000, 'KR', '여수'), (34.8370, 127.8920, 40000, 'KR', '남해'),
    (34.3110, 126.7550, 40000, 'KR', '완도'), (34.4870, 126.2630, 30000, 'KR', '진도'),
]


def plain(name):
    """'나고야 시', '부산광역시' → '나고야', '부산'"""
    return re.sub(r'(?<=..)( ?(특별자치시|특별시|광역시|직할시)| 시|시|군|읍| 주)$', '', name).strip()


def name_of(c):
    key = (c['countrycode'], c['name'])
    if key in FIX:
        return FIX[key]
    found = [a for a in c['alternatenames'] if re.fullmatch('[가-힣 ]+', a)]
    if not found:
        return c['name'] if c['population'] >= 300000 and c['countrycode'] != 'KR' else ''
    # 한국 밖의 '…시'는 '시티', '타이시'처럼 이름의 일부일 수 있어 띄어 쓴 '시'만 뗀다.
    strip = plain if c['countrycode'] == 'KR' else lambda n: re.sub(r' (시|주)$', '', n)
    names = [strip(a) for a in found]
    best = max(names, key=lambda n: (names.count(n), -len(n)))
    if c['countrycode'] == 'KR' and re.search('[동리]$', best) and best not in ('안동', '영동', '하동'):
        return ''
    return best


out = [(c['latitude'], c['longitude'], max(c['population'], 5000), c['countrycode'], n)
       for c in rows if (n := name_of(c))] + SPOTS
path = os.path.join(os.path.dirname(__file__), '../assets/cities.tsv')
with open(path, 'w') as f:
    f.write('\n'.join(f'{a:.3f}\t{b:.3f}\t{p}\t{cc}\t{n}' for a, b, p, cc, n in sorted(out, key=lambda r: -r[2])) + '\n')
print(len(out), '곳', os.path.getsize(path) // 1024, 'KB')
