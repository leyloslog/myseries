import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/photo_screen.dart';
import 'package:photo_tidy/ui/swipe_screen.dart';
import 'package:photo_tidy/ui/thumb.dart';
import 'package:video_player_platform_interface/video_player_platform_interface.dart';

import 'fakes.dart';

/// 10초짜리 동영상을 재생하는 척한다.
class _Player extends VideoPlayerPlatform {
  final log = <String>[];
  final uris = <String?>[];
  final _events = <int, StreamController<VideoEvent>>{};
  var at = Duration.zero;
  final broken = <String>{};

  @override
  Future<void> init() async {}
  @override
  Future<int?> createWithOptions(VideoCreationOptions options) async {
    final uri = options.dataSource.uri!, n = uris.length;
    uris.add(uri);
    final events = _events[n] = StreamController<VideoEvent>();
    if (broken.remove(uri)) {
      events.addError(PlatformException(code: 'VideoError', message: '열 수 없음'));
    } else {
      events.add(
        VideoEvent(
          eventType: VideoEventType.initialized,
          duration: const Duration(seconds: 10),
          size: const Size(1080, 1920),
        ),
      );
    }
    return n;
  }

  @override
  Stream<VideoEvent> videoEventsFor(int playerId) => _events[playerId]!.stream;
  @override
  Future<void> dispose(int playerId) async => log.add('dispose');
  @override
  Future<void> play(int playerId) async => log.add('play');
  @override
  Future<void> pause(int playerId) async => log.add('pause');
  @override
  Future<void> seekTo(int playerId, Duration position) async => at = position;
  @override
  Future<Duration> getPosition(int playerId) async => at;
  @override
  Future<void> setLooping(int playerId, bool looping) async {}
  @override
  Future<void> setVolume(int playerId, double volume) async {}
  @override
  Future<void> setPlaybackSpeed(int playerId, double speed) async {}
  @override
  Future<void> setPreventsDisplaySleepDuringVideoPlayback(int playerId, bool prevents) async {}
  @override
  Widget buildViewWithOptions(VideoViewOptions options) => const ColoredBox(color: Colors.teal);
}

