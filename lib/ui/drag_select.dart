import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'photo_grid.dart';
import 'pinch.dart';
import 'style.dart';

/// 고르는 중에 손가락을 옆으로 끌면 지나간 사진이 이어서 선택된다(아이폰 사진 앱과 같은 방식).
///
/// 옆으로 끌기 시작한 뒤에는 위아래로 움직여 여러 줄을 한꺼번에 고르고, 화면 끝에 닿으면
/// 목록이 저절로 넘어간다. 처음부터 위아래로 움직이면 그냥 넘기기다. 이미 고른 사진에서
/// 시작하면 반대로 선택이 풀리고, 손가락을 되돌리면 지나온 만큼 원래대로 돌아간다.
///
/// 두 손가락으로 벌리거나 오므리면 사진 칸의 크기가 바뀐다.
class DragSelect extends StatefulWidget {
  const DragSelect({
    super.key,
    required this.ids,
    required this.enabled,
    this.library = false,
    required this.child,
  });

  /// 화면에 놓인 순서.
  final List<String> ids;
  final bool enabled;

  /// 보관함인지. 칸 크기를 보관함과 그 밖의 화면에서 따로 정한다.
  final bool library;
  final Widget child;

  @override
  State<DragSelect> createState() => _DragSelectState();
}

class _DragSelectState extends State<DragSelect> {
  static const _edge = 72.0;

  /// 끌기 시작할 때의 순서. 정리 중에는 끄는 사이에도 목록이 늘어난다.
  var _ids = const <String>[];
  var _order = const <String, int>{};
  var _before = const <String>{};
  int? _from, _to;
  var _on = true;
  Offset? _finger;
  ScrollPosition? _scroll;
  Timer? _ticker;

  RenderBox get _box => context.findRenderObject()! as RenderBox;

  @override
  void dispose() {
    _ticker?.cancel();
    super.dispose();
  }

  void _start(DragStartDetails d) {
    _ids = widget.ids;
    _order = {for (final (i, id) in _ids.indexed) id: i};
    _before = {...ModelScope.read(context).marked};
    _from = _to = null;
    _finger = _box.globalToLocal(d.globalPosition);
    _scroll = _findScroll(context as Element);
    _ticker = Timer.periodic(const Duration(milliseconds: 16), (_) => _tick());
    _reach();
  }

  void _move(DragUpdateDetails d) {
    _finger = _box.globalToLocal(d.globalPosition);
    _reach();
  }

  void _stop() {
    _ticker?.cancel();
    _ticker = null;
    _finger = null;
    _scroll = null;
  }

  static ScrollPosition? _findScroll(Element root) {
    ScrollPosition? found;
    void visit(Element e) {
      if (found != null) return;
      if (e case StatefulElement(state: final ScrollableState s)
          when axisDirectionToAxis(s.axisDirection) == Axis.vertical) {
        found = s.position;
        return;
      }
      e.visitChildren(visit);
    }

    root.visitChildren(visit);
    return found;
  }

  /// 손가락이 위아래 끝에 있으면 목록을 넘긴다. 끝에 가까울수록 빠르다.
  void _tick() {
    final finger = _finger, scroll = _scroll;
    if (finger == null || scroll == null || !mounted) return;
    _reach();
    final pad = MediaQuery.paddingOf(context);
    final above = pad.top + _edge - finger.dy;
    final below = finger.dy - (_box.size.height - pad.bottom - _edge);
    final speed = above > 0 ? -above : (below > 0 ? below : 0);
    if (speed == 0) return;
    final step = (speed / _edge).clamp(-1.5, 1.5) * 14;
    final to = scroll.pixels + (scroll.axisDirection == AxisDirection.down ? step : -step);
    scroll.jumpTo(to.clamp(scroll.minScrollExtent, scroll.maxScrollExtent));
  }

  /// 손가락 아래 사진까지 선택을 잇는다.
  void _reach() {
    final at = _photoAt(_finger!);
    if (at == null || at == _to) return;
    final m = ModelScope.read(context);
    if (_from == null) {
      _from = at;
      _on = !_before.contains(_ids[at]);
    }
    _to = at;
    final (a, b) = _from! <= at ? (_from!, at) : (at, _from!);
    final range = _ids.getRange(a, b + 1);
    m.remark(_on ? {..._before, ...range} : _before.difference(range.toSet()));
    HapticFeedback.selectionClick();
  }

  int? _photoAt(Offset at) => switch (_spotAt(at)) {
    (_, final spot)? => _order[spot.id],
    null => null,
  };

  (RenderObject, PhotoSpot)? _spotAt(Offset at) {
    final size = _box.size;
    final hit = BoxHitTestResult();
    _box.hitTest(
      hit,
      position: Offset(at.dx.clamp(0, size.width - 1), at.dy.clamp(0, size.height - 1)),
    );
    for (final e in hit.path) {
      if (e.target case final RenderMetaData box) {
        if (box.metaData case final PhotoSpot spot) return (box, spot);
      }
    }
    return null;
  }

  /// 벌리기 시작할 때 손가락 아래에 있던 사진과, 그 칸에서 손가락이 닿은 높이(0~1).
  ({RenderSliverGrid grid, int index, double into})? _held;

  SliverGridGeometry _cell(RenderSliverGrid grid, int index, [SliverGridDelegate? cells]) =>
      (cells ?? grid.gridDelegate).getLayout(grid.constraints).getGeometryForChildIndex(index);

