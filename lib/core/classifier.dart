import 'dart:math';

import 'models.dart';

/// ML Kit 기본 모델의 라벨 → 폴더. 모델에 있는 이름인지 테스트에서 확인한다.
const labelRules = <PhotoCategory, Set<String>>{
  PhotoCategory.food: {
    'Food',
    'Fast food',
    'Cuisine',
    'Meal',
    'Lunch',
    'Supper',
    'Eating',
    'Bento',
    'Cheeseburger',
    'Hot dog',
    'Pizza',
    'Sushi',
    'Cake',
    'Icing',
    'Cookie',
    'Bread',
    'Pho',
    'Couscous',
    'Pie',
    'Pasteles',
    'Gelato',
    'Fruit',
    'Vegetable',
    'Juice',
    'Coffee',
    'Cappuccino',
    'Wine',
    'Alcohol',
    'Cola',
    'Cup',
    'Cutlery',
    'Tableware',
  },
  PhotoCategory.pet: {
    'Animal',
    'Dog',
    'Cat',
    'Pet',
    'Bird',
    'Basset hound',
    'Cairn terrier',
    'Cavalier',
    'Dalmatian',
    'Shetland sheepdog',
    'Shikoku',
    'Himalayan',
    'Ragdoll',
    'Pixie-bob',
    'Sphynx',
    'Gerbil',
    'Bear',
    'Horse',
    'Duck',
    'Waterfowl',
    'Butterfly',
    'Turtle',
    'Penguin',
    'Bull',
    'Cattle',
    'Monkey',
    'Primate',
  },
  PhotoCategory.travel: {
    'Sky',
    'Mountain',
    'Beach',
    'Sand',
    'Lake',
    'River',
    'Waterfall',
    'Reef',
    'Sunset',
    'Moon',
    'Forest',
    'Jungle',
    'Desert',
    'Dune',
    'Canyon',
    'Cave',
    'Glacier',
    'Volcano',
    'Cliff',
    'Iceberg',
    'Field',
    'Park',
    'Garden',
    'Flower',
    'Plant',
    'Prairie',
    'Farm',
    'Castle',
    'Palace',
    'Temple',
    'Church',
    'Cathedral',
    'Mosque',
    'Museum',
    'Tower',
    'Lighthouse',
    'Skyscraper',
    'Skyline',
    'Building',
    'Bridge',
    'Road',
    'Boat',
    'Sailboat',
    'Ferris wheel',
    'Fireworks',
    'Rainbow',
    'Aurora',
    'Vacation',
    'Camping',
    'Aquarium',
    'Zoo',
    'Ruins',
    'Monument',
    'Pier',
    'Airplane',
    'Airliner',
    'Aircraft',
  },
  PhotoCategory.shopping: {
    'Shoe',
    'Sneakers',
    'Bag',
    'Handbag',
    'Dress',
    'Gown',
    'Jacket',
    'Blazer',
    'Outerwear',
    'Jeans',
    'Denim',
    'Leather',
    'Hat',
    'Beanie',
    'Cap',
    'Scarf',
    'Jewellery',
    'Ring',
    'Bracelet',
    'Bangle',
    'Necklace',
    'Sunglasses',
    'Glasses',
    'Couch',
    'Loveseat',
    'Chair',
    'Desk',
    'Shelf',
    'Lampshade',
    'Curtain',
    'Cushion',
    'Pillow',
    'Clock',
    'Toy',
    'Lego',
    'Plush',
    'Doll',
    'Stuffed toy',
    'Lipstick',
    'Mobile phone',
    'Computer',
    'Television',
    'Swimwear',
    'Porcelain',
    'Product',
  },
  PhotoCategory.document: {'Paper', 'Receipt', 'Passport', 'Newspaper', 'Whiteboard', 'Blackboard'},
};

/// 음식 라벨 가운데 카페로 볼 것.
const cafeLabels = {
  'Coffee',
  'Cappuccino',
  'Cup',
  'Cake',
  'Icing',
  'Cookie',
  'Gelato',
  'Juice',
  'Pie',
  'Pasteles',
};

