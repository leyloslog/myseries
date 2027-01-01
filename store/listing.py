"""스토어 소개 글(4개 언어). 실행하면 글자 수를 검사하고 listing.json을 만든다: python3 store/listing.py <출력 파일>"""
import json, sys

# 이름: 이미 다른 앱이 쓰는 이름이면 애플이 거절하므로 설명을 붙여 두었다. 휴대폰 화면에 보이는 이름은 그대로다.
L = {}
L['ko'] = dict(
    name='나의 책장 - 독서 기록과 영화 기록', subtitle='책등으로 꽂는 독서 노트와 별점',
    promo='읽은 책을 쪽수만큼 두꺼운 책등으로 꽂아 보세요. 한 줄만 적으면 제목, 날짜, 별점을 나눠 기록해요. 영화도 함께 정리할 수 있어요.',
    keywords='독서기록,독서노트,독후감,서재,책장,영화일기,완독,필사,바코드',
    short='읽은 책을 책등으로 꽂고, 본 영화와 구절, 별점을 한곳에 기록해요.',
    intro='읽은 책을 책장에 꽂듯 기록하는 앱이에요. 쪽수에 맞춰 책등이 두꺼워져서, 쌓인 책이 한눈에 보여요.',
    parts=[('책장처럼 보여요', ['책등으로 세우거나, 쌓거나, 표지로 볼 수 있어요.', '읽는 중, 읽고 싶은 책, 완독, 멈춘 책으로 나눠요.', '집에 있는 책장 이름을 만들어 어디에 꽂았는지도 적을 수 있어요.', '표지가 없으면 직접 찍거나 사진을 골라 넣어요.']),
           ('쉽게 넣어요', ['“데미안 어제 다 읽음 4.5 오래 남을 책”처럼 한 줄로 적으면 나눠서 기록해요.', '제목으로 찾거나 책 뒤쪽 바코드를 찍어 넣을 수 있어요.', '다른 앱에서 내보낸 표 파일도 가져올 수 있어요.']),
           ('읽은 만큼 남겨요', ['표지에 포스트잇을 붙이고, 메모와 구절을 적어요.', '책을 찍은 사진에 형광펜을 칠하고, 사진 속 글자를 읽어 적을 수 있어요.', '여러 번 읽은 책은 회차별로 기록해요.', '타이머로 읽은 시간을 재요.']),
           ('영화도 함께', ['본 영화와 보고 싶은 영화를 나의 영화관에 모아요.', '좋아하는 작품끼리 컬렉션으로 묶고, 얼마나 봤는지 확인해요.']),
           ('돌아봐요', ['권수, 쪽수, 별점을 월별, 연도별로 보여 줘요.', '정산, 표지 모음, 구절을 이미지로 저장해요.', '@widget']),
           ('기록 보관과 백업', ['책과 영화 기록, 메모, 사진은 기기 안에 저장해요. 백업 파일로 직접 보관할 수 있어요.', '검색할 때는 검색어를 서버로 보내요. 자세한 내용은 개인정보 처리방침에 있어요.'])],
    widget=['홈 화면 위젯으로 내 책장, 내 영화, 적어 둔 문장, 통계를 볼 수 있어요. (iOS 17 이상)', None],
    outro='앱을 지우면 기록도 지워져요. 기기를 바꾸거나 앱을 지우기 전에는 설정에서 백업해 주세요.', new='첫 버전이에요.')
