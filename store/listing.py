"""스토어 소개 글(5개 언어). 실행하면 글자 수를 검사하고 listing.json을 만든다: python3 store/listing.py <출력 파일>"""
import json, sys

# 이름: 이미 다른 앱이 쓰는 이름이면 애플이 거절하므로 설명을 붙여 두었다. 휴대폰 화면에 보이는 이름은 그대로다.
L = {}
L['ko'] = dict(
    name='나의 사진 - 사진 정리와 앨범 분류', subtitle='여행별, 종류별로 나누는 갤러리 정리',
    promo='사진을 여행별, 종류별로 나누고 비슷한 사진과 흔들린 사진을 찾아 드려요. 지우기 전에는 꼭 한 번 더 확인해요.',
    keywords='갤러리,스크린샷,비슷한사진,중복사진,용량정리,저장공간,캡처정리,영수증',
    short='사진을 여행별, 종류별로 나누고 비슷한 사진과 흔들린 사진을 골라 지워요.',
    intro='쌓인 사진을 휴대폰이 알아서 나눠요. 필요 없는 사진은 골라서 실제 갤러리에서 지울 수 있어요.',
    parts=[('알아서 나눠요', ['음식·카페, 풍경, 동물, 인물, 셀카, 스크린샷, 문서·영수증, 동영상으로 나눠요.', '스크린샷은 대화, 쇼핑, 장소, 인증번호처럼 한 번 더 나눠요.', '여행 사진은 찍은 날짜와 장소를 보고 한 앨범으로 묶어요.', '여행 이름을 바꾸거나 합치고 나눌 수 있어요.']),
           ('지울 사진을 찾아요', ['비슷한 사진 중에서 남길 한 장을 골라 드려요.', '흔들리거나 까맣게 나온 사진, 지난 인증번호 캡처를 모아 보여 줘요.', '용량이 큰 사진과 동영상을 큰 순서로 보여 줘요.', '한 장씩 볼 때는 위로 밀면 삭제, 옆으로 넘기면 남기기예요.']),
           ('확인하고 지워요', ['고른 사진은 목록에서 한 번 더 확인하고, 휴대폰이 띄우는 창에서 허용해야 지워져요.', '@trash']),
           ('찾고 모아 둬요', ['캡처와 문서에서 읽은 글자로 사진을 찾을 수 있어요.', '@albums']),
           ('사진은 휴대폰 안에만', ['사진 분석은 휴대폰 안에서 해요. 사진과 찍은 곳, 읽은 글자를 밖으로 보내지 않아요.', '회원 가입과 광고가 없어요.', '분석에 쓰는 구글 ML Kit이 기기 정보와 사용 기록을 구글에 보낼 수 있어요. 자세한 내용은 개인정보 처리방침에 있어요.'])],
    trash=['지운 사진은 사진 앱의 ‘최근 삭제된 항목’에서 30일 동안 되살릴 수 있어요.', '지운 사진은 휴지통에 30일 동안 있고, 앱에서 바로 되돌릴 수 있어요.'],
    albums=['나눈 앨범을 사진 앱에도 만들 수 있어요. 사진은 원래 자리에 그대로 있어요.', '나눈 앨범을 갤러리에도 만들 수 있어요. 이때 사진 파일이 그 앨범으로 옮겨져요.'],
    outro='자동 분류는 틀릴 수 있어요. 잘못 나뉜 사진은 다른 앨범으로 옮길 수 있고, 앱이 확인 없이 사진을 지우는 일은 없어요.', new='첫 버전이에요.')
L['en'] = dict(
    name='My Photos: Album Organizer', subtitle='Sort by trip, clear clutter',
    promo='Sort your photos by trip and type, and find similar or blurry shots. You always get one more look before anything is deleted.',
    keywords='gallery,cleaner,duplicate,similar,screenshot,storage,cleanup,swipe,delete,blurry,receipt,sorter',
    short='Sort photos by trip and type, then clear out similar and blurry shots.',
    intro='Let your phone sort the photos that have piled up, then choose the ones you don’t need and delete them from your actual gallery.',
    parts=[('Sorted for you', ['Food & cafés, scenery, animals, people, selfies, screenshots, documents & receipts, and videos.', 'Screenshots are sorted further into chats, shopping, places, verification codes, and more.', 'Trip photos are grouped into one album by date and place.', 'Rename, merge, or split trips.']),
           ('Find what to delete', ['Get a suggestion for which of your similar photos to keep.', 'See blurry shots, dark shots, and old verification code screenshots together.', 'See large photos and videos, biggest first.', 'Go one by one: swipe up to delete, sideways to keep.']),
           ('Check, then delete', ['Review your list once more. Photos are deleted only after you allow it in your phone’s own dialog.', '@trash']),
           ('Search and collect', ['Find photos by the text in your screenshots and documents.', '@albums']),
           ('Your photos stay on your phone', ['Photos are analyzed on your phone. Photos, their locations, and the text read from them are never sent anywhere.', 'No account and no ads.', 'Google ML Kit, used for the analysis, may send device information and usage data to Google. See the privacy policy for details.'])],
    trash=['Deleted photos can be recovered for 30 days from Recently Deleted in the Photos app.', 'Deleted photos stay in the trash for 30 days, and you can restore them right from the app.'],
    albums=['Create the sorted albums in the Photos app too. Your photos stay where they are.', 'Create the sorted albums in your gallery too. The photo files are moved into those albums.'],
    outro='Automatic sorting can make mistakes. You can move a photo to another album, and the app never deletes photos without your confirmation.', new='This is the first version.')
