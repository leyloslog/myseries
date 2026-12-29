"""packs/*.txt 를 ../packs.js 로 묶는다. 필요한 것: pip install cmudict pypinyin jieba fugashi unidic-lite
영어 발음은 CMU 발음 사전, 중국어 병음은 pypinyin 에서 가져오고, 품사에 따라 달라지는 것은 아래에 직접 적는다."""
import json, os, re, sys, cmudict, fugashi, jieba
from pypinyin import pinyin, lazy_pinyin, Style
VERSION = 2   # 내용을 고치면 올린다. 이미 추가한 단어장에 '새 내용 받기'가 나온다 (app.js 의 PACKV 와 같게)
os.chdir(os.path.dirname(os.path.abspath(__file__)))
POS = {'명': '명사', '동': '동사', '형': '형용사', '부': '부사', '표현': '표현'}
D = cmudict.dict()
V = dict(AA='ɑ', AE='æ', AH='ʌ', AO='ɔ', AW='aʊ', AY='aɪ', EH='e', ER='ɜr', EY='eɪ', IH='ɪ', IY='i', OW='oʊ', OY='ɔɪ', UH='ʊ', UW='u')
K = dict(B='b', CH='tʃ', D='d', DH='ð', F='f', G='ɡ', HH='h', JH='dʒ', K='k', L='l', M='m', N='n', NG='ŋ', P='p', R='r', S='s', SH='ʃ', T='t', TH='θ', V='v', W='w', Y='j', Z='z', ZH='ʒ')
ON = {'pl', 'pr', 'bl', 'br', 'tr', 'dr', 'kl', 'kr', 'ɡl', 'ɡr', 'fl', 'fr', 'θr', 'ʃr', 'sp', 'st', 'sk', 'sl', 'sm', 'sn', 'sw', 'tw', 'kw', 'spr', 'str', 'skr', 'spl', 'skw', 'kj', 'mj', 'pj', 'bj', 'fj', 'hj', 'vj'}
# 품사나 뜻에 따라 소리가 달라지거나 사전의 첫 발음이 흔하지 않은 것: CMU 사전에서 고를 번호나 발음
PICK = json.load(open('sounds.json'))
def ipa(word):
    if word in PICK and isinstance(PICK[word], str): return PICK[word]
    ph = D[word][PICK.get(word, 0)]
    out, last = [], -1                      # [소리, 강세]
    for x in ph:
        if x[-1].isdigit():
            b, s = x[:-1], x[-1]; v = V[b]
            if b == 'AH' and s == '0': v = 'ə'
            if b == 'ER' and s == '0': v = 'ər'
            out.append([v, s, 1])
        else: out.append([K[x], '', 0])
    if sum(x[2] for x in out) == 1: return ''.join(x[0] for x in out)
    res = [x[0] for x in out]
    for i, x in enumerate(out):
        if x[2] and x[1] in '12':
            j = i
            while j > 0 and not out[j - 1][2] and (j == i or ''.join(o[0] for o in out[j - 1:i]) in ON) and out[j - 1][0] != 'ŋ': j -= 1
            res[j] = ('ˈ' if x[1] == '1' else 'ˌ') + res[j]
    out = ''.join(res)
    return out.replace('ˌ', '') if len([x for x in ph if x[-1].isdigit()]) == 2 else out
def say(f): return '/' + ' '.join(ipa(w) for w in re.findall(r"[a-z']+", f.lower())) + '/'
IRR = {'withdraw': ('withdrew', 'withdrawn')}
DOUBLE = {'prefer', 'submit', 'ship', 'transfer', 'permit'}
# 불규칙한 말: 과거형, 과거분사
IRREG = {l.split()[0]: l.split()[1:] for l in open('irregular.txt').read().splitlines()}
def verb(w):
    head, _, tail = w.partition(' '); t = ' ' + tail if tail else ''
    w = head
    s = 'does' if w == 'do' else w + 'es' if re.search('(s|sh|ch|x|z)$', w) else w[:-1] + 'ies' if re.search('[^aeiou]y$', w) else w + 's'
    st = w + w[-1] if w in DOUBLE or re.fullmatch('[^aeiou]*[aeiou][bdgmnpt]', w) else w
    if w == 'mean': st = w
    ed = w + 'd' if w.endswith('e') else w[:-1] + 'ied' if re.search('[^aeiou]y$', w) else st + 'ed'
    ing = w[:-1] + 'ing' if re.search('[^eio]e$', w) else st + 'ing'
    past, pp = IRREG.get(w, (ed, ed))
    return f'3인칭 단수: {s}{t} | 과거형: {past}{t} | 과거분사: {pp}{t} | 진행형: {ing}{t} | 미래형: will {w}{t}'
