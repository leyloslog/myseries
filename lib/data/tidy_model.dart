import 'dart:async';

import 'package:flutter/foundation.dart';

import '../core/classifier.dart';
import '../core/duplicates.dart';
import '../core/history.dart';
import '../core/models.dart';
import '../core/trips.dart';
import 'gallery.dart';
import 'store.dart';

enum ScanRange {
  recent('최근 300장'),
  thisYear('올해 사진'),
  all('전체');

  const ScanRange(this.label);
  final String label;
}

class TrashResult {
  const TrashResult(this.ids, this.bytes);
  final Set<String> ids;

  /// 용량을 모르면 null.
  final int? bytes;
}

List<Trip> _findTrips((List<Spot>, Cities) input) => findTrips(input.$1, input.$2);

/// 앱 전체 상태. 화면은 이것만 보고 그린다.
class TidyModel extends ChangeNotifier {
  TidyModel({
    required this.gallery,
    required this.analyzer,
    required this.store,
    Future<Cities> Function()? cities,
    DateTime Function()? now,
  }) : _now = now ?? DateTime.now,
       _loadCities = cities;

  final Gallery gallery;
  final Analyzer analyzer;
  final Store store;
  final DateTime Function() _now;
  final Future<Cities> Function()? _loadCities;
  Cities? _cities;

  GalleryAccess? access;
  bool loading = true;

  /// 최신순.
  List<PhotoItem> items = [];
  Map<String, PhotoItem> _byId = {};
  Map<String, Analysis> _analyses = {};
  Map<String, PhotoCategory> _moved = {};
  Set<String> _kept = {};
  List<DuplicateGroup> _groups = [];
  List<Trip> _trips = [];

  /// 정리·삭제·되돌리기·앨범 만들기 기록. 최신순.
  List<HistoryEntry> history = [];

  /// 지울 목록. 시스템 확인 창을 통과하기 전에는 아무것도 지우지 않는다.
  final marked = <String>{};

  /// 정리할 때 전체 화면 애니메이션을 보여줄지. 끄면 진행 막대만 나온다.
  bool animate = true;

  Future<void> setAnimate(bool on) async {
    animate = on;
    notifyListeners();
    await store.saveAnimate(on);
  }

  bool scanning = false;
  bool _stop = false;
  int scanDone = 0;
  int scanTotal = 0;

  // ---- 불러오기 ----

  Future<void> start() async {
    access = await gallery.requestAccess();
    if (access != GalleryAccess.denied) {
      _analyses = await store.loadAnalyses();
      final (moved, kept) = await store.loadChoices();
      _moved = moved;
      _kept = kept;
      animate = await store.loadAnimate();
      history = (await store.loadHistory()).reversed.toList();
      await _reload();
    }
    loading = false;
    notifyListeners();
  }

  /// 시스템 삭제·복구 창이 떠 있는 동안. 창이 닫히며 생기는 복귀 이벤트와
  /// 삭제 결과 처리가 겹치지 않게 한다.
  bool _asking = false;

  /// 다른 앱에서 사진을 찍거나 지우고 돌아왔을 때 목록을 맞춘다.
  Future<void> refresh() async {
    if (loading || scanning || _asking || access == GalleryAccess.denied) return;
    await _reload();
    notifyListeners();
  }

  /// 이번에 지운 사진의 분석 기록. 되돌리면 다시 분석하지 않고 그대로 쓴다.
  final _trashed = <String, Analysis>{};

  Future<void> _reload() async {
    items = await gallery.load();
    _byId = {for (final p in items) p.id: p};
    marked.removeWhere((id) => !_byId.containsKey(id));
    // 일부 사진만 허용한 상태에서는 안 보이는 사진이 지워진 게 아니므로 기록을 남긴다.
    if (access == GalleryAccess.full) {
      final before = _analyses.length;
      _analyses.removeWhere((id, _) => !_byId.containsKey(id));
      if (_analyses.length != before) {
        // 분석 중에도 삭제·복구를 할 수 있어 파일 쓰기가 겹치지 않게 줄을 세운다.
        _writes = _writes.then((_) => store.rewrite([..._analyses.values]));
        await _writes;
      }
    }
    await _regroup();
  }