L['ja'] = dict(
    name='マイフォト - 写真整理とアルバム分類', subtitle='旅行別・種類別に分けて、すっきり',
    promo='写真を旅行別・種類別に分け、似た写真やブレた写真を見つけます。削除の前には必ずもう一度確認できます。',
    keywords='ギャラリー,重複写真,類似写真,スクショ,容量整理,ストレージ',
    short='写真を旅行別・種類別に分け、似た写真やブレた写真を選んで削除できます。',
    intro='たまった写真を端末が自動で分類します。いらない写真は選んで、実際のギャラリーから削除できます。',
    parts=[('自動で分類', ['料理・カフェ、風景、動物、人物、自撮り、スクリーンショット、書類・レシート、動画に分けます。', 'スクリーンショットは、会話、買い物、お店、認証コードなどにさらに分けます。', '旅行の写真は、撮影した日と場所をもとに1つのアルバムにまとめます。', '旅行の名前の変更、統合、分割もできます。']),
           ('削除する写真を見つける', ['似た写真の中から、残す1枚を提案します。', 'ブレた写真、暗すぎる写真、古い認証コードのスクリーンショットをまとめて表示します。', '容量の大きい写真と動画を、大きい順に表示します。', '1枚ずつ見るときは、上にスワイプで削除、横にスワイプで残します。']),
           ('確認してから削除', ['選んだ写真は一覧でもう一度確認できます。端末が表示する画面で許可したときだけ削除されます。', '@trash']),
           ('探す、まとめる', ['スクリーンショットや書類から読み取った文字で写真を探せます。', '@albums']),
           ('写真は端末の中だけ', ['写真の分析は端末の中で行います。写真、撮影場所、読み取った文字を外部に送ることはありません。', '会員登録も広告もありません。', '分析に使うGoogle ML Kitが、端末情報と使用状況をGoogleに送る場合があります。詳しくはプライバシーポリシーをご覧ください。'])],
    trash=['削除した写真は、写真アプリの「最近削除した項目」から30日間は復元できます。', '削除した写真は30日間ゴミ箱に残り、アプリからすぐに元に戻せます。'],
    albums=['分類したアルバムを写真アプリにも作成できます。写真は元の場所に残ります。', '分類したアルバムをギャラリーにも作成できます。このとき写真ファイルはそのアルバムへ移動します。'],
    outro='自動分類は間違えることがあります。間違って分類された写真は別のアルバムに移せます。確認なしに写真を削除することはありません。', new='最初のバージョンです。')
L['hans'] = dict(
    name='我的照片 - 照片整理与相簿分类', subtitle='按旅行和类型分类，轻松清理照片',
    promo='按旅行和类型整理照片，找出相似和模糊的照片。删除之前，一定会让你再确认一次。',
    keywords='图库清理,重复照片,相似照片,截图整理,存储空间,释放空间,照片删除',
    short='按旅行和类型整理照片，挑出相似和模糊的照片并删除。',
    intro='让手机自动整理堆积的照片，再挑出不需要的，从真正的相册中删除。',
    parts=[('自动分类', ['分为美食与咖啡、风景、动物、人物、自拍、截图、文档与票据、视频。', '截图会进一步分为聊天、购物、地点、验证码等。', '根据拍摄日期和地点，把旅行照片归入同一个相簿。', '可以重命名、合并或拆分旅行。']),
           ('找出可以删除的照片', ['从相似照片中推荐值得保留的一张。', '集中显示模糊、过暗的照片和过期的验证码截图。', '按从大到小显示占空间的照片和视频。', '逐张查看时，上滑删除，左右滑动保留。']),
           ('确认后再删除', ['选好的照片会在列表中再确认一次，只有在手机弹出的窗口中允许后才会删除。', '@trash']),
           ('查找与归集', ['可以用截图和文档中识别出的文字查找照片。', '@albums']),
           ('照片只留在手机里', ['照片分析在手机上完成。照片、拍摄地点和识别出的文字都不会发送到外部。', '无需注册，没有广告。', '用于分析的 Google ML Kit 可能会向 Google 发送设备信息和使用数据。详情请查看隐私政策。'])],
    trash=['删除的照片可在 30 天内从“照片”App 的“最近删除”中恢复。', '删除的照片会在回收站保留 30 天，也可以直接在 App 中恢复。'],
    albums=['也可以在“照片”App 中创建分好的相簿，照片仍保留在原处。', '也可以在相册中创建分好的相簿，照片文件会移到这些相簿中。'],
    outro='自动分类可能会出错。分错的照片可以移到其他相簿，App 绝不会未经确认就删除照片。', new='这是第一个版本。')
