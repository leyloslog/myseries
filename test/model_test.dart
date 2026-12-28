import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/core/album_book.dart';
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
    File('${dir.path}/private/analyses.jsonl')
        .writeAsStringSync('{"v":3,"id":"x', mode: FileMode.append);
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

  /// [where]에서 [from]부터 [days]일 동안 하루 3장.
  List<String> visit(String tag, (double, double) where, DateTime from, int days) => [
    for (var i = 0; i < days * 3; i++)
      () {
        final id = '$tag$i';
        gallery.photos.add(
          photo(
            id,
            at: from.add(Duration(days: i ~/ 3, hours: 9 + i % 3)),
          ),
        );
        gallery.places[id] = where;
        analyzer.files[id] = 'coffee';
        return id;
      }(),
  ];
  const nagoya = (35.17, 136.9), osaka = (34.69, 135.5), paris = (48.86, 2.35);

  test('여행 이름을 바꾸면 다시 켜도 남고, 나중에 분석한 같은 여행 사진도 그 앨범에 들어간다', () async {
    analyzer = FakeAnalyzer({...files});
    final trip = visit('n', nagoya, DateTime(2026, 6, 1), 4);
    final late = trip.sublist(6);
    analyzer.failing.addAll(late);
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.trips.single.ids, hasLength(6));
    expect(m.nameProblem('카페', now: '26나고야'), isNotNull, reason: '이미 있는 앨범 이름');
    expect(m.nameProblem('', now: '26나고야'), isNotNull);
    expect(m.nameProblem('나고야 가족여행', now: '26나고야'), isNull);
    await m.renameTrip('26나고야', '나고야 가족여행');

    analyzer.failing.clear();
    final again = await open();
    expect(again.trips.single.name, '나고야 가족여행');
    await again.scan(ScanRange.all);
    expect(again.trips.single.name, '나고야 가족여행');
    expect(again.trips.single.ids, hasLength(12));

    await again.resetTrip('나고야 가족여행');
    expect(again.trips.single.name, '26나고야');
    expect(again.trips.single.edited, isFalse);
  });

  test('여행을 합치고, 나누고, 처음 묶음으로 되돌린다', () async {
    analyzer = FakeAnalyzer({...files});
    final a = visit('n', nagoya, DateTime(2026, 6, 1), 3);
    final b = visit('o', osaka, DateTime(2026, 6, 4), 2);
    final c = visit('p', paris, DateTime(2026, 9, 1), 2);
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.trips.map((t) => t.name), ['26파리', '26나고야·오사카']);

    // 나누면 각각의 도시로 이름을 다시 짓는다.
    expect(await m.splitTrip('26나고야·오사카', DateTime(2026, 6, 4)), '26오사카');
    expect(
      {for (final t in m.trips) t.name: t.ids.toSet()},
      {'26파리': c.toSet(), '26오사카': b.toSet(), '26나고야': a.toSet()},
    );
    // 같은 도시 안에서 나누면 날짜로 구분한다.
    expect(await m.splitTrip('26나고야', DateTime(2026, 6, 2)), '26나고야 6월 2일');

    await m.mergeTrips('26파리', '26오사카');
    expect(m.trips.firstWhere((t) => t.name == '26파리').ids.toSet(), {...b, ...c});
    expect((await open()).trips, hasLength(3));

    // 한쪽만 되돌려도 얽힌 여행이 모두 처음으로 돌아간다. 사진은 한 장도 빠지지 않는다.
    await m.resetTrip('26나고야');
    expect(m.trips.map((t) => t.name), ['26파리', '26나고야·오사카']);
    expect(m.trips.expand((t) => t.ids).toSet(), {...a, ...b, ...c});
    expect(m.trips.any((t) => t.edited), isFalse);
  });

  test('종류별 앨범 이름도 바꾸고, 휴대폰에는 바꾼 이름으로 만든다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    await m.renameCategory(PhotoCategory.pet, null, '우리 고양이');
    await m.renameCategory(PhotoCategory.food, SubKind.cafe, '커피');
    await m.renameCategory(PhotoCategory.screenshot, null, '캡처');
    final names = (await open()).albums.map((a) => a.name);
    expect(names, containsAll(['우리 고양이', '커피', '캡처 인증번호']));
    await m.renameCategory(PhotoCategory.pet, null, '동물');
    expect(m.albums.map((a) => a.name), contains('동물'));
  });

  test('새로 찍은 사진만 이어서 정리하고, 이미 만든 휴대폰 앨범에 더할 사진을 안다', () async {
    var clock = now;
    analyzer = FakeAnalyzer({...files});
    final m = TidyModel(gallery: gallery, analyzer: analyzer, store: Store(dir), now: () => clock);
    await m.start();
    expect(m.newItems, isEmpty, reason: '한 번도 정리하지 않았으면 새 사진이 아니라 전부다');
    await m.scan(ScanRange.all);
    await m.makeAlbums(m.albums.where((a) => a.name == '카페').toList());
    expect(m.phoneGaps, isEmpty);

    clock = now.add(const Duration(days: 3));
    gallery.photos.add(photo('latte', at: now.add(const Duration(days: 1))));
    gallery.photos.add(photo('kitty', at: now.add(const Duration(days: 2))));
    analyzer.files.addAll({'latte': 'coffee', 'kitty': 'cat'});
    analyzer.read_.clear();
    await m.refresh();
    expect(m.newItems.map((p) => p.id), ['kitty', 'latte']);
    await m.scanNew();
    expect(analyzer.read_.toSet(), {'kitty', 'latte'});
    expect(m.newItems, isEmpty);
    expect(m.phoneGaps.single.name, '카페', reason: '동물 앨범은 만든 적이 없다');
    expect(m.phoneGaps.single.ids, ['latte']);
    await m.makeAlbums(m.phoneGaps);
    expect(m.phoneGaps, isEmpty);
    expect((await open()).phoneGaps, isEmpty);
  });

  test('파일을 옮기는 기기에서 여행 앨범에 넣은 사진을 종류별 앨범이 빼 가지 않는다', () async {
    analyzer = FakeAnalyzer({...files});
    final trip = visit('n', nagoya, DateTime(2026, 6, 1), 2);
    gallery.albumsMoveFiles = true;
    final m = await open();
    await m.scan(ScanRange.all);
    await m.makeAlbums(m.tripAlbums);
    await m.makeAlbums(m.albumsBy());
    expect(gallery.made['카페'], ['coffee']);
    expect(gallery.made['26나고야']!.toSet(), trip.toSet());
    expect(m.phoneGaps, isEmpty);
    // 반대로, 종류별 앨범에 먼저 넣었어도 여행 앨범을 만들면 여행으로 옮긴다.
    expect(await m.makeAlbums([(name: '카페', ids: trip)]), 0, reason: '옮길 사진이 없으면 묻지 않는다');
  });

  test('사진 속 글자, 앨범, 여행 이름으로 찾고, 지우면 글자도 지워진다', () async {
    analyzer = FakeAnalyzer({...files});
    final trip = visit('n', nagoya, DateTime(2026, 6, 1), 2);
    final m = await open();
    expect(m.search('인증번호'), isEmpty);
    await m.scan(ScanRange.all);
    expect(m.search('인증 번호'), ['otp'], reason: '띄어쓰기는 상관없다');
    expect(m.search('482913'), ['otp']);
    expect(m.search('인증번호 없는말'), isEmpty);
    expect(m.search('나고야').toSet(), trip.toSet());
    expect(m.search('나고야 카페').toSet(), trip.toSet());
    expect(m.search('동물').toSet(), {'cat1', 'cat2'});
    expect(m.search('나고ㅇ'), m.search('나고'), reason: '치는 중인 낱자');
    expect(m.search(' '), isEmpty);
    expect((await open()).search('482913'), ['otp']);

    final texts = File('${dir.path}/private/texts.jsonl');
    expect(texts.readAsStringSync(), contains('482913'));
    await m.trash(['otp']);
    expect(m.search('482913'), isEmpty);
    await m.refresh();
    expect(texts.readAsStringSync(), isNot(contains('482913')));
    await m.restore({'otp'});
    expect(m.search('482913'), ['otp']);
    expect((await open()).search('482913'), ['otp']);
  });

  test('한 장씩 내린 결정은 다시 켜도 이어지고, 남기기로 한 사진은 삭제 후보에서 빠진다', () async {
    final m = await open();
    await m.scan(ScanRange.all);
    expect(m.unseen, hasLength(6));
    await m.judge('movie', Verdict.seen);
    await m.judge('otp', Verdict.keep);
    await m.judge('blurry', Verdict.toss);
    await m.judge('blurry', Verdict.seen);
    expect(m.junk[JunkReason.code], isNull);
    final again = await open();
    expect(
      again.unseen,
      ['coffee', 'cat1', 'cat2']..sort(
        (a, b) =>
            again.items.indexWhere((p) => p.id == a) - again.items.indexWhere((p) => p.id == b),
      ),
    );
    expect(again.tossed, ['blurry'], reason: '그냥 넘겨도 앞서 내린 결정은 그대로다');
    expect(gallery.trashCalls, isEmpty, reason: '모으기만 하고 지우지 않는다');
    final gone = (await again.trash(again.tossed)).ids;
    expect(again.tossed, isEmpty);
    await again.restore(gone);
    expect(again.tossed, isEmpty, reason: '되돌린 사진은 남기기로 바뀐다');
  });

  test('여행이 아니라고 한 곳은 다시 켜도 빠져 있고, 되돌릴 수 있다', () async {
    analyzer = FakeAnalyzer({...files});
    visit('n', nagoya, DateTime(2026, 6, 1), 2);
    visit('p', paris, DateTime(2026, 9, 1), 2);
    final m = await open();
    await m.scan(ScanRange.all);
    await m.renameTrip('26나고야', '나고야 출장');
    final place = await m.markNotTrip('나고야 출장');
    expect(place.name, '나고야');
    expect(m.trips.map((t) => t.name), ['26파리']);
    final again = await open();
    expect(again.trips.map((t) => t.name), ['26파리']);
    await again.allowTrip(again.notTrips.single);
    expect(again.trips.map((t) => t.name), ['26파리', '26나고야']);
  });
}