# 셀 수 없거나 늘 복수로 쓰는 말
MASS = set('immigration luggage cash customs change laundry luggage_storage traffic sightseeing admission insurance medicine cold weather trash groceries leftovers dishes customs currency police_station'.split()) - {'currency', 'police_station'}
def noun(w):
    if w.replace(' ', '_') in MASS: return ''
    p = w[:-1] + 'ies' if re.search('[^aeiou]y$', w) else w + 'es' if re.search('(s|sh|ch|x|z)$', w) else w + 's'
    return f'복수형: {p}'
# 형용사: 비교급, 최상급. 여기 없는 것은 more, most 를 쓰거나 비교하지 않는 말
ER = {'spicy': 'spicier spiciest', 'busy': 'busier busiest', 'late': 'later latest', 'chilly': 'chillier chilliest', 'hungry': 'hungrier hungriest', 'full': 'fuller fullest'}
MORE = set('tired upset nervous bored surprised disappointed proud jealous annoying embarrassed comfortable excited humid'.split())
def adj(w):
    if w in ER: a, z = ER[w].split(); return f'비교급: {a} | 최상급: {z}'
    return f'비교급: more {w} | 최상급: most {w}' if w in MORE else ''
FAM = {l.split('|')[0]: l.split('|')[1] for l in open('family.txt', encoding='utf-8').read().splitlines()}
NOUN = {l.split(' ')[0]: l.split(' ', 2)[1:] for l in open('nouns.txt').read().splitlines()}
# 일본어 동사: 1단, 불규칙. 나머지는 5단
ICHI = set('遅れる 降りる 預ける 起きる 寝る 食べる 見る 借りる 忘れる 覚える 始める 開ける 閉める 疲れる'.split())
def ja(f, r, pos):
    if pos == '형' and f.endswith('い') and f not in ('嫌い',):
        return f'부정형: {f[:-1]}くない | 과거형: {f[:-1]}かった | 부사형: {f[:-1]}く'
    if pos != '동': return ''
    s, e = f[:-1], f[-1]
    if f == '来る': return 'ます형: 来ます | て형: 来て | ない형: 来ない | 과거형: 来た'
    if f in ICHI: m, t, n, p = s + 'ます', s + 'て', s + 'ない', s + 'た'
    else:
        i = 'うくぐすつぬぶむる'.index(e); t0 = ['って', 'いて', 'いで', 'して', 'って', 'んで', 'んで', 'んで', 'って'][i]
        if f == '行く': t0 = 'って'
        m, t, n, p = s + 'いきぎしちにびみり'[i] + 'ます', s + t0, s + 'わかがさたなばまら'[i] + 'ない', s + t0[:-1] + {'て': 'た', 'で': 'だ'}[t0[-1]]
    return f'ます형: {m} | て형: {t} | ない형: {n} | 과거형: {p}'
def rows(file, n):
    out = [l.split('|') for l in open(file + '.txt', encoding='utf-8').read().splitlines()]
    assert all(len(r) == n for r in out), [r for r in out if len(r) != n]
    return out
def more(file):
    """more/*.txt: 단어|예문2|뜻|예문3|뜻|쓰는 상황|비슷한 말(영어) 또는 함께 쓰는 말|도움말|그림문자"""
    return {r[0]: r[1:] for r in rows('more/' + file, 9)}
