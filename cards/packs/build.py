"""packs/*.txt 를 ../packs.js 로 묶는다. 필요한 것: pip install cmudict pypinyin
영어 발음은 CMU 발음 사전, 중국어 병음은 pypinyin 에서 가져오고, 품사에 따라 달라지는 것은 아래에 직접 적는다."""
import json, os, re, cmudict
from pypinyin import pinyin, Style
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
DOUBLE = {'submit', 'ship', 'transfer', 'permit'}
def verb(w):
    s = w + 'es' if re.search('(s|sh|ch|x|z)$', w) else w[:-1] + 'ies' if re.search('[^aeiou]y$', w) else w + 's'
    st = w + w[-1] if w in DOUBLE else w
    ed = w + 'd' if w.endswith('e') else w[:-1] + 'ied' if re.search('[^aeiou]y$', w) else st + 'ed'
    ing = w[:-1] + 'ing' if re.search('[^eio]e$', w) else st + 'ing'
    return f'3인칭 단수: {s} | 과거형: {ed} | 과거분사: {ed} | 진행형: {ing}'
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
def rows(file): return [l.split('|') for l in open(file + '.txt', encoding='utf-8').read().splitlines()]
def en(file, forms=False):
    for f, o, b, e, x, k, t in rows(file):
        v = ''
        if forms: v = verb(f) + (' | 명사: {}({})'.format(*NOUN[f]) if f in NOUN else '')
        yield dict(f=f, b=b, o=POS[o], p=say(f), e=e, x=x, k=k, v=v, t=t)
def jp(file):
    for f, r, o, b, e, x, t in rows(file): yield dict(f=f, b=b, o=POS[o], p=r, e=e, x=x, v=ja(f, r, o), t=t)
def zh(file):
    for f, o, b, e, x, t in rows(file): yield dict(f=f, b=b, o=POS[o], p=PICK.get(f) or ''.join(s[0] for s in pinyin(f, style=Style.TONE)), e=e, x=x, t=t)
def ko(file):
    for f, b, h, t in rows(file): yield dict(f=f, b=b, h=h, t=t)
PACKS = [
    ('toeic', '토익 빈출 동사', 'en-US', 'exam', '지문과 문제에 자주 나오는 동사, 활용형과 명사까지', en('toeic', True)),
    ('en-travel', '여행 영어', 'en-US', 'travel', '공항, 숙소, 식당, 길 찾기, 긴급 상황', en('en-travel')),
    ('en-daily', '일상 영어', 'en-US', 'talk', '매일 하는 일과 기분, 대화에 자주 나오는 말', en('en-daily')),
    ('ja-travel', '여행 일본어', 'ja-JP', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', jp('ja-travel')),
    ('ja-daily', '일상 일본어', 'ja-JP', 'talk', '기초 동사와 형용사, 자주 쓰는 말', jp('ja-daily')),
    ('zh-travel', '여행 중국어', 'zh-CN', 'travel', '공항, 교통, 식당, 쇼핑, 긴급 상황', zh('zh-travel')),
    ('history', '한국사 핵심 주제', 'ko-KR', 'exam', '한국사능력검정시험에 되풀이해 나오는 주제, 시대순', ko('history')),
]
out = [dict(id=i, name=n, lang=l, use=u, note=m, cards=[{k: v for k, v in c.items() if v} for c in cs]) for i, n, l, u, m, cs in PACKS]
with open('../packs.js', 'w', encoding='utf-8') as w:
    w.write('/* packs/build.py 가 만든 파일. 고치려면 packs/*.txt 를 고치고 다시 만든다. */\nwindow.PACKS = [\n' + ',\n'.join('{' + ', '.join(f'"{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in p.items() if k != 'cards') + ', "cards": [\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in p['cards']) + ']}' for p in out) + '];\n')
print([(p['name'], len(p['cards'])) for p in out])
