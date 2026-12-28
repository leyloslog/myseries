import 'dart:async';
import 'dart:math';
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../data/tidy_model.dart';
import 'scan.dart';
import 'show_layout.dart';
import 'style.dart';

const _white = Color(0xFFFFFFFF);
const _gray = Color(0xFF98989F);

/// 장면 순서. 모든 숫자와 묶음·폴더는 실제 분석 결과다.
enum _Scene { cloud, grid, read, folders }

/// 정리하는 동안 보여주는 전체 화면 애니메이션.
class ScanShow extends StatefulWidget {
  const ScanShow({super.key, required this.range});

  final ScanRange range;

  static Future<void> open(BuildContext context, ScanRange range) => Navigator.of(context).push(
    PageRouteBuilder<void>(
      transitionDuration: const Duration(milliseconds: 500),
      reverseTransitionDuration: const Duration(milliseconds: 500),
      pageBuilder: (_, _, _) => ScanShow(range: range),
      transitionsBuilder: (_, a, _, child) => FadeTransition(opacity: a, child: child),
    ),
  );

  @override
  State<ScanShow> createState() => _ScanShowState();
}

class _ScanShowState extends State<ScanShow> with SingleTickerProviderStateMixin {
  /// 화면에 띄우는 조각 수의 한계. 사진이 더 많으면 고르게 골라 보여준다.
  static const _most = 2400;

  late final TidyModel _model;
  late final List<String> _ids;
  late final Map<String, int> _index;
  late final int _total;
  late final _Stage _stage;
  late final Ticker _ticker;
  final _callouts = Random(3);
  var _nextCallout = 0.0;
  var _analyzed = false;
  var _closing = false;

  @override
  void initState() {
    super.initState();
    _model = ModelScope.read(context);
    final queue = _model.pendingItems(widget.range);
    _total = queue.length;
    final step = max(1.0, queue.length / _most);
    _ids = [for (var i = 0.0; i < queue.length; i += step) queue[i.floor()].id];
    _index = {for (final (i, id) in _ids.indexed) id: i};
    _stage = _Stage(_ids.length);
    _ticker = createTicker((t) {
      _stage.time.value = t.inMicroseconds / 1e6;
      if (_stage.scene == _Scene.read) _callOut();
    })..start();
    unawaited(_loadTiles());
    WidgetsBinding.instance.addPostFrameCallback((_) => _play());
  }

  @override
  void dispose() {
    _ticker.dispose();
    _stage.dispose();
    super.dispose();
  }

  // ---- 진행 ----

  Future<void> _play() async {
    final scan = scanAwake(_model, widget.range);
    await _wait(1500);
    _go(_Scene.grid);
    await _wait(1100);
    _go(_Scene.read);
    await Future.wait([scan, _wait(900)]);
    if (!mounted || _closing) return;
    final folders = _folders();
    if (folders.isEmpty) return _close();
    setState(() => _analyzed = true);
    _stage.folders = folders;
    _go(_Scene.folders);
    await _wait(3000);
    _close();
  }

  Future<void> _wait(int ms) => Future<void>.delayed(Duration(milliseconds: ms));

  void _go(_Scene scene) {
    if (!mounted || _closing) return;
    setState(() => _stage.enter(scene));
  }

  /// 분석 중에 닫으면 분석은 정리 탭에서 이어진다.
  void _close() {
    if (_closing || !mounted) return;
    _closing = true;
    Navigator.of(context).pop();
  }

  /// 여행과 종류별 묶음. 많은 순서.
  List<(String, int, List<int>)> _folders() {
    final all = [
      for (final f in _model.folders)
        if ([for (final id in f.ids) ?_index[id]] case final tiles when tiles.isNotEmpty)
          // 일부만 조각으로 띄웠으면 실제 장수에 맞춰 센다.
          (f.name, (tiles.length * _total / _ids.length).round(), tiles),
    ]..sort((a, b) => b.$2.compareTo(a.$2));
    // 한 화면에 이름을 읽을 수 있을 만큼만 둔다.
    const most = 13;
    if (all.length <= most) return all;
    final rest = all.sublist(most - 1);
    return [
      ...all.take(most - 1),
      ('그 외', rest.fold(0, (n, f) => n + f.$2), [for (final f in rest) ...f.$3]),
    ];
  }

  // ---- 그림 준비 ----

  Future<ui.Image?> _decode(String id, int from, {int? to}) async {
    try {
      final bytes = await _model.thumbnail(id, from);
      if (bytes == null) return null;
      final codec = await ui.instantiateImageCodec(bytes, targetWidth: to);
      final image = (await codec.getNextFrame()).image;
      codec.dispose();
      return image;
    } catch (_) {
      return null;
    }
  }