L['en'] = dict(
    name='My Bookshelf: Books & Films', subtitle='Reading log, spine by spine',
    promo='Line up the books you’ve read as spines, thicker with every page. Type one line and the title, date, and rating are sorted for you. Films too.',
    keywords='reading,tracker,journal,library,diary,quotes,notes,shelf,movie,watchlist,review,timer',
    short='Log books as spines on a shelf, with films, saved lines, and ratings.',
    intro='Log your reading the way you would fill a shelf. Spines get thicker with the page count, so you can see your reading add up.',
    parts=[('Looks like a shelf', ['View your books as standing spines, a stack, or covers.', 'Sort them into reading, to read, finished, and paused.', 'Name the shelves in your home and note where each book lives.', 'No cover? Take a picture or choose a photo.']),
           ('Easy to add', ['Type one line, such as “Walden finished 2026.3.2 4.5 quiet and clear,” and it is sorted for you.', 'Search by title, or scan the barcode on the back.', 'Import a spreadsheet file exported from another app.']),
           ('Keep what you read', ['Stick notes on the cover, and write down thoughts and lines.', 'Highlight a photo of a page, and read the text from it.', 'Keep separate records for each time you reread a book.', 'Time your reading with the timer.']),
           ('Films too', ['Keep films you have watched and want to watch in My Cinema.', 'Group titles into collections and see how far you have come.']),
           ('Look back', ['See books, pages, and ratings by month and year.', 'Save your report, covers, or a favorite line as an image.', '@widget']),
           ('Storage and backup', ['Book and film records, notes, and photos are stored on your device. You can keep a backup file yourself.', 'When you search, your search text is sent to a server. See the privacy policy for details.'])],
    widget=['See your shelf, films, saved lines, and statistics in Home Screen widgets. (iOS 17 or later)', None],
    outro='Deleting the app deletes your records. Back up from Settings before you switch devices or remove the app.', new='This is the first version.')
L['ja'] = dict(
    name='わたしの本棚 - 読書記録と映画記録', subtitle='背表紙で並べる読書ノート',
    promo='読んだ本を、ページ数の分だけ厚い背表紙で並べましょう。1行書くだけで、タイトル、日付、評価に分けて記録します。映画も一緒に整理できます。',
    keywords='読書管理,読書日記,感想,蔵書管理,映画日記,名言,読了',
    short='読んだ本を背表紙で並べ、観た映画や心に残った文章、評価をまとめて記録できます。',
    intro='本棚に本を並べるように記録するアプリです。ページ数に合わせて背表紙が厚くなるので、積み重ねた読書がひと目でわかります。',
    parts=[('本棚のように見える', ['背表紙を立てる、積む、表紙を並べる、の3つの見方ができます。', '読書中、読みたい、読了、中断に分けられます。', '家にある本棚の名前を作り、どこに置いたかも残せます。', '表紙がなければ、撮影するか写真を選んで入れられます。']),
           ('かんたんに追加', ['「ウォールデン 4.5 静かで良かった 2026.3.2」のように1行書くと、分けて記録します。', 'タイトルで探すか、本の裏のバーコードを読み取って追加できます。', '他のアプリから書き出した表のファイルも取り込めます。']),
           ('読んだことを残す', ['表紙に付せんを貼り、メモや文章を書けます。', 'ページの写真に蛍光ペンを引いたり、写真の文字を読み取ったりできます。', '何度も読んだ本は、回ごとに記録できます。', 'タイマーで読書時間を計れます。']),
           ('映画も一緒に', ['観た映画と観たい映画を、わたしの映画館にまとめます。', '好きな作品をコレクションにまとめ、どこまで観たか確認できます。']),
           ('振り返る', ['冊数、ページ数、評価を月別、年別に表示します。', 'まとめ、表紙一覧、文章を画像で保存できます。', '@widget']),
           ('記録の保管とバックアップ', ['本と映画の記録、メモ、写真は端末の中に保存します。バックアップファイルをご自身で保管できます。', '検索するときは検索語をサーバーに送信します。詳しくはプライバシーポリシーをご覧ください。'])],
    widget=['ホーム画面のウィジェットで、本棚、映画、書き留めた文章、統計を見られます。（iOS 17以降）', None],
    outro='アプリを削除すると記録も削除されます。機種変更やアプリの削除の前に、設定からバックアップしてください。', new='最初のバージョンです。')
