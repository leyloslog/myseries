import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:flutter/gestures.dart' show DeviceGestureSettings;
import 'package:material_ui/material_ui.dart';

import '../core/album_book.dart';
import '../core/models.dart';
import 'flick.dart';
import 'style.dart';
import 'swipe_screen.dart' show reviewTossed;
import 'thumb.dart';

/// 크게 보기. 옆으로 넘기고, 위로 밀어 지울 사진에 모으고, 분류가 틀렸으면 앨범을 바꾼다.
/// 아래 버튼은 그 한 장을 바로 지운다.
class PhotoScreen extends StatefulWidget {
  const PhotoScreen(this.id, this.ids, {super.key, this.selecting = false});

  final String id;
  final List<String> ids;

  /// 고르는 중에 열었으면 지우기 대신 선택 버튼을 두고, 위로 밀어도 선택이 된다.
  final bool selecting;

  static void open(BuildContext context, String id, List<String> ids, {bool selecting = false}) =>
      Navigator.of(
        context,
      ).push(MaterialPageRoute<void>(builder: (_) => PhotoScreen(id, ids, selecting: selecting)));

  @override
  State<PhotoScreen> createState() => _PhotoScreenState();
}

class _PhotoScreenState extends State<PhotoScreen> with SingleTickerProviderStateMixin, Flick {
  late final _ids = [...widget.ids];
  late var _at = _ids.indexOf(widget.id);
  late final _pages = PageController(initialPage: _at);
  final _zoom = TransformationController();
  var _zoomed = false;
  var _busy = false;

  @override
  void initState() {
    super.initState();
    _zoom.addListener(() {
      // 확대한 동안에는 옆 사진으로 넘어가지 않게 한다.
      final zoomed = _zoom.value.getMaxScaleOnAxis() > 1.01;
      if (zoomed != _zoomed) setState(() => _zoomed = zoomed);
    });
  }

  @override
  void dispose() {
    _pages.dispose();
    _zoom.dispose();
    super.dispose();
  }