def three(e, x, m, read=None):
    es, xs = [e, m[0], m[2]], [x, m[1], m[3]]
    return dict(e='\n'.join(es), x='\n'.join(xs), **({'r': '\n'.join(map(read, es))} if read else {}))
def opposite(h):
    """'반대 …' 만 적은 도움말은 비슷한 말·반대말 칸으로 보낸다"""
    return dict(y=h) if re.match('반대[^,.]*$', h) and not h.endswith('다') else dict(h=h)
def en(file):
    M = more(file)
    for f, o, b, e, x, k, t in rows(file, 7):
        m = M[f]; v = verb(f) if o == '동' else noun(f) if o == '명' else adj(f) if o == '형' else ''
        v = ' | '.join(z for z in (v, '명사: {}({})'.format(*NOUN[f]) if file == 'toeic' and f in NOUN else '', FAM.get(f, '')) if z)
        yield dict(f=f, b=b, o=POS[o], p=say(f), **three(e, x, m), k=k, v=v, w=m[4], y=m[5], h=m[6], i=m[7], t=t.replace(' ', ''))
TAG = fugashi.Tagger()
KATA = str.maketrans({chr(c): chr(c - 96) for c in range(0x30a1, 0x30f7)})
FIX = json.load(open('readings.json', encoding='utf-8'))   # 사전이 잘못 읽은 예문
# 사전이 고른 읽기를 회화에서 쓰는 읽기로 고치고, 떨어진 말마디를 붙인다. [예문에 있는 말, 사전 읽기, 바른 읽기]
JA_FIX = [l.split('|') for l in open('ja-fix.txt', encoding='utf-8').read().splitlines()]
def ja_read(s):
    """일본어 문장을 가나로. 말마디마다 띄운다."""
    if s in FIX: return FIX[s]
    out = last = ''
    for w in TAG(s):
        t = w.surface; k = getattr(w.feature, 'kana', None) or t
        k = t if re.fullmatch('[ぁ-んァ-ヶー]+', t) else k.translate(KATA) if k and k != '*' else t
        new = w.feature.pos1 not in ('助詞', '助動詞', '接尾辞', '補助記号') and not (w.feature.pos2 == '非自立可能' and w.feature.pos1 == '動詞' and last == '接続助詞' and t[0] not in '行来') and out and not re.search('[「（]$', out) and not getattr(ja_read, 'pre', False)
        ja_read.pre = w.feature.pos1 == '接頭辞'; last = w.feature.pos2
        out += (' ' if new else '') + k
    ja_read.pre = False
    out = re.sub(r'(?<!\S)(いち|に|さん|よ|ろく|しち|なな|はち|きゅう|じゅう|さんじゅう|なん) (じ|ばん|まい|ふん|かい|えん)(?!つ)', r'\1\2', out)
    for src, x, y in JA_FIX:
        if src in s: out = re.sub(x, y, out)
    return out
def jp(file):
    M = more(file)
    for f, r, o, b, e, x, t in rows(file, 7):
        m = M[f]; yield dict(f=f, b=b, o=POS[o], p=r, **three(e, x, m, ja_read), v=ja(f, r, o), w=m[4], k=m[5], **opposite(m[6]), i=m[7], t=t.replace(' ', ''))
jieba.setLogLevel(60)
ZH_FIX = [l.split('|') for l in open('zh-fix.txt', encoding='utf-8').read().splitlines()]
def zh_read(s):
    """중국어 문장을 병음으로. 낱말마다 띄우고 첫 글자를 크게 쓴다."""
    if s in FIX: return FIX[s]
    out = ''
    for w in jieba.cut(s):
        if not re.search('[\u4e00-\u9fff]', w): out += (' ' if re.match('\\w', w) and out else '') + w; continue
        one = PICK.get(w) or ''.join(("'" if n and re.match('[aeoāáǎàēéěèōóǒò]', y) else '') + y for n, y in enumerate(lazy_pinyin(w, style=Style.TONE)))
        out += (' ' if out and not out.endswith(('“', ' ')) else '') + one
    out = re.sub(' ?([，。？！；：、])', lambda m: {'，': ', ', '。': '.', '？': '?', '！': '!', '；': '; ', '：': ': ', '、': ', '}[m[1]], out)
    out = re.sub(' +', ' ', out).strip()
    out = re.sub('(^|[.!?] )(\\w)', lambda m: m[1] + m[2].upper(), out)
    for x, y in ZH_FIX: out = out.replace(x, y)
    return out