/// 식사인지 카페인지 가려 주지 못하는 라벨.
const _vagueFood = {'Food', 'Cuisine', 'Eating', 'Tableware', 'Cutlery', 'Bread', 'Fruit'};

final _receipt = RegExp(
  r'영수증|합\s*계|부가세|승인번호|사업자\s*등록|계약서|계약\s*(번호|기간|금액)|임대차|견적서|세금계산서|receipt|invoice|contract|'
  r'領収[書証]|レシート|合計|小計|消費税|税込|請求書|契約書|見積書|納品書|'
  r'收据|收據|发票|發票|合计|总计|總計|实付|實付|合同|合約|subtotal|(total|amount)\s*due',
  caseSensitive: false,
);

/// 캡처에서만 문서로 볼 말. 상품 화면에도 나오는 '합계', '할인'은 넣지 않는다.
final _papers = RegExp(
  r'영수증|부가세|승인번호|사업자\s*등록|계약서|임대차|견적서|세금계산서|거래\s*(내역|명세)|이체\s*(완료|결과|확인)|송금\s*(완료|확인)|'
  r'청구서|고지서|명세서|증명서|신청서|확인서|통지서|안내문|공고문|보고서|제\s*\d+\s*조|receipt|invoice|contract|'
  r'領収[書証]|請求書|契約書|見積書|納品書|明細書|証明書|申請書|通知書|報告書|取引(明細|履歴)|振込\s*(完了|明細|内容)|第\s*\d+\s*条|'
  r'收据|收據|发票|發票|合同|合約|报价单|報價單|账单|帳單|证明书?|證明書?|申请[书表]|申請表|通知书|报告书?|報告書|转账(成功|记录)|轉帳(成功|紀錄)|'
  r'(bank|account)\s*statement|certificate',
  caseSensitive: false,
);
final _sizeTitle = RegExp(
  r'사이즈\s*(표|가이드|안내|정보|조견표|차트)|실측\s*(사이즈|표)|size\s*(chart|guide|table)|'
  r'サイズ\s*(表|ガイド|チャート|詳細)|尺[码碼寸]\s*(表|指南|信息|參考|参考)',
  caseSensitive: false,
);
final _sizeWord = RegExp(
  r'총\s*장|어깨\s*(너비|단면)|가슴\s*(단면|둘레)|소매\s*(길이|기장|통)|허리\s*(단면|둘레)|엉덩이\s*(단면|둘레)|허벅지\s*(단면|둘레)|밑위|밑단|발\s*길이|굽\s*높이|'
  r'着丈|身幅|肩幅|袖丈|裄丈|股上|股下|裾幅|わたり幅|ウエスト|ヒップ|'
  r'衣[长長]|肩[宽寬]|胸[围圍]|袖[长長]|腰[围圍]|臀[围圍]|[裤褲][长長]|'
  r'\b(shoulder|chest|bust|sleeve|waist|hips?|inseam)\s*(width|length|\(|:|\d)',
  caseSensitive: false,
);
final _code = RegExp(
  r'인증\s*(번호|코드)|verification code|one[- ]time (pass|code)|\bOTP\b|'
  r'認証\s*(番号|コード)|確認コード|ワンタイム\s*パスワード|[验驗][证證][码碼]|校[验驗][码碼]|[动動][态態]密[码碼]|'
  r'(security|login) code',
  caseSensitive: false,
);
final _delivery = RegExp(
  r'배송\s*(완료|출발|예정|중)|배달\s*(완료|출발)|택배|운송장|상품이 도착|out for delivery|'
  r'配達\s*(完了|中|予定|済)|お届け\s*(済|予定|完了)|発送\s*(済|完了|しました)|配送\s*(中|完了|状況)|お荷物|'
  r'快[递遞]|包裹|已[签簽]收|派送中|[运運][单單]|your (package|parcel)|tracking number',
  caseSensitive: false,
);
final _shopping = RegExp(
  r'장바구니|구매하기|바로\s*구매|무료\s*배송|할인|쿠폰|[0-9,]{4,}\s*원|품절|옵션\s*선택|add to cart|'
  r'(?<!ス)カート|買い物かご|今すぐ\s*(買う|購入)|送料無料|割引|クーポン|在庫\s*(あり|なし|切れ)|売り切れ|[¥￥]\s*[0-9,]{3,}|[0-9,]{3,}\s*円|'
  r'[购購]物[车車]|立即[购購][买買]|包[邮郵]|免[运運]|[优優]惠券|售[罄完]|buy now|free (shipping|delivery)|sold out|\d+% off',
  caseSensitive: false,
);
final _place = RegExp(
  r'맛집|카페|식당|영업\s*(중|시간|종료)|방문자\s*리뷰|길찾기|예약하기|메뉴판|라스트\s*오더|브레이크\s*타임|'
  r'レストラン|食べログ|営業\s*(中|時間|終了)|定休日|ラストオーダー|ルート案内|[营營][业業]\s*(中|[时時][间間])|餐[厅廳]|[导導]航|'
  r'open now|(opens|closes) (at|soon)|opening hours|directions|reserve a table',
  caseSensitive: false,
);
final _chatTime = RegExp(
  r'(오전|오후|午前|午後|上午|下午|早上|中午|晚上|凌晨|既読)\s*\d{1,2}:\d{2}|\d{1,2}:\d{2}\s*(AM|PM)',
  caseSensitive: false,
);

