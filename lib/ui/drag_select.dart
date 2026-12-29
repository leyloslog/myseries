import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'style.dart';

/// 고르는 중에 손가락을 옆으로 끌면 지나간 사진이 이어서 선택된다(아이폰 사진 앱과 같은 방식).
///
/// 옆으로 끌기 시작한 뒤에는 위아래로 움직여 여러 줄을 한꺼번에 고르고, 화면 끝에 닿으면
/// 목록이 저절로 넘어간다. 처음부터 위아래로 움직이면 그냥 넘기기다. 이미 고른 사진에서
/// 시작하면 반대로 선택이 풀리고, 손가락을 되돌리면 지나온 만큼 원래대로 돌아간다.
class DragSelect extends StatefulWidget {
  const DragSelect({super.key, required this.ids, required this.enabled, required this.child});

  /// 화면에 놓인 순서.
  final List<String> ids;
  final bool enabled;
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

  int? _photoAt(Offset at) {
    final size = _box.size;
    final hit = BoxHitTestResult();
    _box.hitTest(
      hit,
      position: Offset(at.dx.clamp(0, size.width - 1), at.dy.clamp(0, size.height - 1)),
    );
    for (final e in hit.path) {
      if (e.target case RenderMetaData(metaData: PhotoSpot(:final id))) return _order[id];
    }
    return null;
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
    child: widget.child,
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
  const PhotoSpot(this.id);

  final String id;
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
