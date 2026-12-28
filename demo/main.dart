import 'dart:convert';
import 'dart:js_interop';
import 'dart:js_interop_unsafe';
import 'dart:typed_data';

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:photo_tidy/core/album_book.dart';
import 'package:photo_tidy/core/history.dart';
import 'package:photo_tidy/core/models.dart';
import 'package:photo_tidy/core/trips.dart';
import 'package:photo_tidy/data/gallery.dart';
import 'package:photo_tidy/data/store.dart';
import 'package:photo_tidy/data/tidy_model.dart';
import 'package:photo_tidy/ui/app.dart';
import 'package:photo_tidy/ui/style.dart';

/// 브라우저에서 앱을 만져보는 체험판. 화면·분류 규칙·중복 판정은 앱과 같은 코드이고,
/// 갤러리와 AI가 읽은 라벨만 미리 준비한 예시다. 빌드: tool/build_demo.sh
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final list = jsonDecode(await rootBundle.loadString('demo/photos.json')) as List;
  final samples = {
    for (final j in list.cast<Map<String, Object?>>()) j['id']! as String: _Sample(j),
  };

  final cities = Cities.parse(await rootBundle.loadString('assets/cities.tsv'));

  final navigator = GlobalKey<NavigatorState>();
  final model = TidyModel(
    gallery: _DemoGallery(samples, navigator),
    analyzer: _DemoAnalyzer(samples),
    store: _MemoryStore(),
    cities: () async => cities,
  );
  runApp(
    _Phone(
      child: TidyApp(model: model, navigatorKey: navigator),
    ),
  );
  await model.start();
}

/// 휴대폰 틀 안에서 볼 때 상태 표시줄, 다이내믹 아일랜드, 홈 막대 자리를 실제처럼 비워 둔다.
/// 휴대폰 브라우저에서 열면 진짜 상태 표시줄이 있으므로 그리지 않는다.
class _Phone extends StatelessWidget {
  const _Phone({required this.child});

  final Widget child;

  static bool get _framed =>
      globalContext.callMethod<JSBoolean?>('inPhoneFrame'.toJS)?.toDart ?? false;