final _anyTime = RegExp(r'\d{1,2}:\d{2}');

/// 흔들림 판정 기준. test/metrics_test.dart 에서 실제 사진으로 확인한다.
const blurryBelow = 25.0;

/// 이만큼 지난 인증번호·배송 캡처만 "쓸모가 끝났다"고 본다.
const codeExpiry = Duration(days: 1);
const deliveryExpiry = Duration(days: 14);

/// 분석은 한 번만 하므로, 기한이 지났는지는 저장하지 않고 보여줄 때마다 따진다.
bool isJunkDue(PhotoItem p, JunkReason reason, DateTime now) {
  final age = now.difference(p.createdAt);
  return switch (reason) {
    JunkReason.code => age > codeExpiry,
    JunkReason.delivery => age > deliveryExpiry,
    _ => true,
  };
}

SubKind classifyShot(String text) {
  if (_code.hasMatch(text)) return SubKind.code;
  // 말풍선마다 '오후 3:20'이 붙는다. 대화에서 맛집이나 가격을 얘기해도 대화로 본다.
  final times = _chatTime.allMatches(text).length;
  final place = _place.hasMatch(text);
  if (times >= 3 && !place) return SubKind.chat;
  final measures = {for (final m in _sizeWord.allMatches(text)) m[0]!.replaceAll(' ', '')};
  if (_sizeTitle.hasMatch(text) || measures.length >= 2) return SubKind.sizes;
  if (_papers.hasMatch(text)) return SubKind.document;
  // 상품 화면의 "무료 배송" 같은 문구와 섞이지 않도록 쇼핑을 먼저 걸러낸다.
  final shopping = _shopping.hasMatch(text);
  if (_delivery.hasMatch(text) && !shopping) return SubKind.delivery;
  if (place) return SubKind.place;
  if (shopping) return SubKind.shopping;
  // 글자 인식이 '오후'를 놓치기도 해서, 하나만 온전하면 나머지는 시각만 본다.
  if (times > 0 && _anyTime.allMatches(text).length >= 2) return SubKind.chat;
  return SubKind.other;
}

/// 카페 라벨이 식사 라벨보다 뚜렷하면 카페.
SubKind classifyFood(Map<String, double> labels) {
  double best(Iterable<String> names) => names.map((n) => labels[n] ?? 0).reduce(max);
  final cafe = best(cafeLabels);
  final meal = best(labelRules[PhotoCategory.food]!.difference(cafeLabels).difference(_vagueFood));
  return cafe > meal ? SubKind.cafe : SubKind.meal;
}