  Future<void> _loadTiles() async {
    const batch = 16;
    for (var i = 0; i < _ids.length && mounted && !_closing; i += batch) {
      final part = _ids.sublist(i, min(i + batch, _ids.length));
      final images = await Future.wait(part.map((id) => _decode(id, 128, to: 64)));
      if (!mounted) {
        for (final image in images) {
          image?.dispose();
        }
        return;
      }
      _stage.paintTiles(i, images);
    }
  }

  void _callOut() {
    final now = _stage.time.value;
    if (now < _nextCallout) return;
    _nextCallout = now + 0.32;
    // 방금 읽은 사진 가운데 하나를 짚어 어떻게 읽었는지 보여준다.
    for (var n = 0; n < 12; n++) {
      final i = _callouts.nextInt(_ids.length), id = _ids[i];
      final c = _model.categoryOf(id);
      _stage.known[i] = c == null ? 0 : 1;
      if (c == null || _stage.calls.any((e) => e.tile == i)) continue;
      _stage.calls.add(_Call(i, c.label, size(_model.bytesOf(id)), now));
      break;
    }
    for (final (i, id) in _ids.indexed) {
      if (_model.analysis(id) != null) _stage.known[i] = 1;
    }
  }

  // ---- 화면 ----

  (String, String) _words(double t) {
    final s = _stage, m = _model;
    final p = Curves.easeOutCubic.transform((s.elapsed / 1.4).clamp(0, 1));
    return switch (s.scene) {
      _Scene.cloud => ('${count((_total * p).round())}장', '사진 불러오는 중'),
      _Scene.grid => ('${count(_total)}장', '사진 불러오는 중'),
      _Scene.read => ('내용 읽는 중', '${count(m.scanning ? m.scanDone : _total)} / ${count(_total)}장'),
      _Scene.folders => (
        '앨범으로 나누는 중',
        '${count((_total * s.arrived).round())} / ${count(_total)}장',
      ),
    };
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (popped, _) {
      if (!popped) _close();
    },
    child: AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: Theme(
        data: buildTheme(Brightness.dark),
        child: Scaffold(
          body: Stack(
            fit: StackFit.expand,
            children: [
              ExcludeSemantics(
                child: RepaintBoundary(
                  child: CustomPaint(painter: _ShowPainter(_stage, MediaQuery.paddingOf(context))),
                ),
              ),
              SafeArea(
                child: MediaQuery.withClampedTextScaling(maxScaleFactor: 1.3, child: _caption()),
              ),
            ],
          ),
        ),
      ),
    ),
  );

  Widget _caption() => Stack(
    children: [
      Padding(
        padding: const EdgeInsets.only(top: 44),
        child: Align(
          alignment: Alignment.topCenter,
          child: ValueListenableBuilder(
            valueListenable: _stage.time,
            builder: (_, t, _) {
              final (title, sub) = _words(t);
              return Opacity(
                opacity: (_stage.elapsed / 0.35).clamp(0, 1),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(title, style: sectionTitle.copyWith(fontSize: 26, color: _white)),
                    const SizedBox(height: 4),
                    Text(
                      sub,
                      style: const TextStyle(
                        fontSize: 14,
                        color: _gray,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
        ),
      ),
      Align(
        alignment: Alignment.topRight,
        child: Padding(
          padding: const EdgeInsets.only(right: 8),
          child: TextButton(
            onPressed: _close,
            child: Text(_analyzed ? '건너뛰기' : '작게 보기', style: const TextStyle(color: _gray)),
          ),
        ),
      ),
    ],
  );
}

/// 짚어 보여주는 사진 하나.
class _Call {
  const _Call(this.tile, this.label, this.size, this.born);

  static const life = 1.7;

  final int tile;
  final String label, size;
  final double born;
}

/// 조각 그림과 장면 상태.
class _Stage {
  _Stage(this.n)
    : now = Tiles(n),
      from = Tiles(n),
      to = Tiles(n),
      known = Uint8List(n),
      delay = Float32List(n) {
    final r = Random(11);
    seed = List.generate(5, (_) => Float32List.fromList(List.generate(n, (_) => r.nextDouble())));
    for (var i = 0; i < n; i += pageTiles) {
      pages.add(_blankPage());
    }
  }

  static const pageCols = 16, pageTiles = pageCols * pageCols, cell = 48;

  final int n;
  final time = ValueNotifier<double>(0);
  final Tiles now, from, to;
  final Uint8List known;
  final Float32List delay;
  late final List<Float32List> seed;

  /// 작은 사진 256장씩을 한 이미지에 모아 한 번에 그린다.
  final pages = <ui.Image>[];

  _Scene scene = _Scene.cloud;
  double since = 0;
  double get elapsed => time.value - since;

  /// 새 장면이 시작돼 자리를 다시 잡아야 하는지.
  bool stale = true;

  /// 제자리에 도착한 조각의 비율.
  double arrived = 0;

  final calls = <_Call>[];
  List<(String, int, List<int>)> folders = const [];
  List<FolderSpot> spots = const [];

  void enter(_Scene next) {
    from.copyFrom(now);
    scene = next;
    since = time.value;
    arrived = 0;
    stale = true;
    if (next != _Scene.read) calls.clear();
  }

  static ui.Image _blankPage() {
    final recorder = ui.PictureRecorder();
    Canvas(recorder).drawRect(
      Rect.fromLTWH(0, 0, pageCols * cell.toDouble(), pageCols * cell.toDouble()),
      Paint()..color = const Color(0xFF3A3A3C),
    );
    return _finish(recorder);
  }

  static ui.Image _finish(ui.PictureRecorder recorder) {
    final picture = recorder.endRecording();
    final image = picture.toImageSync(pageCols * cell, pageCols * cell);
    picture.dispose();
    return image;
  }

  static Rect slot(int i) => Rect.fromLTWH(
    (i % pageTiles % pageCols * cell).toDouble(),
    (i % pageTiles ~/ pageCols * cell).toDouble(),
    cell.toDouble(),
    cell.toDouble(),
  );

  /// [first]번 조각부터 차례로 사진을 채운다. 한 번에 받는 묶음은 한 쪽을 넘지 않는다.
  void paintTiles(int first, List<ui.Image?> images) {
    final page = first ~/ pageTiles;
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder)..drawImage(pages[page], Offset.zero, Paint());
    for (final (k, image) in images.indexed) {
      if (image == null) continue;
      final side = min(image.width, image.height).toDouble();
      canvas.drawImageRect(
        image,
        Rect.fromCenter(
          center: Offset(image.width / 2, image.height / 2),
          width: side,
          height: side,
        ),
        slot(first + k),
        Paint()..filterQuality = FilterQuality.medium,
      );
      image.dispose();
    }
    final old = pages[page];
    pages[page] = _finish(recorder);
    WidgetsBinding.instance.addPostFrameCallback((_) => old.dispose());
  }

  void dispose() {
    time.dispose();
    for (final page in pages) {
      page.dispose();
    }
  }
}

class _ShowPainter extends CustomPainter {
  _ShowPainter(this.s, this.inset) : super(repaint: s.time);

  final _Stage s;
  final EdgeInsets inset;

  static final _texts = <(String, double, bool, int), TextPainter>{};

  @override
  bool shouldRepaint(_ShowPainter old) => true;

  @override
  void paint(Canvas canvas, Size size) {
    final area = Rect.fromLTRB(
      16,
      inset.top + 128,
      size.width - 16,
      size.height - inset.bottom - 28,
    );
    if (area.height < 60 || s.n == 0) return;
    if (s.stale) {
      s.stale = false;
      _aim(area);
    }
    _move(area);
    _drawTiles(canvas);
    switch (s.scene) {
      case _Scene.read:
        _drawSweep(canvas, area);
        _drawCalls(canvas, size);
      case _Scene.folders:
        _drawLabels(canvas);
      case _:
    }
  }

  // ---- 자리 잡기 ----

  void _aim(Rect area) {
    final all = [for (var i = 0; i < s.n; i++) i];
    final to = s.to..copyFrom(s.from);
    switch (s.scene) {
      case _Scene.cloud:
        break;
      case _Scene.grid || _Scene.read:
        final light = s.scene == _Scene.read ? 0.2 : 1.0;
        placeGrid(to, all, area, fitCell(s.n, area.size), center: true, light: light);
        final far = area.size.longestSide / 2;
        for (var i = 0; i < s.n; i++) {
          final d = (Offset(to.x[i], to.y[i]) - area.center).distance / far;
          s.delay[i] = d.clamp(0, 1) * (s.scene == _Scene.grid ? 0.75 : 0.25);
        }
      case _Scene.folders:
        final (spots, cell) = placeFolders(s.folders, area);
        s.spots = spots;
        for (var i = 0; i < s.n; i++) {
          to.b[i] = 0;
          s.delay[i] = 0;
        }
        for (final spot in s.spots) {
          placeGrid(to, spot.tiles, spot.body, cell);
          // 아래 줄부터 쌓이는 느낌이 나게 뒤쪽 사진이 먼저 간다.
          for (final (k, i) in spot.tiles.indexed) {
            s.delay[i] = 0.2 + 1.2 * (0.6 * k / spot.tiles.length + 0.4 * s.seed[0][i]);
          }
        }
    }
  }

  void _move(Rect area) {
    final t = s.time.value, e = s.elapsed;
    final now = s.now, from = s.from, to = s.to;
    final base = fitCell(s.n, area.size, most: 40) * 0.95;
    final cloudy = s.scene == _Scene.cloud, flying = s.scene == _Scene.folders;
    final span = flying ? 0.9 : 0.7;
    var landed = 0;
    for (var i = 0; i < s.n; i++) {
      final a = s.seed[0][i], b = s.seed[1][i], c = s.seed[2][i];
      var x0 = from.x[i], y0 = from.y[i], s0 = from.s[i], b0 = from.b[i];
      if (cloudy || s.scene == _Scene.grid) {
        // 안쪽일수록 빨리 도는 납작한 구름. 앞뒤 거리는 크기와 밝기로 나타낸다.
        final r = sqrt(a), angle = b * 2 * pi + t * (0.75 - 0.4 * r);
        final z = (sin(angle) * r + sin(c * 2 * pi + t * 0.7) * 0.5) / 1.5;
        x0 = area.center.dx + cos(angle) * r * area.width * 0.66;
        y0 = area.center.dy + sin(angle) * r * area.height * 0.3 + (c - 0.5) * area.height * 0.22;
        final seen = ((t * 1.8 - a * 1.6) / 0.5).clamp(0.0, 1.0);
        s0 = base * (0.95 + 0.4 * z) * (0.4 + 0.6 * seen);
        b0 = (0.62 + 0.38 * z) * seen;
      }
      if (cloudy) {
        now.x[i] = x0;
        now.y[i] = y0;
        now.s[i] = s0;
        now.b[i] = b0;
        continue;
      }
      final raw = ((e - s.delay[i]) / span).clamp(0.0, 1.0);
      if (raw >= 1) landed++;
      // 차례를 기다리는 조각은 어두워져 날아가는 조각과 이름이 잘 보인다.
      if (flying && to.b[i] > 0) b0 = min(b0, ui.lerpDouble(1, 0.2, (e / 0.4).clamp(0, 1))!);
      final p = Curves.easeInOutCubic.transform(raw);
      // 날아가는 동안에는 살짝 휘고 커진다.
      final lift = flying && to.b[i] > 0 ? sin(raw * pi) : 0.0;
      now.x[i] = x0 + (to.x[i] - x0) * p + lift * (b - 0.5) * 120;
      now.y[i] = y0 + (to.y[i] - y0) * p + lift * (c - 0.7) * 90;
      now.s[i] = (s0 + (to.s[i] - s0) * p) * (1 + lift * 0.5);
      now.b[i] = b0 + (to.b[i] - b0) * p + lift * 0.2;
    }
    s.arrived = landed / s.n;

    if (s.scene == _Scene.read) {
      // 읽은 사진은 조금 밝아지고, 빛이 지나는 자리는 환해진다.
      final bar = _bar(area);
      for (var i = 0; i < s.n; i++) {
        final near = 1 - ((now.x[i] - bar).abs() / 30).clamp(0.0, 1.0);
        now.b[i] = max(now.b[i] + (s.known[i] == 1 ? 0.25 : 0), near);
      }
    }
  }

  double _bar(Rect area) {
    // 왼쪽 끝에서 오른쪽 끝까지 갔다가 되돌아온다.
    final p = (s.elapsed / 1.7) % 2;
    return area.left + Curves.easeInOut.transform(p < 1 ? p : 2 - p) * area.width;
  }

  // ---- 그리기 ----

  void _drawTiles(Canvas canvas) {
    final now = s.now;
    final paint = Paint()..filterQuality = FilterQuality.medium;
    for (final (page, image) in s.pages.indexed) {
      final first = page * _Stage.pageTiles, end = min(s.n, first + _Stage.pageTiles);
      final moves = Float32List((end - first) * 4), rects = Float32List((end - first) * 4);
      final colors = Int32List(end - first);
      var k = 0;
      for (var i = first; i < end; i++) {
        final light = now.b[i].clamp(0.0, 1.0);
        if (light < 0.01) continue;
        final scale = now.s[i] / _Stage.cell, half = now.s[i] / 2;
        moves[k * 4] = scale;
        moves[k * 4 + 2] = now.x[i] - half;
        moves[k * 4 + 3] = now.y[i] - half;
        final r = _Stage.slot(i);
        // 옆 칸 그림이 번져 들어오지 않게 조금 안쪽을 쓴다.
        rects[k * 4] = r.left + 0.5;
        rects[k * 4 + 1] = r.top + 0.5;
        rects[k * 4 + 2] = r.right - 0.5;
        rects[k * 4 + 3] = r.bottom - 0.5;
        // 배경이 검정이라 투명도가 곧 밝기다.
        final a = (light * 255).round();
        colors[k] = Color.fromARGB(a, 255, 255, 255).toARGB32();
        k++;
      }
      if (k == 0) continue;
      canvas.drawRawAtlas(
        image,
        Float32List.sublistView(moves, 0, k * 4),
        Float32List.sublistView(rects, 0, k * 4),
        Int32List.sublistView(colors, 0, k),
        BlendMode.modulate,
        null,
        paint,
      );
    }
  }

  void _drawSweep(Canvas canvas, Rect area) {
    final x = _bar(area);
    final glow = Rect.fromLTRB(x - 34, area.top - 10, x + 34, area.bottom + 10);
    canvas.drawRect(
      glow,
      Paint()
        ..shader = const LinearGradient(
          colors: [Color(0x00FFFFFF), Color(0x59FFFFFF), Color(0x00FFFFFF)],
        ).createShader(glow),
    );
    canvas.drawRect(
      Rect.fromLTRB(x - 0.75, glow.top, x + 0.75, glow.bottom),
      Paint()..color = _white,
    );
  }

  void _drawCalls(Canvas canvas, Size size) {
    final t = s.time.value;
    s.calls.removeWhere((c) => t - c.born > _Call.life);
    for (final c in s.calls) {
      final age = (t - c.born) / _Call.life;
      final show = (min(age / 0.15, (1 - age) / 0.25)).clamp(0.0, 1.0);
      const side = 40.0;
      final name = _text(c.label, 13, bold: true), bytes = _text(c.size, 11, color: _gray);
      final wide = side + 20 + max(name.width, bytes.width);
      final left = (s.now.x[c.tile] - side / 2).clamp(12.0, max(12.0, size.width - wide - 12));
      final top = s.now.y[c.tile] - side / 2;
      final box = Rect.fromLTWH(left.toDouble(), top, wide, side);
      canvas.saveLayer(box.inflate(6), Paint()..color = Color.fromRGBO(255, 255, 255, show));
      canvas.drawRRect(
        RRect.fromRectAndRadius(box.inflate(4), const Radius.circular(12)),
        Paint()..color = const Color(0xF01C1C1E),
      );
      canvas.clipRRect(RRect.fromRectAndRadius(box.inflate(4), const Radius.circular(12)));
      canvas.drawImageRect(
        s.pages[c.tile ~/ _Stage.pageTiles],
        _Stage.slot(c.tile),
        Rect.fromLTWH(box.left, box.top, side, side),
        Paint()..filterQuality = FilterQuality.medium,
      );
      name.paint(canvas, Offset(box.left + side + 10, box.top + 3));
      bytes.paint(canvas, Offset(box.left + side + 10, box.top + 21));
      canvas.restore();
    }
  }

  void _drawLabels(Canvas canvas) {
    if (s.elapsed < 0.2) return;
    for (final spot in s.spots) {
      var landed = 0;
      for (final i in spot.tiles) {
        if (s.elapsed - s.delay[i] >= 0.9) landed++;
      }
      final n = (spot.total * landed / spot.tiles.length).round();
      final number = _text(count(n), 13, color: _gray);
      final label = _text(spot.label, 13, bold: true, width: spot.area.width - number.width - 6);
      label.paint(canvas, spot.area.topLeft);
      number.paint(canvas, Offset(spot.area.left + label.width + 6, spot.area.top));
    }
  }

  TextPainter _text(
    String text,
    double size, {
    bool bold = false,
    Color color = _white,
    double width = double.infinity,
  }) {
    if (_texts.length > 300) {
      for (final p in _texts.values) {
        p.dispose();
      }
      _texts.clear();
    }
    return _texts[(text, size, bold, color.toARGB32())] ??= TextPainter(
      text: TextSpan(
        text: text,
        style: TextStyle(
          fontFamily: 'Pretendard',
          fontSize: size,
          fontWeight: bold ? FontWeight.w600 : FontWeight.w400,
          color: color,
        ),
      ),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      ellipsis: '…',
    )..layout(maxWidth: max(20, width));
  }
}