  Future<void> _move(String id) async {
    final m = ModelScope.read(context);
    final now = m.categoryOf(id);
    final to = await showModalBottomSheet<PhotoCategory>(
      context: context,
      isScrollControlled: true,
      builder: (context) => SafeArea(
        minimum: const EdgeInsets.symmetric(vertical: 12),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final c in PhotoCategory.values)
                if (c != PhotoCategory.video)
                  ListRow(
                    title: m.labelOf(c),
                    trailing: c == now ? CupertinoIcons.checkmark_alt : null,
                    onTap: () => Navigator.pop(context, c),
                    last: c == PhotoCategory.unsure,
                  ),
            ],
          ),
        ),
      ),
    );
    if (to != null && to != now) await m.move(id, to);
  }

  /// 시스템 확인 창이 한 번 더 묻는다.
  Future<void> _trash(String id) async {
    final m = ModelScope.read(context);
    final nav = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context)..clearSnackBars();
    setState(() => _busy = true);
    try {
      final gone = (await m.trash([id])).ids;
      if (gone.isEmpty) return;
      messenger.showSnackBar(
        SnackBar(
          persist: false,
          content: const Text('사진 1장을 삭제했어요'),
          action: m.gallery.canRestore
              ? SnackBarAction(
                  label: '되돌리기',
                  onPressed: () => m.restore(gone).catchError((Object e) {
                    debugPrint('복구 실패: $e');
                    return 0;
                  }),
                )
              : null,
        ),
      );
      if (!mounted) return;
      _zoom.value = Matrix4.identity();
      setState(() {
        _ids.remove(id);
        if (_at >= _ids.length) _at = _ids.length - 1;
      });
      if (_ids.isEmpty) nav.pop();
    } catch (e) {
      debugPrint('삭제 실패: $e');
      messenger.showSnackBar(const SnackBar(content: Text('지우지 못했어요. 잠시 뒤 다시 해 주세요.')));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  bool _picked(String id) {
    final m = ModelScope.read(context);
    return widget.selecting ? m.marked.contains(id) : m.verdictOf(id) == Verdict.toss;
  }

  void _pick(String id, bool on) {
    final m = ModelScope.read(context);
    if (!widget.selecting) {
      m.judge(id, on ? Verdict.toss : Verdict.keep);
    } else if (m.marked.contains(id) != on) {
      m.toggle(id);
    }
  }

  /// 위로 민 다음에 보일 사진. 뒤에 남은 사진이 없으면 앞쪽에서 찾는다.
  int? get _next {
    for (var i = _at + 1; i < _ids.length; i++) {
      if (!_picked(_ids[i])) return i;
    }
    for (var i = _at - 1; i >= 0; i--) {
      if (!_picked(_ids[i])) return i;
    }
    return null;
  }

  void _flickUp() {
    final next = _next;
    flyOut(
      up: true,
      then: () {
        _pick(_ids[_at], true);
        if (next != null) _pages.jumpToPage(next);
      },
    );
  }

  Future<void> _review() async {
    final id = _ids[_at];
    final nav = Navigator.of(context);
    await reviewTossed(context);
    if (!mounted) return;
    final m = ModelScope.read(context);
    final left = _ids.where((id) => m.item(id) != null).toList();
    if (left.isEmpty) return nav.pop();
    // 보던 사진이 지워졌으면 그 앞에 남은 사진에서 이어 본다.
    final before = _ids.take(_at).where((id) => m.item(id) != null).length;
    setState(() {
      _ids
        ..clear()
        ..addAll(left);
      final same = left.indexOf(id);
      _at = same >= 0 ? same : before.clamp(0, left.length - 1);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _pages.hasClients) _pages.jumpToPage(_at);
    });
  }

  Widget _photo(int i) => SizedBox.expand(
    child: PhotoThumb(_ids[i], key: ValueKey(_ids[i]), size: 1600, fit: BoxFit.contain),
  );

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final item = _at < 0 ? null : m.item(_ids[_at]);
    if (item == null) return Scaffold(appBar: AppBar());
    final id = item.id, d = item.createdAt, bytes = m.bytesOf(id);
    final marked = m.marked.contains(id), tossed = m.tossed.length;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 60,
        title: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Column(
            children: [
              Text('${d.year}년 ${d.month}월 ${d.day}일'),
              Text(
                [
                  switch (m.categoryOf(id)) {
                    final c? => m.labelOf(c),
                    null => '정리 전',
                  },
                  if (m.trips.where((t) => t.ids.contains(id)).firstOrNull case final t?) t.name,
                  if (item.isVideo) '동영상',
                  if (bytes > 0) size(bytes),
                ].join(' · '),
                style: note.copyWith(color: context.dim, fontWeight: FontWeight.w400),
              ),
            ],
          ),
        ),
      ),
      body: PageView.builder(
        controller: _pages,
        physics: _zoomed ? const NeverScrollableScrollPhysics() : null,
        itemCount: _ids.length,
        onPageChanged: (i) => setState(() {
          _at = i;
          _zoom.value = Matrix4.identity();
        }),
        itemBuilder: (_, i) {
          if (i != _at) return _photo(i);
          final picked = _picked(id);
          return flickable(
            // 확대한 동안에는 미는 것이 사진을 둘러보는 동작이다.
            enabled: !_zoomed && !_busy,
            // 확대하지 않았을 때 한 손가락 움직임은 넘기기와 밀기에 양보한다. 그러지 않으면
            // 빠르게 튕길 때 확대 기능이 먼저 가져가 아무 일도 일어나지 않는다.
            photo: MediaQuery(
              data: MediaQuery.of(context).copyWith(
                gestureSettings: _zoomed ? null : const DeviceGestureSettings(touchSlop: 1e6),
              ),
              child: InteractiveViewer(
                transformationController: _zoom,
                maxScale: 5,
                child: ColoredBox(color: context.paper, child: _photo(i)),
              ),
            ),
            behind: switch (_next) {
              final n? => _photo(n),
              null => null,
            },
            up: widget.selecting ? '선택' : '삭제',
            onUp: _flickUp,
            // 모아 둔 사진을 아래로 밀면 도로 뺀다.
            down: widget.selecting ? '선택 해제' : '남기기',
            onDown: picked ? () => flyOut(up: false, then: () => _pick(id, false)) : null,
            badge: !picked
                ? null
                : widget.selecting
                ? '선택됨'
                : '지울 사진',
          );
        },
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
        child: Row(
          children: [
            item.isVideo
                ? const SizedBox(width: 48)
                : ToolButton(CupertinoIcons.folder, '앨범 바꾸기', () => _move(id)),
            Expanded(
              child: tossed == 0 || widget.selecting
                  ? Text(
                      widget.selecting ? '위로 밀면 선택' : '위로 밀면 삭제',
                      textAlign: TextAlign.center,
                      style: note.copyWith(color: context.dim),
                    )
                  : TextButton(onPressed: _review, child: Text('지울 사진 ${count(tossed)}장 확인')),
            ),
            widget.selecting
                ? ToolButton(
                    marked ? CupertinoIcons.checkmark_circle_fill : CupertinoIcons.circle,
                    marked ? '선택 해제' : '선택',
                    () => m.toggle(id),
                  )
                : ToolButton(CupertinoIcons.trash, '삭제', _busy ? null : () => _trash(id)),
          ],
        ),
      ),
    );
  }
}