void main() {
  late Directory dir;
  late FakeGallery gallery;
  late TidyModel m;
  late _Player player;

  setUp(() {
    ThumbCache.clear();
    VideoPlayerPlatform.instance = player = _Player();
    dir = Directory.systemTemp.createTempSync('video');
    gallery = FakeGallery(
      [
        photo('v2', minute: 30, video: true),
        photo('v1', minute: 20, video: true),
        photo('p', minute: 10),
      ],
      {'v1': 'cat', 'v2': 'bike', 'p': 'coffee'},
    );
    m = TidyModel(
      gallery: gallery,
      analyzer: FakeAnalyzer(gallery.files),
      store: Store(dir),
      now: () => now,
    );
  });
  tearDown(() => dir.deleteSync(recursive: true));

  Future<void> settle(WidgetTester t) async {
    for (var i = 0; i < 6; i++) {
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
    await t.runAsync(() => m.scan(ScanRange.all));
    await settle(t);
    unawaited(nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => screen)));
    await settle(t);
  }

  final play = find.byWidgetPredicate((w) => w is Semantics && w.properties.label == '재생');
  const middle = Offset(195, 400);
  Future<void> tap(WidgetTester t) async {
    await t.tapAt(middle);
    await settle(t);
  }

  testWidgets('크게 보기: 누르면 재생, 다시 누르면 멈춤, 넘기면 꺼진다', (t) async {
    await open(t, const PhotoScreen('v2', ['v2', 'v1', 'p']));
    expect(play, findsOneWidget);
    expect(find.textContaining('동영상 · 동영상'), findsNothing);
    expect(player.uris, isEmpty, reason: '누르기 전에는 소리도 내려받기도 없다');
    await tap(t);
    expect(player.uris, ['file:///v2.mov']);
    expect(player.log.last, 'play');
    expect(play, findsNothing);
    expect(find.text('0:10'), findsOneWidget);
    await tap(t);
    expect(player.log.last, 'pause');
    expect(play, findsOneWidget);
    await tap(t);
    expect(player.uris, hasLength(1), reason: '이어서 재생');

    await t.flingFrom(middle, const Offset(-300, 0), 1500);
    await settle(t);
    expect(player.log.last, 'dispose');
    expect(gallery.closed, 1);
    expect(player.uris, hasLength(1), reason: '다음 동영상은 저절로 켜지지 않는다');
    await t.flingFrom(middle, const Offset(-300, 0), 1500);
    await settle(t);
    expect(play, findsNothing, reason: '사진에는 재생 단추가 없다');
  });

  testWidgets('막대를 끌면 그 자리로 가고, 옆 사진으로 넘어가지 않는다', (t) async {
    await open(t, const PhotoScreen('v2', ['v2', 'v1', 'p']));
    await tap(t);
    final bar = t.getRect(find.byType(Slider));
    await t.dragFrom(bar.centerLeft + const Offset(14, 0), Offset(bar.width / 2 - 14, 0));
    await settle(t);
    expect(player.at.inMilliseconds, closeTo(5000, 700));
    expect(player.uris, hasLength(1));
    expect(player.log, isNot(contains('dispose')));
    expect(player.log.last, 'play', reason: '막대를 만져도 멈추지 않는다');
  });

  testWidgets('재생하는 동영상도 위로 밀면 지울 사진에 들어가고 꺼진다', (t) async {
    await open(t, const SwipeScreen());
    expect(play, findsOneWidget);
    await tap(t);
    expect(player.log.last, 'play');
    await t.dragFrom(middle, const Offset(0, -300));
    await settle(t);
    await settle(t);
    expect(m.verdictOf('v2'), Verdict.toss);
    expect(player.log.last, 'dispose');
  });

  testWidgets('크게 보기에서도 재생 중에 위로 밀면 지울 사진에 들어가고 다음으로 넘어간다', (t) async {
    await open(t, const PhotoScreen('v2', ['v2', 'v1', 'p']));
    await tap(t);
    await t.dragFrom(middle, const Offset(0, -300));
    await settle(t);
    await settle(t);
    expect(m.tossed, ['v2']);
    expect(player.log.last, 'dispose');
    expect(find.text('지울 사진 1장 확인'), findsOneWidget);
  });

  testWidgets('확인 화면이 위에 뜨거나 앱을 나가면 멈춘다', (t) async {
    await open(t, const PhotoScreen('v2', ['v2', 'v1', 'p']));
    await tap(t);
    unawaited(nav.currentState!.push(MaterialPageRoute<void>(builder: (_) => const Scaffold())));
    await settle(t);
    expect(player.log.last, 'pause');
    nav.currentState!.pop();
    await settle(t);
    expect(player.log.last, 'pause');
    await tap(t);
    expect(player.log.last, 'play');
    for (final s in [
      AppLifecycleState.inactive,
      AppLifecycleState.hidden,
      AppLifecycleState.paused,
    ]) {
      t.binding.handleAppLifecycleStateChanged(s);
    }
    expect(player.log.last, 'pause');
    for (final s in [
      AppLifecycleState.hidden,
      AppLifecycleState.inactive,
      AppLifecycleState.resumed,
    ]) {
      t.binding.handleAppLifecycleStateChanged(s);
    }
    await settle(t);
  });

  testWidgets('원본을 바로 못 열면 복사본으로 열고, 그래도 안 되면 알리고 다시 해 볼 수 있다', (t) async {
    gallery.onlyCopy.add('v2');
    await open(t, const PhotoScreen('v2', ['v2', 'v1', 'p']));
    await tap(t);
    expect(gallery.opened, [('v2', false), ('v2', true)]);
    expect(player.log.last, 'play');

    nav.currentState!.pop();
    await settle(t);
    await open(t, const PhotoScreen('v1', ['v2', 'v1', 'p']));
    gallery.onlyCopy.clear();
    gallery.opened.clear();
    player.broken.add('file:///v1.mov');
    player.log.clear();
    await tap(t);
    expect(gallery.opened, [('v1', false), ('v1', true)]);
    expect(player.log, contains('play'), reason: '원본을 여는 데 실패해도 복사본으로 다시 연다');
  });

  testWidgets('끝내 못 여는 동영상은 알려 준다', (t) async {
    await open(t, const PhotoScreen('v2', ['v2']));
    player.broken.addAll(['file:///v2.mov']);
    gallery.onlyCopy.add('v2');
    await tap(t);
    expect(find.text('이 동영상은 재생할 수 없어요'), findsOneWidget);
    await tap(t);
    expect(player.log.last, 'play');
    expect(find.text('이 동영상은 재생할 수 없어요'), findsNothing);
  });
}
