import 'dart:io';

import 'package:flutter/widgets.dart' show AppLifecycleState, Navigator, WidgetsBinding;
import 'package:flutter/painting.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart' show Scaffold;
import 'package:path_provider/path_provider.dart';
import 'package:photo_manager/photo_manager.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/data/device_analyzer.dart';
import 'package:photo_tidy/data/device_gallery.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/reminder.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/scan.dart';
import 'package:video_player/video_player.dart';

/// 진짜 갤러리·진짜 ML Kit으로 돌린다. tool/e2e_android.sh 가 사진을 넣고,
/// 시스템 삭제 확인 창의 "허용"을 눌러 준다. 갤러리 사진을 지우므로
/// 개인 휴대폰에서 돌리지 않는다.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('실제 갤러리에서 분석하고, 지우고, 되돌린다', (t) async {
    const expected = 18;
    final dir = await (await getTemporaryDirectory()).createTemp('e2e');
    final gallery = DeviceGallery();
    final analyzer = DeviceAnalyzer(gallery);
    final model = TidyModel(
      gallery: gallery,
      analyzer: analyzer,
      store: Store(dir),
      cities: () async => Cities.parse(await rootBundle.loadString('assets/cities.tsv')),
    );
    await t.pumpWidget(TidyApp(model: model));
    await model.start();
    await t.pump();
    expect(model.access, GalleryAccess.full);
    expect(model.items, hasLength(expected));

    // 정리를 시작하고 앱을 나간다. 끝나면 스크립트가 앱을 다시 연다.
    AppLifecycleState? state() => WidgetsBinding.instance.lifecycleState;
    var away = false;
    final scan = scanAwake(model, ScanRange.all);
    await Future<void>.delayed(const Duration(seconds: 1));
    await SystemNavigator.pop();
    model.addListener(() => away |= state() == AppLifecycleState.paused && model.scanning);
    await scan;
    expect(away, isTrue, reason: '앱을 나간 동안에도 정리가 이어졌다');
    for (var i = 0; i < 90 && state() != AppLifecycleState.resumed; i++) {
      await Future<void>.delayed(const Duration(seconds: 1));
    }
    expect(state(), AppLifecycleState.resumed);
    await t.pump(const Duration(seconds: 1));

    final names = <String, String>{};
    for (final p in model.items) {
      final e = (await AssetEntity.fromId(p.id))!;
      names[p.id] = (await e.titleAsync).split('.').first;
      final a = model.analysis(p.id);
      // ignore: avoid_print
      print(
        'E2E ${names[p.id]}: ${a?.category.label} / ${a?.kind?.label} / '
        '${a?.junk?.label} / ${a?.bytes}B / 얼굴 ${a?.hasFace}',
      );
    }
    for (final p in model.items) {
      final s = await analyzer.read(p);
      final thumb = await decodeImageFromList((await gallery.thumbnail(p.id, 640))!);
      // ignore: avoid_print
      print(
        'E2E 신호 ${names[p.id]}: ${p.width}x${p.height} → ${thumb.width}x${thumb.height} '
        '얼굴 ${s.faceCount}(${s.largestFace.toStringAsFixed(3)}) ${s.labels} '
        '${s.text.replaceAll('\n', ' | ')}',
      );
    }
    String id(String name) => names.entries.firstWhere((e) => e.value == name).key;

    expect(model.analyzedCount, expected, reason: '모든 사진이 분석돼야 한다');
    expect(model.items.every((p) => model.bytesOf(p.id) > 0), isTrue);
    expect(model.categoryOf(id('cat')), PhotoCategory.pet);
    expect(model.categoryOf(id('coffee')), PhotoCategory.food);
    expect(model.analysis(id('portrait'))!.hasFace, isTrue);
    expect(model.categoryOf(id('receipt')), PhotoCategory.document);
    expect(model.analysis(id('otp'))!.kind, SubKind.code, reason: '한글 글자 인식');
    expect(model.analysis(id('chat_a'))!.kind, SubKind.chat);
    expect(model.junk[JunkReason.blurry], contains(id('bike_blurry')));
    expect(model.junk[JunkReason.dark], contains(id('dark')));
    final group = model.duplicates.firstWhere((g) => g.ids.contains(id('cat')));
    expect(group.keep, id('cat'));
    expect(group.extras.keys, [id('cat_small')]);

    // 진짜 동영상을 크게 열어 눌러 재생한다.
    final clip = id('clip');
    expect(model.item(clip)!.isVideo, isTrue);
    expect(model.categoryOf(clip), PhotoCategory.video);
    PhotoScreen.open(t.element(find.byType(Scaffold).first), clip, [clip]);
    await t.pumpAndSettle();
    await t.tapAt(t.getCenter(find.byType(PhotoScreen)));
    for (var i = 0; i < 40 && find.byType(VideoPlayer).evaluate().isEmpty; i++) {
      await t.pump(const Duration(milliseconds: 250));
    }
    final video = t.widget<VideoPlayer>(find.byType(VideoPlayer)).controller;
    for (var i = 0; i < 40 && video.value.position < const Duration(seconds: 1); i++) {
      await t.pump(const Duration(milliseconds: 250));
    }
    // ignore: avoid_print
    print('E2E 동영상: ${video.value}');
    expect(video.value.position, greaterThanOrEqualTo(const Duration(seconds: 1)));
    expect(video.value.duration.inSeconds, 5);
    expect(video.value.size, const Size(360, 640));
    Navigator.of(t.element(find.byType(PhotoScreen))).pop();
    await t.pumpAndSettle();

    // 시스템 확인 창 → 허용
    final target = {id('cat_small'), id('bike_blurry')};
    model.mark(target);
    final result = await model.trash(target.toList());
    expect(result.ids, target);

    // 앱의 기억이 아니라 갤러리에 다시 물어본다.
    final after = {for (final p in await DeviceGallery().load()) p.id};
    expect(after, hasLength(expected - 2));
    expect(after.intersection(target), isEmpty);

    // 시스템 확인 창 → 허용
    expect(await model.restore(target), 2);
    expect(await DeviceGallery().load(), hasLength(expected));

    // 여행 묶기와 진짜 앨범 만들기. 시스템 확인 창 → 허용
    final trip = {for (var i = 1; i <= 5; i++) id('trip_$i')};
    // 갤러리는 시간대가 없는 사진의 날짜를 비워 둔다. 넣은 날이 아니라 찍은 날이어야 한다.
    expect(model.item(id('trip_1'))!.createdAt, DateTime(2026, 1, 1, 10, 20));
    expect(model.item(id('trip_5'))!.createdAt, DateTime(2026, 1, 5, 14, 20));
    expect(
      model.items.map((p) => p.createdAt).toList(),
      model.items.map((p) => p.createdAt).toList()..sort((a, b) => b.compareTo(a)),
      reason: '찍은 순서',
    );
    expect(model.trips.single.name, '26나고야');
    expect(model.trips.single.ids.toSet(), trip);
    expect(model.analyzedCount, expected, reason: '되돌린 사진도 분류가 남는다');
    expect(await model.makeAlbums(model.albums), expected);
    await model.refresh();
    expect(model.items, hasLength(expected));
    expect(model.pendingIn(ScanRange.all), 0, reason: '옮겨도 다시 분석하지 않는다');
    expect(model.items.where((p) => p.isScreenshot), hasLength(3), reason: '옮겨도 스크린샷으로 안다');
    final paths = await PhotoManager.getAssetPathList(type: RequestType.common);
    final album = paths.firstWhere((p) => p.name == '26나고야');
    expect({for (final e in await album.getAssetListRange(start: 0, end: 99)) e.id}, trip);
    expect(model.history.map((e) => e.deed.name), ['albums', 'restore', 'trash', 'scan']);

    // 옮긴 사진은 휴대폰 앨범에 더할 것이 없고, 진짜로 읽은 글자로 찾을 수 있다.
    expect(model.phoneGaps, isEmpty);
    expect(model.search('인증번호'), [id('otp')]);
    expect(model.search('아메리카노'), [id('receipt')]);
    expect(model.search('나고야').toSet(), trip);

    // 새 사진 알림: 스크립트가 사진 세 장을 더 넣고 하루치 확인을 앞당겨 돌린다.
    await Reminder.sync(model, atLeast: 2);
    // 테스트의 print는 기기 로그에 남지 않으므로 파일로 알린다.
    final ready = File('${(await getApplicationSupportDirectory()).path}/e2e_ready');
    await ready.writeAsString('1');
    for (var i = 0; i < 90 && (await gallery.load()).length < expected + 3; i++) {
      await Future<void>.delayed(const Duration(seconds: 1));
    }
    expect(await gallery.load(), hasLength(expected + 3));
    await Future<void>.delayed(const Duration(seconds: 15)); // 스크립트가 알림을 확인하는 시간

    // ignore: avoid_print
    print('E2E 통과 (${Platform.operatingSystemVersion})');
  }, timeout: const Timeout(Duration(minutes: 8)));
}