  // ---- 분석 ----

  List<PhotoItem> _inRange(ScanRange r) => switch (r) {
    ScanRange.recent => items.take(300).toList(),
    ScanRange.thisYear => items.where((p) => p.createdAt.year == _now().year).toList(),
    ScanRange.all => items,
  };

  bool _isAnalyzed(PhotoItem p) => _analyses[p.id]?.isFreshFor(p) ?? false;

  int countIn(ScanRange r) => _inRange(r).length;
  List<PhotoItem> pendingItems(ScanRange r) => _inRange(r).where((p) => !_isAnalyzed(p)).toList();
  int pendingIn(ScanRange r) => _inRange(r).where((p) => !_isAnalyzed(p)).length;

  Future<void> scan(ScanRange range) async {
    if (scanning) return;
    final queue = pendingItems(range);
    scanning = true;
    _stop = false;
    scanDone = 0;
    scanTotal = queue.length;
    notifyListeners();

    var next = 0;
    final sinceNotice = Stopwatch()..start();
    final began = _now();
    final unsaved = <Analysis>[];
    Future<void> flush() async {
      if (unsaved.isEmpty) return;
      final batch = [...unsaved];
      unsaved.clear();
      _writes = _writes.then((_) => store.append(batch));
      await _writes;
    }

    Future<void> worker() async {
      while (!_stop && next < queue.length) {
        final p = queue[next++];
        final a = await _analyze(p);
        if (a != null) {
          _analyses[p.id] = a;
          unsaved.add(a);
        }
        scanDone++;
        // 사진마다 화면을 다시 그리면 느려져서 가끔만 알린다.
        if (sinceNotice.elapsedMilliseconds >= 200) {
          sinceNotice.reset();
          notifyListeners();
        }
        if (unsaved.length >= 50) await flush();
      }
    }

    try {
      await Future.wait([for (var i = 0; i < 3; i++) worker()]);
      await flush();
      await _regroup();
    } finally {
      scanning = false;
      if (scanDone > 0) {
        await _log(
          HistoryEntry(
            at: began,
            deed: Deed.scan,
            photos: scanDone,
            seconds: _now().difference(began).inSeconds,
            stopped: scanDone < scanTotal,
          ),
        );
      }
      notifyListeners();
    }
  }

  Future<void> _log(HistoryEntry e) async {
    history = [e, ...history];
    try {
      await store.addHistory(e);
    } catch (error) {
      debugPrint('기록 저장 실패: $error');
    }
  }

  Future<void> _writes = Future.value();

  void stopScan() => _stop = true;

  /// 한 장이 실패해도 전체 정리는 계속한다. 실패한 사진은 저장하지 않아
  /// 다음 번에 다시 시도한다.
  Future<Analysis?> _analyze(PhotoItem p) async {
    try {
      final bytes = await gallery.bytesOf(p.id);
      final signals = p.isVideo ? const Signals() : await analyzer.read(p);
      if (!p.isVideo && signals.metrics == null) return null;
      final place = p.isScreenshot ? null : await gallery.placeOf(p.id);
      return classify(p, signals, bytes: bytes, place: place);
    } catch (e) {
      debugPrint('분석 실패 ${p.id}: $e');
      return null;
    }
  }

  Future<void> _regroup() async {
    final input = [
      for (final p in items)
        if (_analyses[p.id] case final a?) (p, a),
    ];
    _groups = input.length < 500 ? findDuplicates(input) : await compute(findDuplicates, input);
    final spots = <Spot>[
      for (final (p, a) in input)
        if (a.place case (final lat, final lng)) (id: p.id, at: p.createdAt, lat: lat, lng: lng),
    ];
    if (spots.isEmpty || _loadCities == null) {
      _trips = [];
    } else {
      final cities = _cities ??= await _loadCities();
      _trips = await compute(_findTrips, (spots, cities));
    }
  }

  // ---- 결과 ----

  bool get hasResults => items.any((p) => _analyses.containsKey(p.id));
  PhotoItem? item(String id) => _byId[id];
  Analysis? analysis(String id) => _analyses[id];
  int bytesOf(String id) => _analyses[id]?.bytes ?? 0;