def zh(file):
    M = more(file)
    for f, o, b, e, x, t in rows(file, 6):
        m = M[f]; yield dict(f=f, b=b, o=POS[o], p=PICK.get(f) or ''.join(s[0] for s in pinyin(f, style=Style.TONE)), **three(e, x, m, zh_read), w=m[4], k=m[5], **opposite(m[6]), i=m[7], t=t.replace(' ', ''))
PICS = json.load(open('pics.json', encoding='utf-8')) if os.path.exists('pics.json') else {}
def ko(file):
    """이름|때|시대|핵심 (줄마다 / 로 나누고 외울 말은 **)|헷갈리는 점|더 알아 둘 것"""
    for l in open(file + '.txt', encoding='utf-8').read().splitlines():
        f, j, t, b, h, k = (l.split('|') + [''])[:6]
        yield dict(f=f, j=j, b=b.replace(' / ', '\n'), h=h, k=k, t=t.replace(' ', ''), **({'img': 'p:' + PICS[f]['file'] + '|' + PICS[f]['credit']} if f in PICS else {}))
def kana(kata):
    """히라가나|가타카나|소리|로마자|낱말|뜻|낱말|뜻|도움말|도움말"""
    for i, l in enumerate(open('kana.txt', encoding='utf-8').read().splitlines()):
        r = l.split('|'); f, other, (e, x), h = r[kata], r[1 - kata], r[6:8] if kata else r[4:6], r[9 if kata else 8]
        yield dict(f=f, b=r[2], e=e, x=x, r=e, h=f"로마자 {r[3]}. {'히라가나' if kata else '가타카나'}로는 {other}." + (' ' + h if h else ''), t='기본글자' if i < 46 else '탁음' if i < 71 else '요음')
PACKS = [
    ('toeic', '토익 빈출 동사', 'en-US', 'exam', '지문과 문제에 자주 나오는 동사와 활용형', en('toeic')),
    ('en-travel', '여행 영어', 'en-US', 'travel', '공항, 숙소, 식당, 길 찾기, 긴급 상황', en('en-travel')),
    ('en-daily', '일상 영어', 'en-US', 'talk', '매일 하는 일과 기분, 대화에 자주 나오는 말', en('en-daily')),
    ('kana-hira', '히라가나', 'ja-JP', '', '일본어의 기본 글자 104개. 처음이면 여기부터', kana(0)),
    ('kana-kata', '가타카나', 'ja-JP', '', '외래어를 적는 글자 104개. 히라가나 다음에', kana(1)),
    ('ja-travel', '여행 일본어', 'ja-JP', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', jp('ja-travel')),
    ('ja-daily', '일상 일본어', 'ja-JP', 'talk', '기초 동사와 형용사, 자주 쓰는 말', jp('ja-daily')),
    ('zh-travel', '여행 중국어', 'zh-CN', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', zh('zh-travel')),
    ('history', '한국사 핵심 주제', 'ko-KR', 'exam', '한국사능력검정시험에 되풀이해 나오는 주제, 시대순', ko('history')),
]
out = [dict(id=i, name=n, lang=l, use=u, note=m, cards=[{k: v for k, v in c.items() if v} for c in cs]) for i, n, l, u, m, cs in PACKS]
with open('../packs.js', 'w', encoding='utf-8') as w:
    w.write('/* packs/build.py 가 만든 파일. 고치려면 packs/*.txt 를 고치고 다시 만든다. */\nwindow.PACKV = ' + str(VERSION) + ';\nwindow.PACKS = [\n' + ',\n'.join('{' + ', '.join(f'"{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in p.items() if k != 'cards') + ', "cards": [\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in p['cards']) + ']}' for p in out) + '];\n')
print([(p['name'], len(p['cards'])) for p in out])