L['hant'] = dict(
    name='我的照片 - 照片整理與相簿分類', subtitle='依旅行和類型分類，輕鬆清理照片',
    promo='依旅行和類型整理照片，找出相似和模糊的照片。刪除之前，一定會讓你再確認一次。',
    keywords='圖庫清理,重複照片,相似照片,截圖整理,儲存空間,釋放空間,照片刪除',
    short='依旅行和類型整理照片，挑出相似和模糊的照片並刪除。',
    intro='讓手機自動整理堆積的照片，再挑出不需要的，從真正的相簿中刪除。',
    parts=[('自動分類', ['分為美食與咖啡、風景、動物、人物、自拍、截圖、文件與收據、影片。', '截圖會進一步分為聊天、購物、地點、驗證碼等。', '依照拍攝日期和地點，把旅行照片歸入同一本相簿。', '可以重新命名、合併或拆分旅行。']),
           ('找出可以刪除的照片', ['從相似照片中推薦值得保留的一張。', '集中顯示模糊、過暗的照片和過期的驗證碼截圖。', '由大到小顯示佔空間的照片和影片。', '逐張檢視時，上滑刪除，左右滑動保留。']),
           ('確認後再刪除', ['選好的照片會在清單中再確認一次，只有在手機顯示的視窗中允許後才會刪除。', '@trash']),
           ('尋找與歸集', ['可以用截圖和文件中辨識出的文字尋找照片。', '@albums']),
           ('照片只留在手機裡', ['照片分析在手機上完成。照片、拍攝地點和辨識出的文字都不會傳送到外部。', '無需註冊，沒有廣告。', '用於分析的 Google ML Kit 可能會向 Google 傳送裝置資訊和使用資料。詳情請參閱隱私權政策。'])],
    trash=['刪除的照片可在 30 天內從「照片」App 的「最近刪除」中復原。', '刪除的照片會在垃圾桶保留 30 天，也可以直接在 App 中復原。'],
    albums=['也可以在「照片」App 中建立分好的相簿，照片仍保留在原處。', '也可以在手機相簿中建立分好的相簿，照片檔案會移到這些相簿中。'],
    outro='自動分類可能會出錯。分錯的照片可以移到其他相簿，App 絕不會未經確認就刪除照片。', new='這是第一個版本。')


def body(t, k):
    """k: 0 = 애플, 1 = 구글"""
    line = lambda s: t[s[1:]][k] if s[0] == '@' else s
    return '\n\n'.join([t['intro'], *(f'[{h}]\n' + '\n'.join('• ' + line(s) for s in rows) for h, rows in t['parts']), t['outro']])


out, bad = {}, 0
for lang, t in L.items():
    apple = dict(name=t['name'], subtitle=t['subtitle'], promo=t['promo'], keywords=t['keywords'], description=body(t, 0), new=t['new'])
    google = dict(name=t['name'], short=t['short'], description=body(t, 1), new=t['new'])
    out[lang] = dict(apple=apple, google=google)
    checks = [('애플 이름', len(t['name']), 30), ('부제', len(t['subtitle']), 30), ('홍보 문구', len(t['promo']), 170), ('검색어(바이트)', len(t['keywords'].encode()), 100),
              ('애플 설명', len(apple['description']), 4000), ('구글 이름', len(t['name']), 30), ('짧은 설명', len(t['short']), 80), ('구글 설명', len(google['description']), 4000), ('새 기능', len(t['new']), 500)]
    bad += sum(n > m for _, n, m in checks) + sum(len(w) < 3 for w in t['keywords'].split(',')) + ('Android' in str(apple)) + ('iPhone' in str(google)) + ('iCloud' in str(google))
    print(lang, *(f'{a} {n}/{m}{"  넘침!" if n > m else ""}' for a, n, m in checks), [w for w in t['keywords'].split(',') if len(w) < 3] or '', sep=' | ')
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False, indent=1)
sys.exit(bad > 0)