L['hans'] = dict(
    name='我的书架 - 阅读记录与观影记录', subtitle='以书脊排列的读书笔记',
    promo='把读过的书变成书脊排上书架，页数越多越厚。写一行，就能分成书名、日期和评分记录下来。电影也能一起整理。',
    keywords='读书记录,书单管理,书摘,藏书,读后感,电影日记,阅读打卡',
    short='把读过的书以书脊排上书架，电影、摘录和评分也一起记录。',
    intro='像把书放上书架一样记录阅读。书脊会随页数变厚，读过多少一目了然。',
    parts=[('像真正的书架', ['可以按竖立的书脊、堆叠或封面查看。', '分为在读、想读、读完和暂停。', '可以为家里的书架命名，记下每本书放在哪里。', '没有封面时，可以拍照或选择照片。']),
           ('轻松添加', ['写一行，例如“瓦尔登湖 4.5 安静而清澈 2026.3.2”，就会自动分开记录。', '可以按书名搜索，或扫描书背面的条形码。', '也可以导入从其他应用导出的表格文件。']),
           ('留下读过的痕迹', ['在封面上贴便利贴，写下笔记和摘录。', '在书页照片上划重点，还能识别照片中的文字。', '读过多次的书可以按次数分别记录。', '用计时器记录阅读时间。']),
           ('电影也一起', ['把看过和想看的电影放进我的影院。', '把喜欢的作品整理成收藏集，查看完成了多少。']),
           ('回顾', ['按月、按年查看本数、页数和评分。', '把统计、封面合集和摘录保存为图片。', '@widget']),
           ('保存与备份', ['图书和电影记录、笔记、照片都保存在设备中，也可以自行保存备份文件。', '搜索时，搜索词会发送到服务器。详情请参阅隐私政策。'])],
    widget=['通过主屏幕小组件查看书架、电影、摘录和统计。（iOS 17 或更高版本）', None],
    outro='删除应用时，记录也会一并删除。更换设备或删除应用之前，请在设置中备份。', new='这是第一个版本。')


def body(t, k):
    """k: 0 = 애플, 1 = 구글 (구글에는 아직 위젯이 없다)"""
    rows = lambda r: [x for x in ((t[s[1:]][k] if s[0] == '@' else s) for s in r) if x]
    return '\n\n'.join([t['intro'], *(f'[{h}]\n' + '\n'.join('• ' + s for s in rows(r)) for h, r in t['parts']), t['outro']])


out, bad = {}, 0
for lang, t in L.items():
    apple = dict(name=t['name'], subtitle=t['subtitle'], promo=t['promo'], keywords=t['keywords'], description=body(t, 0), new=t['new'])
    google = dict(name=t['name'], short=t['short'], description=body(t, 1), new=t['new'])
    out[lang] = dict(apple=apple, google=google)
    checks = [('애플 이름', len(t['name']), 30), ('부제', len(t['subtitle']), 30), ('홍보 문구', len(t['promo']), 170), ('검색어(바이트)', len(t['keywords'].encode()), 100),
              ('애플 설명', len(apple['description']), 4000), ('구글 이름', len(t['name']), 30), ('짧은 설명', len(t['short']), 80), ('구글 설명', len(google['description']), 4000), ('새 기능', len(t['new']), 500)]
    # 소개 글은 기능만 말한다. 무료, 광고 없음, 회원 가입 없음은 쓰지 않는다
    sales = [w for w in ('무료', '광고', '가입', 'free', 'No ads', 'no ads', 'account', '無料', '広告', '会員登録', '免费', '广告', '注册') if w in str(apple) + str(google)]
    if sales: print('기능이 아닌 홍보:', lang, sales)
    n = len(sales) + sum(a > m for _, a, m in checks) + ('Android' in str(apple)) + any(w in str(google) for w in ('iPhone', 'iOS', 'iCloud'))
    bad += n
    print(lang, *(f'{a} {b}/{m}{"  넘침!" if b > m else ""}' for a, b, m in checks), '문제 ' + str(n), sep=' | ')
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
sys.exit(bad > 0)