  @override
  Widget build(BuildContext context) {
    final media = MediaQuery.of(context);
    if (!_framed) return child;
    const inset = EdgeInsets.only(top: 59, bottom: 34);
    final ink = media.platformBrightness == Brightness.dark ? Colors.white : Colors.black;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Stack(
        children: [
          MediaQuery(
            data: media.copyWith(padding: inset, viewPadding: inset),
            child: child,
          ),
          Positioned.fill(
            child: IgnorePointer(
              child: ExcludeSemantics(
                child: Stack(
                  alignment: Alignment.topCenter,
                  children: [
                    Positioned(
                      top: 11,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Colors.black,
                          borderRadius: BorderRadius.circular(19),
                          border: Border.all(color: const Color(0xFF1C1C1E)),
                        ),
                        child: const SizedBox(width: 122, height: 36),
                      ),
                    ),
                    Positioned(
                      left: 46,
                      top: 18,
                      child: Text(
                        '9:41',
                        style: TextStyle(
                          fontFamily: 'Pretendard',
                          fontSize: 17,
                          height: 1.3,
                          fontWeight: FontWeight.w600,
                          color: ink,
                        ),
                      ),
                    ),
                    Positioned(
                      right: 40,
                      top: 21,
                      child: Icon(CupertinoIcons.battery_full, size: 26, color: ink),
                    ),
                    Positioned(
                      bottom: 8,
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: ink,
                          borderRadius: BorderRadius.circular(3),
                        ),
                        child: const SizedBox(width: 139, height: 5),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Sample {
  _Sample(Map<String, Object?> j)
    : data = base64Decode(j['data']! as String),
      bytes = j['bytes']! as int,
      signals = Signals(
        labels: (j['labels'] as Map<String, Object?>? ?? {}).map(
          (k, v) => MapEntry(k, (v! as num).toDouble()),
        ),
        faceCount: j['faces'] as int? ?? 0,
        largestFace: (j['face'] as num? ?? 0).toDouble(),
        text: j['text'] as String? ?? '',
        metrics: _metrics(j['m']! as Map<String, Object?>),
      ),
      place = switch (j['at']) {
        [final num lat, final num lng] => (lat.toDouble(), lng.toDouble()),
        _ => null,
      },
      item = _item(j);

  static ImageMetrics _metrics(Map<String, Object?> j) => ImageMetrics(
    hash: Uint32List.fromList((j['h']! as List).cast<int>()),
    color: j['rgb']! as int,
    sharpness: (j['sh']! as num).toDouble(),
    contrast: (j['ct']! as num).toDouble(),
    highlight: (j['hl']! as num).toDouble(),
  );

  static PhotoItem _item(Map<String, Object?> j) {
    final at = DateTime.now().subtract(Duration(minutes: j['ago']! as int));
    return PhotoItem(
      id: j['id']! as String,
      createdAt: at,
      modifiedAt: at,
      width: j['w']! as int,
      height: j['h']! as int,
      isVideo: j['video'] == true,
      isScreenshot: j['shot'] == true,
      duration: Duration(seconds: j['seconds'] as int? ?? 0),
    );
  }

  final Uint8List data;
  final int bytes;
  final Signals signals;
  final (double, double)? place;
  final PhotoItem item;
}

class _DemoGallery implements Gallery {
  _DemoGallery(this._samples, this._navigator) : _present = {..._samples.keys};

  final Map<String, _Sample> _samples;
  final GlobalKey<NavigatorState> _navigator;
  final Set<String> _present;

  @override
  Future<GalleryAccess> requestAccess() async => GalleryAccess.full;
  @override
  Future<void> openSettings() async {}
  @override
  Future<List<PhotoItem>> load() async =>
      [for (final id in _present) _samples[id]!.item]
        ..sort((a, b) => b.createdAt.compareTo(a.createdAt));
  @override
  Future<Uint8List?> thumbnail(String id, int size) async => _samples[id]?.data;
  @override
  Future<int> bytesOf(String id) async => _samples[id]?.bytes ?? 0;
  @override
  Future<(double, double)?> placeOf(String id) async => _samples[id]?.place;

  @override
  bool get albumsMoveFiles => false;

  @override
  Future<int> makeAlbums(List<Album> albums) async {
    final n = {for (final a in albums) ...a.ids}.length;
    final names = albums.take(3).map((a) => '‘${a.name}’').join(', ');
    final more = albums.length > 3 ? ' 등 ${albums.length}개' : '';
    return await _ask('$names$more 앨범을\n사진 앱에 만들까요?', yes: '만들기', note: '체험판이라 실제로 만들지는 않아요.')
        ? n
        : 0;
  }

  @override
  Future<Set<String>> trash(List<String> ids) async {
    if (!await _ask('사진 ${ids.length}장을 휴지통으로\n이동하도록 허용할까요?')) return {};
    _present.removeAll(ids);
    return ids.toSet();
  }

  @override
  bool get canRestore => true;

  @override
  Future<Set<String>> restore(List<String> ids) async {
    if (!await _ask('사진 ${ids.length}장을 휴지통에서\n꺼내도록 허용할까요?')) return {};
    _present.addAll(ids);
    return ids.toSet();
  }

  /// 실제 앱에서는 이 자리에 휴대폰의 시스템 확인 창이 뜬다.
  Future<bool> _ask(
    String text, {
    String yes = '허용',
    String note = '실제 앱에서는 휴대폰이 띄우는 확인 창이에요.',
  }) async =>
      await showDialog<bool>(
        context: _navigator.currentContext!,
        builder: (context) => AlertDialog(
          backgroundColor: Theme.of(context).bottomSheetTheme.backgroundColor,
          surfaceTintColor: Colors.transparent,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
          title: Text(text, style: body.copyWith(fontWeight: FontWeight.w600)),
          content: Text(note, style: TextStyle(fontSize: 13, height: 1.4, color: context.dim)),
          actions: [
            TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('취소')),
            TextButton(onPressed: () => Navigator.pop(context, true), child: Text(yes)),
          ],
        ),
      ) ??
      false;
}

class _DemoAnalyzer implements Analyzer {
  _DemoAnalyzer(this._samples);

  final Map<String, _Sample> _samples;

  @override
  Future<Signals> read(PhotoItem item) async {
    // 휴대폰에서 한 장을 읽는 데 걸리는 시간을 흉내 낸다.
    await Future<void>.delayed(const Duration(milliseconds: 40));
    return _samples[item.id]!.signals;
  }

  @override
  Future<void> close() async {}
}

class _MemoryStore implements Store {
  @override
  Future<Map<String, Analysis>> loadAnalyses() async => {};
  @override
  Future<List<HistoryEntry>> loadHistory() async => [];
  @override
  Future<void> addHistory(HistoryEntry e) async {}
  @override
  Future<void> append(List<Analysis> items) async {}
  @override
  Future<void> rewrite(Iterable<Analysis> items) async {}
  @override
  Future<(Map<String, PhotoCategory>, Set<String>)> loadChoices() async =>
      (<String, PhotoCategory>{}, <String>{});
  @override
  Future<Map<String, String>> loadTexts() async => {};
  @override
  Future<void> appendTexts(Map<String, String> texts) async {}
  @override
  Future<void> rewriteTexts(Map<String, String> texts) async {}
  @override
  Future<Map<String, Verdict>> loadVerdicts() async => {};
  @override
  Future<void> addVerdict(String id, Verdict v) async {}
  @override
  Future<AlbumBook> loadBook() async => AlbumBook();
  @override
  Future<void> saveBook(AlbumBook book) async {}
  @override
  Future<void> saveChoices(Map<String, PhotoCategory> moved, Set<String> kept) async {}
}
