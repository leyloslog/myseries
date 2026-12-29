import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/drag_select.dart';
import 'package:photo_tidy/ui/photo_grid.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/swipe_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';

import 'fakes.dart';

/// 천천히 끝나거나 실패하는 갤러리.
class _Gallery extends FakeGallery {
  _Gallery(super.photos, super.files);

  Completer<void>? hold;
  var broken = false;
  final asked = <(String, int)>[];

  @override
  Future<List<PhotoItem>> load() async {
    if (broken) throw StateError('사진 앱이 대답하지 않음');
    return super.load();
  }

  @override
  Future<Uint8List?> thumbnail(String id, int size) async {
    asked.add((id, size));
    return super.thumbnail(id, size);
  }

  @override
  Future<int> bytesOf(String id) async {
    await hold?.future;
    return super.bytesOf(id);
  }
}

void main() {
  late Directory dir;
  late _Gallery gallery;
  late TidyModel m;

  TidyModel fresh() => TidyModel(
    gallery: gallery,
    analyzer: FakeAnalyzer(gallery.files),
    store: Store(dir),
    now: () => now,
  );

  setUp(() {
    ThumbCache.clear();
    dir = Directory.systemTemp.createTempSync('bugs');
    final files = {for (var i = 0; i < 6; i++) 'p$i': i.isEven ? 'cat' : 'coffee'};
    gallery = _Gallery([for (var i = 0; i < 6; i++) photo('p$i', minute: i * 700)], files);
    m = fresh();
  });
  tearDown(() => dir.deleteSync(recursive: true));

  Future<void> settle(WidgetTester t, [int rounds = 8]) async {
    for (var i = 0; i < rounds; i++) {
      await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
      await t.pump(const Duration(milliseconds: 120));
    }
  }

  final nav = GlobalKey<NavigatorState>();
  Future<void> open(WidgetTester t, Widget screen) async {
    t.platformDispatcher.localesTestValue = [const Locale('ko', 'KR')];
    addTearDown(t.platformDispatcher.clearLocalesTestValue);
    t.view.physicalSize = const Size(780, 1688);
    t.view.devicePixelRatio = 2;
    addTearDown(t.view.reset);
    await t.pumpWidget(TidyApp(model: m, navigatorKey: nav));
    await t.runAsync(m.start);
    await settle(t);
    unawaited(nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => screen)));
    await settle(t);
  }

  test('휴대폰 휴지통에서 되살린 사진은 다시 지울 사진에 들어가지 않는다', () async {
    await m.start();
    await m.judge('p1', Verdict.toss);
    await m.trash(['p1']);
    // 앱이 아니라 사진 앱의 '최근 삭제된 항목'에서 되살린다.
    gallery.photos = [...gallery.photos, ...gallery.trashBin];
    await m.refresh();
    expect(m.item('p1'), isNotNull);
    expect(m.tossed, isEmpty);
    final again = fresh();
    await again.start();
    expect(again.tossed, isEmpty);
  });

  test('사진 목록을 한 번 못 읽어도 빈 화면에 갇히지 않는다', () async {
    gallery.broken = true;
    await m.start().catchError((_) {});
    expect(m.loading, isFalse);
    gallery.broken = false;
    await m.refresh();
    expect(m.items.length, 6);
  });

  test('목록이 잠깐 비어 와도 정리한 기록을 지우지 않는다', () async {
    await m.start();
    await m.scan(ScanRange.all);
    final all = gallery.photos;
    gallery.photos = [];
    await m.refresh();
    gallery.photos = all;
    await m.refresh();
    expect(m.pendingIn(ScanRange.all), 0);
  });

  test('정리하는 동안 다른 앱에서 지운 사진은 정리가 끝나면 빠진다', () async {
    await m.start();
    gallery.hold = Completer();
    final scan = m.scan(ScanRange.all);
    gallery.photos = [...gallery.photos]..removeWhere((p) => p.id == 'p0');
    await m.refresh();
    gallery.hold!.complete();
    await scan;
    expect(m.item('p0'), isNull);
  });

  test('모르는 결정이 적혀 있어도 앱이 켜진다', () async {
    File('${dir.path}/verdicts.jsonl')
        .writeAsStringSync('{"id":"p0","v":"later"}\n{"id":"p1","v":"toss"}\n');
    await m.start();
    expect(m.tossed, ['p1']);
  });

  testWidgets('한 장씩: 밀려나는 동안 옆으로 넘어가도 민 사진이 지울 사진이 된다', (t) async {
    await open(t, const SwipeScreen());
    final first = m.items[0].id, second = m.items[1].id;
    await t.tap(find.byTooltip('삭제'));
    await t.pump(const Duration(milliseconds: 30));
    t.widget<PageView>(find.byType(PageView)).controller!.jumpToPage(1);
    await t.pump(const Duration(milliseconds: 400));
    await settle(t);
    expect(m.verdictOf(first), Verdict.toss);
    expect(m.verdictOf(second), isNot(Verdict.toss));
  });

  testWidgets('크게 보기: 밀려나는 동안 옆으로 넘어가도 민 사진이 지울 사진이 된다', (t) async {
    await open(t, const PhotoScreen('p2', ['p1', 'p2', 'p3', 'p4']));
    await t.tap(find.byTooltip('삭제'));
    await t.pump(const Duration(milliseconds: 30));
    t.widget<PageView>(find.byType(PageView)).controller!.jumpToPage(3);
    await t.pump(const Duration(milliseconds: 400));
    await settle(t);
    expect(m.tossed, ['p2']);
  });

  testWidgets('지울 사진 확인에는 다른 화면에서 골라 둔 사진이 섞이지 않는다', (t) async {
    await open(t, const SwipeScreen());
    m.mark(['p0', 'p1']);
    await t.tap(find.byTooltip('삭제'));
    await t.pump(const Duration(milliseconds: 400));
    await settle(t);
    await t.tap(find.text('지울 사진 1장 확인'));
    await settle(t);
    expect(find.text('사진 1장 삭제'), findsOneWidget);
    nav.currentState!.pop();
    await settle(t);
    expect(m.marked, {'p0', 'p1'});
    expect(m.tossed.length, 1);
  });

  testWidgets('볼 사진이 하나도 없는 한 장씩 정리를 열고 닫는다', (t) async {
    await open(t, const SwipeScreen(ids: []));
    nav.currentState!.pop();
    await settle(t);
    expect(t.takeException(), isNull);
  });

  testWidgets('못 읽은 썸네일은 다음에 다시 읽어 본다', (t) async {
    final good = Map.of(gallery.files);
    gallery.files.clear();
    await open(t, const PhotoScreen('p1', ['p1']));
    nav.currentState!.pop();
    await settle(t);
    gallery.files.addAll(good);
    gallery.asked.clear();
    unawaited(
      nav.currentState!.push(
        MaterialPageRoute<void>(builder: (_) => const PhotoScreen('p1', ['p1'])),
      ),
    );
    await settle(t);
    expect(gallery.asked, contains(('p1', 1600)));
  });

  testWidgets('큰 사진은 몇 장만, 고친 사진은 새로 읽는다', (t) async {
    await open(t, const PhotoScreen('p1', ['p1']));
    gallery.asked.clear();
    // 다른 앱에서 p1을 고치고 돌아온다.
    final p = gallery.photos.firstWhere((p) => p.id == 'p1');
    gallery.photos = [
      ...gallery.photos.where((p) => p.id != 'p1'),
      PhotoItem(
        id: p.id,
        createdAt: p.createdAt,
        modifiedAt: now,
        width: p.width,
        height: p.height,
      ),
    ];
    await t.runAsync(m.refresh);
    await settle(t);
    expect(gallery.asked, contains(('p1', 1600)));
  });

  testWidgets('권한을 거절한 뒤 앱에 돌아와도 다시 묻지 않고, 설정에서 허용하면 바로 열린다', (t) async {
    gallery.access = GalleryAccess.denied;
    await t.pumpWidget(TidyApp(model: m));
    await t.runAsync(m.start);
    Future<void> comeBack() async {
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      t.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await settle(t);
    }

    for (var i = 0; i < 3; i++) {
      await comeBack();
    }
    expect(gallery.accessAsked, 1);
    gallery.access = GalleryAccess.limited;
    await comeBack();
    expect(m.items.length, 6);
    gallery.access = GalleryAccess.full;
    await comeBack();
    expect(m.access, GalleryAccess.full);
  });

  test('휴대폰 앨범에 넣지 못한 사진은 더할 사진으로 남는다', () async {
    for (final moves in [false, true]) {
      File('${dir.path}/albums.json').writeAsStringSync('');
      gallery.albumsMoveFiles = moves;
      gallery.stuck.add('p0');
      final m = fresh();
      await m.start();
      await m.scan(ScanRange.all);
      expect(await m.makeAlbums(m.albums), 5);
      expect([for (final a in m.phoneGaps) ...a.ids], ['p0']);
      gallery.stuck.clear();
      await m.makeAlbums(m.phoneGaps);
      expect(m.phoneGaps, isEmpty);
    }
  });

  testWidgets('끌어서 고르는 사이에 사진이 늘어도 지나간 사진만 선택된다', (t) async {
    final ids = ValueNotifier(['p5', 'p4', 'p3', 'p2']);
    await open(
      t,
      Scaffold(
        body: ValueListenableBuilder(
          valueListenable: ids,
          builder: (_, now, _) => DragSelect(
            ids: now,
            enabled: true,
            child: CustomScrollView(slivers: [PhotoGrid(now, selecting: true)]),
          ),
        ),
      ),
    );
    final from = t.getCenter(find.byKey(const ValueKey('p4')));
    final g = await t.startGesture(from);
    await g.moveBy(const Offset(40, 0));
    await t.pump();
    ids.value = ['p1', 'p0', ...ids.value];
    await t.pump();
    await g.moveTo(t.getCenter(find.byKey(const ValueKey('p3'))));
    await t.pump();
    await g.up();
    await settle(t);
    expect(m.marked, {'p4', 'p3'});
  });
}