  /// 아직 분석하지 않아 용량을 모르는 사진이 섞여 있으면 null.
  int? knownBytes(Iterable<String> ids) =>
      ids.every(_analyses.containsKey) ? bytesOfAll(ids) : null;
  int bytesOfAll(Iterable<String> ids) => ids.fold(0, (s, id) => s + bytesOf(id));

  int get analyzedCount => items.where((p) => _analyses.containsKey(p.id)).length;

  PhotoCategory? categoryOf(String id) => _moved[id] ?? _analyses[id]?.category;

  /// 앨범을 직접 바꾼 사진은 그 앨범의 기본 갈래로 본다.
  SubKind? kindOf(String id) {
    final c = categoryOf(id), kind = _analyses[id]?.kind;
    if (kind?.parent == c) return kind;
    return switch (c) {
      PhotoCategory.food => SubKind.meal,
      PhotoCategory.screenshot => SubKind.other,
      _ => null,
    };
  }

  /// 여행별 사진. 최근 여행부터.
  List<Trip> get trips => [
    for (final t in _trips)
      if (t.keepOnly(_byId.containsKey) case final alive when alive.ids.isNotEmpty) alive,
  ];

  /// 화면에 보이는 큰 묶음(여행, 종류)을 한 사진이 한 곳에만 들어가게 나눈 것. 여행이 먼저다.
  List<Album> get folders => _exclusive([
    for (final t in trips) (name: t.name, ids: t.ids),
    for (final e in categories.entries) (name: e.key.label, ids: e.value),
  ]);

  /// 휴대폰 갤러리에 만들 수 있는 앨범 전부.
  List<Album> get albums => [
    for (final t in trips) (name: t.name, ids: t.ids),
    for (final e in categories.entries)
      if (SubKind.values.any((k) => k.parent == e.key))
        for (final k in SubKind.values)
          if (inCategory(e.key, kind: k) case final ids when ids.isNotEmpty)
            (name: k.albumName, ids: ids),
    for (final e in categories.entries)
      if (!SubKind.values.any((k) => k.parent == e.key)) (name: e.key.label, ids: e.value),
  ];

  static List<Album> _exclusive(List<Album> albums) {
    final used = <String>{};
    return [
      for (final a in albums)
        if (a.ids.where(used.add).toList() case final ids when ids.isNotEmpty)
          (name: a.name, ids: ids),
    ];
  }

  /// [picked]를 휴대폰 갤러리의 진짜 앨범으로 만든다. 넣은 사진 수를 돌려준다.
  Future<int> makeAlbums(List<Album> picked) async {
    if (_asking) return 0;
    _asking = true;
    // 파일이 옮겨지는 기기에서는 한 사진이 한 앨범에만 들어갈 수 있다.
    final albums = gallery.albumsMoveFiles ? _exclusive(picked) : picked;
    final int n;
    try {
      n = await gallery.makeAlbums(albums);
    } finally {
      _asking = false;
    }
    if (n > 0) {
      await _log(HistoryEntry(at: _now(), deed: Deed.albums, photos: n, albums: albums.length));
      notifyListeners();
    }
    return n;
  }

  /// 용량이 큰 순서. 남기기로 한 것은 뺀다.
  List<String> large({required bool video}) => [
    for (final p in items)
      if (p.isVideo == video &&
          !_kept.contains(p.id) &&
          bytesOf(p.id) >= (video ? largeVideo : largePhoto))
        p.id,
  ]..sort((a, b) => bytesOf(b).compareTo(bytesOf(a)));

  static const largePhoto = 10 << 20;
  static const largeVideo = 50 << 20;

  List<String> inCategory(PhotoCategory c, {SubKind? kind}) {
    final ids = [
      for (final p in items)
        if (categoryOf(p.id) == c && (kind == null || kindOf(p.id) == kind)) p.id,
    ];
    if (c == PhotoCategory.video) {
      ids.sort((a, b) => bytesOf(b).compareTo(bytesOf(a)));
    }
    return ids;
  }

