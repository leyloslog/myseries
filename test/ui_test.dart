import 'dart:io';
import 'dart:ui' as ui;

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/album_screen.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 화면을 PNG로 남기려면: SHOTS=폴더 ICONS=MaterialIcons파일 CUPERTINO=CupertinoIcons파일 flutter test test/ui_test.dart
final _shots = Platform.environment['SHOTS'];

void main() {
  late Directory dir;
  late FakeGallery gallery;
  late TidyModel model;

  setUpAll(() async {
    Future<void> font(String family, String? path) async {
      if (path == null) return;
      final bytes = File(path).readAsBytesSync();
      await (FontLoader(family)..addFont(Future.value(ByteData.sublistView(bytes)))).load();
    }

    for (final w in ['Regular', 'SemiBold', 'Bold']) {
      await font('Pretendard', 'assets/fonts/Pretendard-$w.otf');
    }
    await font('MaterialIcons', Platform.environment['ICONS']);
    await font('packages/cupertino_icons/CupertinoIcons', Platform.environment['CUPERTINO']);
    final messenger = TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
    messenger.setMockDecodedMessageHandler<Object?>(
      const BasicMessageChannel(
        'dev.flutter.pigeon.wakelock_plus_platform_interface.WakelockPlusApi.toggle',
        StandardMessageCodec(),
      ),
      (_) async => <Object?>[null],
    );
  });

  setUp(() {
    ThumbCache.clear();
    dir = Directory.systemTemp.createTempSync('tidy');
    final photos = <PhotoItem>[];
    final files = <String, String>{};
    void add(String file, int n, {bool shot = false, int width = 4000, int gap = 700}) {
      for (var i = 0; i < n; i++) {
        final id = '$file-$i';
        files[id] = file;
        photos.add(
          photo(id, minute: photos.length * gap, shot: shot, width: width, height: width * 3 ~/ 4),
        );
      }
    }

    add('coffee', 3);
    add('coffee_small', 1, width: 1000);
    add('cat', 2);
    add('portrait', 1);
    add('rocket', 1);
    add('bike', 1);
    add('receipt', 1);
    add('chat_a', 1, shot: true);
    add('chat_b', 1, shot: true);
    add('otp', 1, shot: true);
    add('bike_blurry', 1);
    add('cat_blurry', 1);
    add('dark', 1);
    gallery = FakeGallery(photos, files);
    model = TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(files),
      store: Store(dir),
      now: () => now,
      cities: () async => Cities.parse(File('assets/cities.tsv').readAsStringSync()),
    );
  });
  tearDown(() => dir.deleteSync(recursive: true));

  /// 이미지 디코딩·파일 쓰기는 진짜 시간이 필요하다.
  Future<void> settle(WidgetTester t, [int rounds = 12]) async {
    for (var i = 0; i < rounds; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 25)));
      await t.pump(const Duration(milliseconds: 120));
    }
  }

  Future<void> shot(WidgetTester t, String name) async {
    if (_shots == null) return;
    await t.runAsync(() async {
      final layer = t.binding.renderViews.first.debugLayer! as OffsetLayer;
      final image = await layer.toImage(const Offset(0, 0) & const Size(780, 1688));
      final png = await image.toByteData(format: ui.ImageByteFormat.png);
      File('$_shots/$name.png').writeAsBytesSync(png!.buffer.asUint8List());
    });
  }

  Future<void> launch(WidgetTester t) async {
    t.view.physicalSize = const Size(780, 1688);
    t.view.devicePixelRatio = 2;
    // 다이내믹 아일랜드와 홈 막대 자리(아이폰 16 Pro 크기).
    t.view.padding = const FakeViewPadding(top: 118, bottom: 68);
    t.view.viewPadding = t.view.padding;
    addTearDown(t.view.reset);
    await t.pumpWidget(TidyApp(model: model));
    await t.runAsync(model.start);
    await settle(t);
  }

  Future<void> tap(WidgetTester t, Finder f) async {
    await t.ensureVisible(f);
    await t.pump();
    await t.tap(f);
    await settle(t);
  }

  testWidgets('분석 → 비슷한 사진 선택 → 확인 → 실제 삭제 → 되돌리기', (t) async {
    await launch(t);
    expect(find.text('16개의 항목'), findsOneWidget);
    await shot(t, '1_library');

    await tap(t, find.text('정리'));
    await shot(t, '2_start');
    await t.tap(find.text('정리 시작'));
    await settle(t, 3);
    await shot(t, '3_scan');
    await settle(t, 60);
    expect(model.analyzedCount, 16);
    await shot(t, '4_tidy');

    await tap(t, find.text('비슷한 사진'));
    await tap(t, find.text('모두 선택'));
    await shot(t, '5_similar');
    final marked = {...model.marked};
    expect(marked, isNotEmpty);
    expect(gallery.trashCalls, isEmpty, reason: '선택만 해서는 지우지 않는다');

    await tap(t, find.text('삭제'));
    await shot(t, '6_review');
    expect(gallery.trashCalls, isEmpty, reason: '확인 화면을 여는 것만으로 지우지 않는다');

    // 한 장 살리기
    final saved = marked.first;
    await tap(t, find.byKey(ValueKey(saved)));
    gallery.approve = false;
    await tap(t, find.text('사진 ${marked.length - 1}장 삭제'));
    expect(gallery.photos, hasLength(16), reason: '시스템 창에서 취소');

    gallery.approve = true;
    await tap(t, find.text('사진 ${marked.length - 1}장 삭제'));
    expect(find.text('사진 ${marked.length - 1}장을 삭제했어요'), findsOneWidget);
    await shot(t, '7_done');
    final gone = marked.difference({saved});
    expect(gallery.trashBin.map((p) => p.id).toSet(), gone);
    expect(gallery.photos.map((p) => p.id), contains(saved));

    await tap(t, find.text('되돌리기'));
    expect(gallery.photos, hasLength(16));
  });

  Future<void> toTop(WidgetTester t) async {
    await t.drag(find.byType(CustomScrollView).last, const Offset(0, 3000));
    await settle(t, 6);
  }

  testWidgets('보관함: 분석하지 않아도 골라서 지우고, 크게 보다가 지우고 되돌린다', (t) async {
    await launch(t);
    await tap(t, find.text('선택'));
    await tap(t, find.byKey(const ValueKey('cat-0')));
    expect(find.text('1장 선택됨'), findsOneWidget, reason: '모르는 용량은 적지 않는다');
    await tap(t, find.text('취소'));
    expect(model.marked, isEmpty);

    await tap(t, find.text('선택'));
    await tap(t, find.byKey(const ValueKey('cat-0')));
    await tap(t, find.text('삭제'));
    await tap(t, find.text('사진 1장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.single.id, 'cat-0');
    expect(find.text('선택'), findsOneWidget, reason: '지운 뒤에는 고르기가 끝난다');

    await tap(t, find.byKey(const ValueKey('rocket-0')));
    expect(find.byType(PhotoScreen), findsOneWidget);
    await shot(t, '8_photo');
    // 휴지통 버튼도 바로 지우지 않고 지울 사진에 넣는다.
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, ['rocket-0']);
    expect(gallery.photos, hasLength(15));
    expect(find.byType(PhotoScreen), findsOneWidget, reason: '다음 사진을 이어서 보여준다');

    // 시스템 창에서 취소하면 모아 둔 채로 남는다.
    gallery.approve = false;
    await tap(t, find.text('지울 사진 1장 확인'));
    await tap(t, find.text('사진 1장 삭제'));
    expect(gallery.photos, hasLength(15));
    gallery.approve = true;
    await tap(t, find.text('사진 1장 삭제'));
    expect(gallery.photos.map((p) => p.id), isNot(contains('rocket-0')));
    await tap(t, find.text('되돌리기'));
    expect(gallery.photos.map((p) => p.id), contains('rocket-0'));
  });

  testWidgets('크게 보기에서 옆으로 넘긴 사진이 지울 사진에 들어간다', (t) async {
    await launch(t);
    final ids = [for (final p in model.items) p.id];
    await tap(t, find.byKey(ValueKey(ids[4])));
    // 첫 움직임부터 크게 튀는 빠른 손짓.
    final quick = await t.startGesture(t.getCenter(find.byType(PageView)));
    for (var i = 0; i < 5; i++) {
      await quick.moveBy(const Offset(-60, 0));
    }
    await quick.up();
    await settle(t);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [ids[3]], reason: '오른쪽은 더 최신 사진');
    expect(gallery.trashCalls, isEmpty);
  });

  testWidgets('앨범에서 크게 볼 때도 위로 밀면 지울 사진에 모인다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('음식·카페'));
    final ids = model.inCategory(PhotoCategory.food);
    expect(ids, hasLength(4));
    await tap(t, find.byKey(ValueKey(ids[2])));
    final page = find.byType(PageView);
    final hold = await t.startGesture(t.getCenter(page));
    for (var i = 0; i < 6; i++) {
      await hold.moveBy(const Offset(0, -40));
    }
    await settle(t, 2);
    await shot(t, '29_photo_up');
    await hold.up();
    await settle(t, 6);
    expect(model.tossed, [ids[2]]);
    expect(gallery.trashCalls, isEmpty, reason: '확인하기 전에는 지우지 않는다');
    await shot(t, '30_photo_next');

    // 마지막 장까지 모으면 앞쪽에 남은 사진으로 간다.
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[2], ids[3]]);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[1], ids[2], ids[3]]);

    // 아직 모으지 않은 사진은 아래로 밀어도 그대로고, 모은 사진은 버튼으로 뺀다.
    await t.drag(page, const Offset(0, 300));
    await settle(t, 6);
    expect(model.verdictOf(ids[0]), isNull);
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(find.text('지울 사진'), findsOneWidget);
    await shot(t, '31_untoss');
    await tap(t, find.byTooltip('지울 사진에서 빼기'));
    expect(model.tossed, [ids[2], ids[3]]);

    await tap(t, find.text('지울 사진 2장 확인'));
    await tap(t, find.text('사진 2장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.map((p) => p.id).toSet(), {ids[2], ids[3]});
    expect(find.byType(PhotoScreen), findsOneWidget);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget, reason: '보던 사진에서 이어진다');
    expect(t.takeException(), isNull);
  });

  testWidgets('앨범에서 모아 둔 사진은 한 장씩 정리에 나오지 않는다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    final first = model.items.first.id;
    await tap(t, find.byKey(ValueKey(first)));
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [first]);
    await t.pageBack();
    await settle(t, 6);
    await tap(t, find.text('정리'));
    await tap(t, find.text('한 장씩 정리'));
    expect(find.byKey(ValueKey(first)), findsNothing);
    expect(find.byKey(ValueKey(model.items[1].id)), findsOneWidget);
    expect(find.text('15장 남음'), findsOneWidget);
    expect(find.text('지울 사진 1장 확인'), findsOneWidget);
    await t.pageBack();
    await settle(t, 6);
    expect(find.text('지우려고 모아 둔 사진'), findsOneWidget);
  });

  testWidgets('크게 보기: 두 손가락으로 벌리거나 확대한 채 밀어도 지울 사진이 되지 않는다', (t) async {
    await launch(t);
    await tap(t, find.byKey(const ValueKey('rocket-0')));
    final c = t.getCenter(find.byType(PageView));
    final a = await t.startGesture(c - const Offset(0, 20), pointer: 7);
    final b = await t.startGesture(c + const Offset(0, 20), pointer: 8);
    for (var i = 0; i < 8; i++) {
      await a.moveBy(const Offset(0, -20));
      await b.moveBy(const Offset(0, 20));
      await t.pump();
    }
    await a.up();
    await b.up();
    await settle(t, 6);
    final zoom = t.widget<InteractiveViewer>(find.byType(InteractiveViewer));
    expect(zoom.transformationController!.value.getMaxScaleOnAxis(), greaterThan(1.5));
    await t.drag(find.byType(PageView), const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, isEmpty);
  });

  testWidgets('고르는 중에 크게 보면 위로 밀어 선택한다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('지워도 될 사진'));
    final id = model.junk.values.first.first;
    await t.longPress(find.byKey(ValueKey(id)));
    await settle(t, 6);
    await t.drag(find.byType(PageView), const Offset(0, -300));
    await settle(t, 6);
    expect(model.marked, {id});
    expect(model.tossed, isEmpty);
  });

  testWidgets('사진이 많으면 보관함은 최신 사진에서 시작한다', (t) async {
    gallery.photos = [
      for (var i = 0; i < 400; i++) photo('p$i', minute: i, width: 4000, height: 3000),
    ];
    gallery.files.addAll({for (var i = 0; i < 400; i++) 'p$i': 'cat'});
    await launch(t);
    final newest = model.items.first.id, oldest = model.items.last.id;
    expect(find.byKey(ValueKey(newest)).hitTestable(), findsOneWidget);
    expect(find.byKey(ValueKey(oldest)), findsNothing);
    final at = t.getCenter(find.byKey(ValueKey(newest)));
    expect(at.dx, greaterThan(300), reason: '최신 사진은 오른쪽 아래');
    await tap(t, find.byKey(ValueKey(model.items[4].id)));
    await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
    await settle(t);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, ['p396']);
  });

  testWidgets('분석 중에 지우고 되돌려도 결과가 남는다', (t) async {
    await launch(t);
    await t.runAsync(() async {
      final scan = model.scan(ScanRange.all);
      await model.trash(['cat-1']);
      await model.restore({'cat-1'});
      await scan;
    });
    expect(model.scanning, isFalse);
    final again = TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(const {}),
      store: Store(dir),
      now: () => now,
    );
    await t.runAsync(again.start);
    expect(again.analyzedCount, model.analyzedCount);
    expect(again.analyzedCount, greaterThanOrEqualTo(15));
  });

  testWidgets('지워도 될 사진과 스크린샷 하위 폴더, 앨범 바꾸기', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('지워도 될 사진'));
    expect(find.text('심하게 흔들린 사진 2'), findsOneWidget);
    expect(find.text('지난 인증번호 캡처 1'), findsOneWidget);
    await shot(t, '9_junk');
    await t.pageBack();
    await settle(t, 6);

    await tap(t, find.text('스크린샷'));
    expect(find.text('대화 2'), findsOneWidget);
    await tap(t, find.text('인증번호 1'));
    final photo = find.descendant(of: find.byType(AlbumScreen), matching: find.byType(PhotoTile));
    expect(photo, findsOneWidget);
    await shot(t, '10_album');

    await tap(t, photo);
    expect(find.byType(PhotoScreen), findsOneWidget);
    await tap(t, find.byTooltip('앨범 바꾸기'));
    await tap(t, find.text('문서·영수증').last);
    expect(model.categoryOf('otp-0'), PhotoCategory.document);
  });

  testWidgets('다크 모드', (t) async {
    t.platformDispatcher.platformBrightnessTestValue = Brightness.dark;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    await launch(t);
    await shot(t, '11_dark_library');
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await shot(t, '12_dark_tidy');
    expect(Theme.of(t.element(find.text('앨범'))).scaffoldBackgroundColor, Colors.black);
  });

  testWidgets('권한을 거절하면 설정으로 안내한다', (t) async {
    gallery.access = GalleryAccess.denied;
    await launch(t);
    expect(find.text('사진에 접근할 수 없음'), findsOneWidget);
    expect(find.text('설정 열기'), findsOneWidget);
  });

  testWidgets('작은 화면에서 글자를 크게 키워도 넘치지 않는다', (t) async {
    await launch(t);
    t.view.physicalSize = const Size(640, 1136);
    t.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(t.platformDispatcher.clearAllTestValues);
    await settle(t, 3);
    expect(t.takeException(), isNull, reason: '보관함');
    await tap(t, find.text('정리'));
    expect(t.takeException(), isNull, reason: '시작 화면');
    await t.runAsync(() => model.scan(ScanRange.all));
    model.mark(['cat-0']);
    await settle(t);
    expect(t.takeException(), isNull);
    for (final (row, reason) in [
      ('비슷한 사진', '비슷한 사진'),
      ('휴대폰에 만들기', '앨범 만들기'),
      ('동물', '앨범'),
      ('한 장씩 정리', '한 장씩'),
      ('정리 기록', '기록'),
    ]) {
      if (row == '정리 기록' || row == '한 장씩 정리') await toTop(t);
      await tap(t, find.text(row));
      expect(t.takeException(), isNull, reason: reason);
      await t.pageBack();
      await settle(t, 6);
    }
  });

  testWidgets('여행 앨범, 큰 항목, 휴대폰에 앨범 만들기, 정리 기록', (t) async {
    for (var i = 0; i < 6; i++) {
      final id = 'trip-$i';
      gallery.files[id] = ['rocket', 'coffee', 'cat'][i % 3];
      gallery.photos.add(photo(id, at: DateTime(2027, 1, 1 + i, 10)));
      gallery.places[id] = (35.17, 136.9);
    }
    gallery.photos.add(photo('clip', video: true));
    gallery.files['clip'] = 'bike';
    gallery.sizes['clip'] = 300 << 20;
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await shot(t, '13_trips');

    await tap(t, find.text('용량이 큰 사진·동영상'));
    expect(find.text('300.0MB'), findsOneWidget);
    await shot(t, '14_large');
    await t.pageBack();
    await settle(t, 6);

    await tap(t, find.text('27나고야'));
    expect(find.text('1월 1일 – 6일 · 6장'), findsOneWidget);
    expect(find.byType(PhotoTile), findsNWidgets(6));
    await shot(t, '15_trip');
    await t.pageBack();
    await settle(t, 6);

    await settle(t, 8);
    // 여행 제목 옆 버튼은 여행만, 앨범 제목 옆 버튼은 종류별 앨범만.
    await toTop(t);
    await tap(t, find.text('휴대폰에 만들기').first);
    expect(find.text('휴대폰에 여행 앨범 만들기'), findsOneWidget);
    expect(find.text('카페'), findsNothing);
    await tap(t, find.text('앨범 1개 만들기'));
    expect(gallery.made.keys, ['27나고야']);
    expect(gallery.made['27나고야'], hasLength(6));

    await settle(t, 8);
    await tap(t, find.text('휴대폰에 만들기').last);
    await shot(t, '16_make');
    await tap(t, find.text('카페'));
    await tap(t, find.textContaining('개 만들기'));
    expect(gallery.made.keys, isNot(contains('카페')), reason: '고르지 않은 앨범');
    expect(gallery.made.keys, isNot(contains('기타')), reason: '분류 못 한 것은 처음에 빼 둔다');

    await settle(t, 40);
    await toTop(t);
    await tap(t, find.text('정리 기록'));
    expect(find.text('휴대폰에 앨범 ${gallery.made.length - 1}개 만듦'), findsOneWidget);
    expect(find.text('사진 23장 정리'), findsOneWidget);
    await shot(t, '17_history');
  });

  testWidgets('한 장씩: 위로 밀면 삭제, 옆으로 넘기면 남기기. 확인해야 지워진다', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    final ids = [for (final p in model.items) p.id];
    await tap(t, find.text('한 장씩 정리'));
    expect(find.text('16장 남음'), findsOneWidget);
    await shot(t, '18_swipe');

    final page = find.byType(PageView);
    // 조금 밀었다 놓으면 아무 일도 없다.
    await t.drag(page, const Offset(0, -60));
    await settle(t, 4);
    expect(model.verdictOf(ids[0]), isNull);

    final hold = await t.startGesture(t.getCenter(page));
    for (var i = 0; i < 6; i++) {
      await hold.moveBy(const Offset(0, -40));
    }
    await settle(t, 2);
    await shot(t, '19_swipe_up');
    await hold.up();
    await settle(t, 6);
    expect(model.verdictOf(ids[0]), Verdict.toss);

    // 아래로는 아무 일도 없다.
    await t.drag(page, const Offset(0, 300));
    await settle(t, 6);
    expect(model.verdictOf(ids[1]), isNull);
    expect(find.byTooltip('지울 사진에서 빼기'), findsNothing);

    // 옆으로 돌아가면 잘못 올린 사진을 뺄 수 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    await tap(t, find.byTooltip('지울 사진에서 빼기'));
    expect(model.tossed, isEmpty);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.tossed, [ids[0]]);
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(model.verdictOf(ids[1]), Verdict.seen);

    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);
    expect(model.verdictOf(ids[2]), Verdict.seen);

    // 옆으로 돌아가 마음을 바꿀 수 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    await t.drag(page, const Offset(0, -300));
    await settle(t, 6);
    expect(model.verdictOf(ids[2]), Verdict.toss);
    await tap(t, find.byTooltip('삭제'));
    expect(model.tossed, [ids[0], ids[2], ids[3]]);
    expect(gallery.trashCalls, isEmpty);
    expect(find.text('12장 남음'), findsOneWidget);

    // 나갔다 오면 하던 곳부터.
    await t.pageBack();
    await settle(t, 6);
    expect(find.text('지우려고 모아 둔 사진'), findsOneWidget);
    await tap(t, find.text('한 장씩 정리'));
    expect(find.byKey(ValueKey(ids[4])), findsOneWidget);
    expect(find.text('12장 남음'), findsOneWidget);

    // 넘긴 사진은 남아 있어 되돌아가 볼 수 있다. 모아 둔 사진은 그 목록에만 있다.
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget);
    expect(find.text('이미 본 사진 · 12장 남음'), findsOneWidget);
    await shot(t, '32_seen');
    await t.fling(page, const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.byKey(ValueKey(ids[1])), findsOneWidget, reason: '앞에 모아 둔 사진은 나오지 않는다');
    await t.fling(page, const Offset(-300, 0), 1500);
    await settle(t, 6);

    await tap(t, find.text('지울 사진 3장 확인'));
    await tap(t, find.byKey(ValueKey(ids[3])).last);
    await tap(t, find.text('사진 2장 삭제'));
    await tap(t, find.text('완료'));
    expect(gallery.trashBin.map((p) => p.id).toSet(), {ids[0], ids[2]});
    expect(model.verdictOf(ids[3]), Verdict.keep, reason: '확인 화면에서 뺀 사진은 남긴다');
    expect(find.byKey(ValueKey(ids[4])), findsOneWidget, reason: '보던 사진에서 이어진다');
    expect(model.marked, isEmpty);
    expect(t.takeException(), isNull);
  });

  testWidgets('한 장씩: 끝까지 보면 마무리 화면이 나온다', (t) async {
    await launch(t);
    await tap(t, find.text('정리'));
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.text('동물'));
    await tap(t, find.byTooltip('더 보기'));
    await shot(t, '20_menu');
    await tap(t, find.text('한 장씩 정리'));
    final n = model.inCategory(PhotoCategory.pet).length;
    for (var i = 0; i < n; i++) {
      await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
      await settle(t, 6);
    }
    expect(find.text('끝까지 봤어요'), findsOneWidget);
    await shot(t, '21_end');
    // 끝에서도 되돌아가 볼 수 있고, 다 본 뒤 다시 열면 첫 장부터 나온다.
    await t.fling(find.byType(PageView), const Offset(300, 0), 1500);
    await settle(t, 6);
    expect(find.text('이미 본 사진 · 0장 남음'), findsOneWidget);
    await t.pageBack();
    await settle(t, 6);
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('한 장씩 정리'));
    expect(find.text('1 / $n'), findsOneWidget);
    for (var i = 0; i < n; i++) {
      await t.fling(find.byType(PageView), const Offset(-300, 0), 1500);
      await settle(t, 6);
    }
    await tap(t, find.text('완료'));
    expect(find.byType(AlbumScreen), findsOneWidget);
  });

  testWidgets('여행 이름 바꾸기·나누기·합치기와 여행 화면의 휴대폰에 만들기', (t) async {
    void trip(String tag, (double, double) where, DateTime from) {
      for (var i = 0; i < 6; i++) {
        final id = '$tag$i';
        gallery.files[id] = ['rocket', 'coffee', 'cat'][i % 3];
        gallery.photos.add(photo(id, at: from.add(Duration(days: i ~/ 2, hours: 9))));
        gallery.places[id] = where;
      }
    }

    trip('n', (35.17, 136.9), DateTime(2026, 6));
    trip('p', (48.86, 2.35), DateTime(2026, 9));
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await tap(t, find.text('정리'));
    await tap(t, find.text('26나고야'));
    await tap(t, find.byTooltip('더 보기'));
    await shot(t, '22_trip_menu');
    await tap(t, find.text('이름 바꾸기'));
    await t.enterText(find.byType(TextField), '26파리');
    await tap(t, find.text('바꾸기'));
    expect(find.text('이미 있는 이름이에요'), findsOneWidget);
    await t.enterText(find.byType(TextField), '나고야 가족여행');
    await shot(t, '23_rename');
    await tap(t, find.text('바꾸기'));
    expect(find.text('나고야 가족여행'), findsOneWidget);

    await tap(t, find.text('휴대폰에 만들기'));
    await shot(t, '24_phone');
    expect(gallery.made, isEmpty);
    await tap(t, find.text('만들기'));
    expect(gallery.made['나고야 가족여행'], hasLength(6));

    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('여행 둘로 나누기'));
    await shot(t, '25_split');
    await tap(t, find.text('6월 3일'));
    expect(
      {for (final x in model.trips) x.name: x.ids.length},
      {'26파리': 6, '26나고야': 2, '나고야 가족여행': 4},
    );

    await tap(t, find.text('26파리'));
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('다른 여행과 합치기'));
    await tap(t, find.text('26나고야').last);
    expect(model.trips.firstWhere((x) => x.name == '26파리').ids, hasLength(8));
    expect(find.text('6월 3일 – 9월 3일 · 8장'), findsOneWidget);
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('처음 묶음으로 되돌리기'));
    expect({for (final x in model.trips) x.name: x.ids.length}, {'26파리': 6, '26나고야': 6});

    await tap(t, find.text('26나고야'));
    await tap(t, find.byTooltip('더 보기'));
    await tap(t, find.text('여행이 아니에요'));
    expect(model.trips.map((x) => x.name), ['26파리']);
    // 저장이 끝나야 안내가 뜬다. 느린 기계에서도 기다린다.
    for (var i = 0; i < 100 && find.text('되돌리기').evaluate().isEmpty; i++) {
      await settle(t, 1);
    }
    expect(find.text('되돌리기'), findsOneWidget);
    await t.pump(const Duration(seconds: 6));
    await settle(t, 20);
    expect(find.text('되돌리기'), findsNothing);
    await t.drag(find.byType(CustomScrollView).last, const Offset(0, -3000));
    await settle(t);
    await shot(t, '28_settings');
    await tap(t, find.text('여행에서 뺀 곳'));
    await tap(t, find.text('나고야'));
    expect(model.trips, hasLength(2));
  });

  testWidgets('검색과 새 사진 이어서 정리', (t) async {
    await launch(t);
    await t.runAsync(() => model.scan(ScanRange.all));
    await settle(t, 3);
    await tap(t, find.byIcon(CupertinoIcons.search));
    await t.enterText(find.byType(TextField), '인증번호');
    await settle(t, 3);
    expect(find.text('1장'), findsOneWidget);
    expect(find.byKey(const ValueKey('otp-0')), findsWidgets);
    await shot(t, '26_search');
    await t.enterText(find.byType(TextField), '없는말');
    await settle(t, 3);
    expect(find.text('찾은 사진이 없어요.'), findsOneWidget);
    await t.pageBack();
    await settle(t, 6);

    gallery.photos.add(photo('fresh', at: now.add(const Duration(hours: 1))));
    gallery.files['fresh'] = 'cat';
    await t.runAsync(model.refresh);
    await settle(t, 3);
    await tap(t, find.text('정리'));
    await shot(t, '27_new');
    await tap(t, find.text('새 사진 1장'));
    await settle(t, 20);
    expect(model.categoryOf('fresh'), PhotoCategory.pet);
    expect(find.text('새 사진 1장'), findsNothing);
  });
}