/// 글자를 읽어야 분류를 정할 수 있는 사진인지. 글자 인식은 느려서 필요한 때만 한다.
bool needsText(PhotoItem p, Signals s) {
  if (p.isScreenshot) return true;
  final c = _categoryOf(p, s);
  return c == PhotoCategory.unsure || c == PhotoCategory.document;
}

PhotoCategory _categoryOf(PhotoItem p, Signals s) {
  if (p.isVideo) return PhotoCategory.video;
  if (p.isScreenshot) return PhotoCategory.screenshot;

  double score(PhotoCategory c) => s.labels.entries
      .where((e) => labelRules[c]!.contains(e.key))
      .fold(0.0, (best, e) => e.value > best ? e.value : best);

  if (_receipt.hasMatch(s.text) || score(PhotoCategory.document) >= 0.7) {
    return PhotoCategory.document;
  }
  // 얼굴이 어느 정도 크게 나오면 음식·풍경이 같이 있어도 사람 사진으로 본다.
  if (s.faceCount > 0) {
    final selfie = s.faceCount <= 3 && ((s.labels['Selfie'] ?? 0) >= 0.6 || s.largestFace >= 0.12);
    if (selfie) return PhotoCategory.selfie;
    if (s.largestFace >= 0.01) return PhotoCategory.people;
  }

  // 배경에 하늘·나무가 걸리는 일이 많아 풍경은 다른 후보가 없을 때 고른다.
  for (final c in [PhotoCategory.food, PhotoCategory.pet]) {
    if (score(c) >= 0.65) return c;
  }
  final travel = score(PhotoCategory.travel), shopping = score(PhotoCategory.shopping);
  if (travel >= 0.65 && travel >= shopping) return PhotoCategory.travel;
  if (shopping >= 0.7) return PhotoCategory.shopping;
  if (s.text.replaceAll(RegExp(r'\s'), '').length >= 80) return PhotoCategory.document;
  return PhotoCategory.unsure;
}

/// 얼굴·영수증·계약·즐겨찾기는 후보에서 항상 뺀다.
JunkReason? _junkOf(PhotoItem p, Signals s, PhotoCategory c, SubKind? kind) {
  if (p.isVideo || p.isFavorite || s.faceCount > 0) return null;
  final paper = c == PhotoCategory.document || kind == SubKind.document;
  if (paper || _receipt.hasMatch(s.text)) return null;

  if (kind == SubKind.code) return JunkReason.code;
  if (kind == SubKind.delivery) return JunkReason.delivery;

  final m = s.metrics;
  if (m == null || s.text.trim().length >= 10) return null;
  if (m.highlight < 40) return JunkReason.dark;
  if (m.contrast < 4) return JunkReason.blank;
  // 하늘·안개처럼 원래 윤곽이 없는 풍경은 흔들린 사진이 아니다.
  final smooth = (s.labels['Sky'] ?? 0) >= 0.5;
  if (!p.isScreenshot && !smooth && m.sharpness < blurryBelow) return JunkReason.blurry;
  return null;
}

Analysis classify(PhotoItem p, Signals s, {required int bytes, (double, double)? place}) {
  final category = _categoryOf(p, s);
  final kind = switch (category) {
    PhotoCategory.screenshot => classifyShot(s.text),
    PhotoCategory.food => classifyFood(s.labels),
    _ => null,
  };
  return Analysis(
    id: p.id,
    modifiedAt: p.modifiedAt,
    category: category,
    bytes: bytes,
    place: place,
    kind: kind,
    junk: _junkOf(p, s, category, kind),
    hasFace: s.faceCount > 0,
    textHash: _fnv1a(s.text.replaceAll(RegExp(r'\s'), '')),
    metrics: s.metrics,
  );
}

/// 앱을 다시 켜도 같은 값이 나오는 해시(String.hashCode는 보장되지 않는다).
int _fnv1a(String s) {
  if (s.isEmpty) return 0;
  var h = 0x811c9dc5;
  for (final u in s.codeUnits) {
    h = ((h ^ u) * 0x01000193) & 0xffffffff;
  }
  return h;
}
