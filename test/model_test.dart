import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/core/history.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';

import 'fakes.dart';

void main() {
  late Directory dir;
  late FakeGallery gallery;
  late FakeAnalyzer analyzer;

  const files = {
    'cat1': 'cat',
    'cat2': 'cat_small',
    'coffee': 'coffee',
    'blurry': 'bike_blurry',
    'otp': 'otp',
  };

  setUp(() {
    dir = Directory.systemTemp.createTempSync('tidy');
    gallery = FakeGallery([
      photo('cat1'),
      photo('cat2', width: 1000, height: 750),
      photo('coffee', minute: 10),
      photo('blurry', minute: 20),
      photo('otp', minute: 30, shot: true),
      photo('movie', minute: 40, video: true),
    ], files);
    analyzer = FakeAnalyzer(files);
  });
  tearDown(() => dir.deleteSync(recursive: true));

  Future<TidyModel> open() async {
    final m = TidyModel(
      gallery: gallery,
      analyzer: analyzer,
      store: Store(dir),
      now: () => now,
      cities: () async => Cities.parse(File('assets/cities.tsv').readAsStringSync()),
    );
    await m.start();
    return m;
  }

  test('분석해도 갤러리는 그대로이고 전체 장수가 맞는다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    expect(gallery.trashCalls, isEmpty);
    expect(m.marked, isEmpty);
    expect(m.categories.values.expand((e) => e).toSet(), {for (final p in gallery.photos) p.id});
    expect(m.duplicates.single.keep, 'cat1');
    expect(m.junk[JunkReason.blurry], ['blurry']);
    expect(m.junk[JunkReason.code], ['otp']);
  });

  test('다시 켜면 새 사진만 분석한다', () async {
    await (await open()).scan(ScanRange.all);
    analyzer.read_.clear();
    gallery.photos = [...gallery.photos, photo('new', minute: 99)];
    final m = TidyModel(
      gallery: gallery,
      analyzer: analyzer = FakeAnalyzer({...files, 'new': 'rocket'}),
      store: Store(dir),
      now: () => now,
    );
    await m.start();
    expect(m.pendingIn(ScanRange.all), 1);
    await m.scan(ScanRange.all);
    expect(analyzer.read_, ['new']);
  });

  test('한 장이 실패해도 나머지는 끝내고, 실패한 사진은 다음에 다시 한다', () async {
    analyzer.failing.add('coffee');
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.scanDone, 6);
    expect(m.pendingIn(ScanRange.all), 1);
    analyzer.failing.clear();
    await m.scan(ScanRange.all);
    expect(m.categoryOf('coffee'), PhotoCategory.food);
  });

  test('지우면 갤러리에서 사라지고, 취소하면 아무것도 바뀌지 않는다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    m.mark(['cat2', 'blurry']);

    gallery.approve = false;
    expect((await m.trash(m.marked.toList())).ids, isEmpty);
    expect(m.items, hasLength(6));
    expect(m.marked, {'cat2', 'blurry'});

    gallery.approve = true;
    final r = await m.trash(m.marked.toList());
    expect(r.ids, {'cat2', 'blurry'});
    expect(r.bytes, 2 * (2 << 20));
    expect(gallery.photos.map((p) => p.id), isNot(contains('cat2')));
    expect(m.items, hasLength(4));
    expect(m.marked, isEmpty);
    expect(m.duplicates, isEmpty);

    expect(await m.restore(r.ids), 2);
    expect(m.items, hasLength(6));
    expect(m.duplicates, hasLength(1));
  });

  test('묶음을 통째로 담으면 알려준다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    m.mark(['cat2']);
    expect(m.fullyMarkedGroups, 0);
    m.mark(['cat1']);
    expect(m.fullyMarkedGroups, 1);
  });

  test('폴더 바꾸기와 남기기는 앱을 다시 켜도 유지된다', () async {
    final first = await open();
    await first.scan(ScanRange.all);
    await first.move('coffee', PhotoCategory.travel);
    await first.keep(['otp', 'cat1', 'cat2']);

    final m = await open();
    expect(m.categoryOf('coffee'), PhotoCategory.travel);
    expect(m.junk.keys, [JunkReason.blurry]);
    expect(m.duplicates, isEmpty);
  });

  test('일부 사진만 허용한 상태에서는 예전 분석 기록을 버리지 않는다', () async {
    await (await open()).scan(ScanRange.all);
    final all = gallery.photos;
    gallery
      ..access = GalleryAccess.limited
      ..photos = [all.first];
    await open();
    gallery
      ..access = GalleryAccess.full
      ..photos = all;
    expect((await open()).pendingIn(ScanRange.all), 0);
  });

  test('오늘 분석한 인증번호 캡처도 기한이 지나면 후보로 올라온다', () async {
    gallery.photos = [photo('otp', shot: true, at: now)];
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.junk, isEmpty);
    final later = TidyModel(
      gallery: gallery,
      analyzer: analyzer,
      store: Store(dir),
      now: () => now.add(const Duration(days: 3)),
    );
    await later.start();
    expect(later.junk[JunkReason.code], ['otp']);
  });

  test('저장 파일 끝이 깨져도 나머지를 읽는다', () async {
    await (await open()).scan(ScanRange.all);
    File('${dir.path}/analyses.jsonl').writeAsStringSync('{"v":2,"id":"x', mode: FileMode.append);
    expect((await open()).analyzedCount, 6);
  });

  /// 나고야에서 찍은 커피 사진 6장을 더한다.
  void travel() {
    for (var i = 0; i < 6; i++) {
      final id = 'nagoya$i';
      gallery.photos.add(photo(id, at: DateTime(2027, 1, 1 + i ~/ 2, 9 + i)));
      gallery.places[id] = (35.17, 136.9);
      analyzer.files[id] = 'coffee';
    }
  }

  test('여행은 종류와 함께 따로 묶이고, 지운 사진은 빠진다', () async {
    analyzer = FakeAnalyzer({...files});
    travel();
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.trips.single.name, '27나고야');
    expect(m.trips.single.ids, hasLength(6));
    expect(m.inCategory(PhotoCategory.food), hasLength(7), reason: '음식 앨범에도 그대로 있다');
    await m.trash(['nagoya0']);
    expect(m.trips.single.ids, hasLength(5));
    expect((await open()).trips.single.name, '27나고야', reason: '다시 켜도 남는다');
  });

  test('휴대폰에 앨범을 만든다: 옮기는 기기에서는 한 장이 한 앨범에만 들어간다', () async {
    analyzer = FakeAnalyzer({...files});
    travel();
    final m = await open();
    await m.scan(ScanRange.all);
    final all = m.albums;
    expect(all.map((a) => a.name), containsAll(['27나고야', '카페', '동물', '스크린샷 인증번호', '동영상']));
    expect(all.expand((a) => a.ids).toSet(), {for (final p in m.items) p.id}, reason: '빠진 사진이 없다');

    expect(await m.makeAlbums(all), m.items.length);
    expect(gallery.made['27나고야'], hasLength(6));
    expect(gallery.made['카페'], hasLength(7), reason: 'iOS는 여러 앨범에 함께 보인다');

    gallery
      ..made.clear()
      ..albumsMoveFiles = true;
    await m.makeAlbums(all);
    expect(gallery.made['카페'], ['coffee']);
    final placed = gallery.made.values.expand((e) => e).toList();
    expect(placed.toSet(), hasLength(placed.length));

    gallery
      ..made.clear()
      ..approve = false;
    final before = m.history.length;
    expect(await m.makeAlbums(all), 0);
    expect(m.history, hasLength(before), reason: '취소하면 기록하지 않는다');
  });

  test('앨범을 직접 바꾼 사진도 휴대폰 앨범에서 빠지지 않는다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    await m.move('blurry', PhotoCategory.food);
    await m.move('coffee', PhotoCategory.screenshot);
    expect(m.albums.firstWhere((a) => a.name == '음식').ids, ['blurry']);
    expect(m.albums.firstWhere((a) => a.name == '스크린샷 기타').ids, ['coffee']);
  });

  test('용량이 큰 사진과 동영상을 큰 순서로 보여준다', () async {
    gallery.photos.add(photo('clip', minute: 50, video: true));
    gallery.sizes.addAll({'movie': 60 << 20, 'clip': 900 << 20, 'coffee': 12 << 20});
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.large(video: true), ['clip', 'movie']);
    expect(m.large(video: false), ['coffee']);
    await m.keep(['clip']);
    expect(m.large(video: true), ['movie']);
  });

  test('정리·삭제·되돌리기를 기록하고 다시 켜도 남는다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    await m.scan(ScanRange.all);
    final gone = (await m.trash(['cat2'])).ids;
    await m.restore(gone);
    final again = (await open()).history;
    expect(again.map((e) => e.deed), [Deed.restore, Deed.trash, Deed.scan]);
    expect(again.last.photos, 6);
    expect(again.last.stopped, isFalse);
    expect(again[1].bytes, 2 << 20);
    expect(again[1].at, now);
  });

  test('지운 뒤 목록을 새로 읽어도, 되돌린 사진은 분류가 그대로 돌아온다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    final gone = (await m.trash(['cat2', 'coffee'])).ids;
    await m.refresh();
    expect(m.analyzedCount, 4);
    await m.restore(gone);
    expect(m.analyzedCount, 6);
    expect(m.kindOf('coffee'), SubKind.cafe);
    expect(m.albums.expand((a) => a.ids).toSet(), {for (final p in m.items) p.id});
    expect((await open()).analyzedCount, 6, reason: '다시 켜도 남는다');
  });
}