  /// 칸 크기를 바꾼다. 처음 손가락 아래에 있던 사진이 그 높이에 남도록 목록을 옮긴다.
  bool _resize(int by, Offset at) {
    final m = ModelScope.read(context);
    final columns = m.nextColumns(by, library: widget.library);
    if (columns == null) return false;
    final finger = _box.globalToLocal(at);
    if (_findScroll(context as Element) case final scroll?) {
      final down = scroll.axisDirection == AxisDirection.down;
      final far = down ? finger.dy : _box.size.height - finger.dy;
      if (_held case final held? when !held.grid.attached) _held = null;
      _held ??= _hold(finger, scroll.pixels + far);
      if (_held case (:final grid, :final index, :final into)) {
        double goal(SliverGridGeometry g, [PhotoCells? cells]) =>
            _lead(grid, cells) + g.scrollOffset + into * g.mainAxisExtent - far;
        // 먼저 어림한 자리에 그리고, 앞쪽 묶음의 길이까지 바뀐 뒤 정확히 맞춘다.
        final cells = PhotoCells(columns);
        scroll.correctBy(goal(_cell(grid, index, cells), cells) - scroll.pixels);
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (!mounted || !grid.attached || !scroll.hasContentDimensions) return;
          scroll.jumpTo(
            goal(_cell(grid, index)).clamp(scroll.minScrollExtent, scroll.maxScrollExtent),
          );
        });
      }
    }
    return m.resizePhotos(by, library: widget.library);
  }

  ({RenderSliverGrid grid, int index, double into})? _hold(Offset finger, double from) {
    final (box, spot) = _spotAt(finger) ?? (null, null);
    RenderObject? up = box;
    while (up != null && up is! RenderSliverGrid) {
      up = up.parent;
    }
    if (up is! RenderSliverGrid) return null;
    final cell = _cell(up, spot!.index);
    final into = (from - _lead(up) - cell.scrollOffset) / cell.mainAxisExtent;
    return (grid: up, index: spot.index, into: into);
  }

  /// 목록 처음부터 [grid]의 첫 사진까지의 길이. [cells]를 주면 앞쪽 격자가 그렇게 바뀐 뒤의 길이를 어림한다.
  static double _lead(RenderSliver grid, [PhotoCells? cells]) {
    var length = 0.0;
    RenderObject child = grid;
    while (true) {
      final parent = child.parent;
      if (parent is RenderSliver) {
        length += parent.childScrollOffset(child) ?? 0;
        child = parent;
      } else if (parent is RenderViewport) {
        for (
          var s = parent.childBefore(child as RenderSliver);
          s != null;
          s = parent.childBefore(s)
        ) {
          length += s.geometry!.scrollExtent + (cells == null ? 0 : _growth(s, cells));
        }
        return length;
      } else {
        return length;
      }
    }
  }

  /// [sliver] 안의 격자가 [cells]로 바뀌며 길어지는 만큼(마지막 줄은 다 찼다고 본다).
  static double _growth(RenderObject sliver, PhotoCells cells) {
    if (sliver is! RenderSliverGrid) {
      var sum = 0.0;
      if (sliver is RenderSliver) sliver.visitChildren((c) => sum += _growth(c, cells));
      return sum;
    }
    final now = sliver.gridDelegate, width = sliver.constraints.crossAxisExtent;
    final long = sliver.geometry!.scrollExtent;
    if (now is! PhotoCells || long == 0) return 0;
    final across = PhotoCells.across(width, now.columns);
    final cell = now.getLayout(sliver.constraints).getGeometryForChildIndex(0).mainAxisExtent;
    final rows = ((long + PhotoCells.gap) / (cell + PhotoCells.gap)).round();
    return cells.getLayout(sliver.constraints).computeMaxScrollOffset(rows * across) - long;
  }

  @override
  Widget build(BuildContext context) => RawGestureDetector(
    gestures: {
      if (widget.enabled)
        _Sideways: GestureRecognizerFactoryWithHandlers<_Sideways>(
          _Sideways.new,
          (r) => r
            // 뒤로 가기로 쓰는 화면 왼쪽 끝은 비워 둔다.
            ..left = Navigator.of(context).canPop() ? 20 : 0
            // 인식될 때가 아니라 처음 닿은 사진부터 고른다.
            ..dragStartBehavior = DragStartBehavior.down
            ..onStart = _start
            ..onUpdate = _move
            ..onEnd = ((_) => _stop())
            ..onCancel = _stop,
        ),
    },
    child: Pinch(onStart: () => _held = null, onStep: _resize, child: widget.child),
  );
}

class _Sideways extends HorizontalDragGestureRecognizer {
  double left = 0;

  @override
  bool isPointerAllowed(PointerEvent event) =>
      event.position.dx >= left && super.isPointerAllowed(event);
}

/// 끌어서 고를 때 손가락 아래 사진을 알아보는 표시.
class PhotoSpot {
  const PhotoSpot(this.id, this.index);

  final String id;

  /// 격자 안에서의 순서.
  final int index;
}

/// 화면에 보이는 사진을 모두 고르거나 푼다.
class SelectAll extends StatelessWidget {
  const SelectAll(this.ids, {super.key});

  final List<String> ids;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (ids.isEmpty) return const SizedBox.shrink();
    final all = m.marked.containsAll(ids);
    return TextButton(
      onPressed: () => all ? m.unmark(ids) : m.mark(ids),
      child: Text(all ? tr('선택 해제') : tr('모두 선택')),
    );
  }
}