  Map<PhotoCategory, List<String>> get categories {
    final out = {for (final c in PhotoCategory.values) c: <String>[]};
    for (final p in items) {
      final c = categoryOf(p.id);
      if (c != null) out[c]!.add(p.id);
    }
    return out..removeWhere((_, ids) => ids.isEmpty);
  }

  /// 내가 "남기기"를 누른 사진은 빼고 보여준다.
  List<DuplicateGroup> get duplicates => [
    for (final g in _groups)
      if (_byId.containsKey(g.keep))
        if ({
              for (final e in g.extras.entries)
                if (_byId.containsKey(e.key) && !_kept.contains(e.key)) e.key: e.value,
            }
            case final extras when extras.isNotEmpty)
          DuplicateGroup(keep: g.keep, extras: extras),
  ];

  Map<JunkReason, List<String>> get junk {
    final out = <JunkReason, List<String>>{};
    for (final p in items) {
      final reason = _analyses[p.id]?.junk;
      if (reason == null || p.isFavorite || _kept.contains(p.id)) continue;
      if (!isJunkDue(p, reason, _now())) continue;
      (out[reason] ??= []).add(p.id);
    }
    return out;
  }

  // ---- 내 선택 ----

  void toggle(String id) {
    if (!marked.remove(id)) marked.add(id);
    notifyListeners();
  }

  void mark(Iterable<String> ids) {
    marked.addAll(ids);
    notifyListeners();
  }

  void unmark(Iterable<String> ids) {
    marked.removeAll(ids.toList());
    notifyListeners();
  }

  Future<void> move(String id, PhotoCategory to) async {
    _moved[id] = to;
    notifyListeners();
    await store.saveChoices(_moved, _kept);
  }

  /// 앞으로 중복·삭제 후보로 내지 않는다.
  Future<void> keep(Iterable<String> ids) async {
    _kept.addAll(ids);
    marked.removeAll(ids.toList());
    notifyListeners();
    await store.saveChoices(_moved, _kept);
  }

  /// 지울 목록에 비슷한 사진이 한 장도 남지 않고 전부 들어간 묶음 수.
  int get fullyMarkedGroups => _groups.where((g) {
    final alive = g.ids.where(_byId.containsKey);
    return alive.length > 1 && alive.every(marked.contains);
  }).length;

  // ---- 삭제 ----

  /// [ids]를 휴지통으로 보낸다. 실제로 지워진 것만 목록에서 뺀다.
  Future<TrashResult> trash(List<String> ids) async {
    if (_asking) return const TrashResult({}, 0);
    _asking = true;
    final Set<String> gone;
    try {
      gone = await gallery.trash(ids);
    } finally {
      _asking = false;
    }
    final result = TrashResult(gone, knownBytes(gone));
    if (gone.isNotEmpty) {
      for (final id in gone) {
        if (_analyses[id] case final a?) _trashed[id] = a;
      }
      items = [
        for (final p in items)
          if (!gone.contains(p.id)) p,
      ];
      gone.forEach(_byId.remove);
      marked.removeAll(gone);
      await _log(
        HistoryEntry(at: _now(), deed: Deed.trash, photos: gone.length, bytes: result.bytes),
      );
      // 남긴 한 장이 지워졌을 수 있으니 묶음을 다시 계산한다.
      await _regroup();
      notifyListeners();
    }
    return result;
  }

  Future<int> restore(Set<String> ids) async {
    if (_asking) return 0;
    _asking = true;
    final Set<String> back;
    try {
      back = await gallery.restore(ids.toList());
    } finally {
      _asking = false;
    }
    if (back.isNotEmpty) {
      final known = [for (final id in back) ?_trashed.remove(id)];
      for (final a in known) {
        _analyses[a.id] = a;
      }
      _writes = _writes.then((_) => store.append(known));
      await _writes;
      await _log(HistoryEntry(at: _now(), deed: Deed.restore, photos: back.length));
      await _reload();
      notifyListeners();
    }
    return back.length;
  }

  Future<Uint8List?> thumbnail(String id, int size) => gallery.thumbnail(id, size);

  @override
  void dispose() {
    analyzer.close();
    super.dispose();
  }
}
