import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// 두 손가락을 벌리면 한 단계 크게([onStep]에 1), 오므리면 작게(-1). 계속 벌리면 이어서 커진다.
/// 한 손가락으로 누르거나 넘기는 것은 건드리지 않는다.
class Pinch extends StatefulWidget {
  const Pinch({super.key, required this.onStep, this.onStart, required this.child});

  /// 두 손가락의 가운데(화면 기준)를 함께 준다. 더 바꿀 수 없으면 false를 돌려준다.
  final bool Function(int by, Offset at) onStep;

  /// 두 손가락이 닿았을 때. 트랙패드에서는 부르지 않는다.
  final VoidCallback? onStart;
  final Widget child;

  @override
  State<Pinch> createState() => _PinchState();
}

class _PinchState extends State<Pinch> {
  static const _step = 1.25;

  /// 마지막으로 크기를 바꾼 때를 1로 본 벌어진 정도.
  var _scale = 1.0;

  void _spread(double change, Offset at) {
    _scale *= change;
    final by = _scale >= _step ? 1 : (_scale <= 1 / _step ? -1 : 0);
    if (by == 0) return;
    _scale = 1;
    if (widget.onStep(by, at)) HapticFeedback.selectionClick();
  }

  @override
  Widget build(BuildContext context) => Listener(
    // 컴퓨터(웹 체험판)의 트랙패드.
    onPointerSignal: (e) {
      if (e is PointerScaleEvent) _spread(e.scale, e.position);
    },
    child: RawGestureDetector(
      gestures: {
        _TwoFingers: GestureRecognizerFactoryWithHandlers<_TwoFingers>(
          _TwoFingers.new,
          (r) => r
            ..onStart = () {
              _scale = 1;
              widget.onStart?.call();
            }
            ..onSpread = _spread,
        ),
      },
      child: widget.child,
    ),
  );
}

/// 두 번째 손가락이 닿으면 바로 차지한다. 먼저 닿은 손가락이 이미 목록을 넘기고 있어도 벌어진 정도는 잰다.
class _TwoFingers extends OneSequenceGestureRecognizer {
  VoidCallback? onStart;
  void Function(double change, Offset at)? onSpread;

  final _fingers = <int, Offset>{};
  var _apart = 0.0;

  double _measure() => (_fingers.values.first - _fingers.values.last).distance;

  @override
  bool isPointerAllowed(PointerDownEvent event) =>
      event.kind == PointerDeviceKind.touch && _fingers.length < 2 && super.isPointerAllowed(event);

  @override
  void addAllowedPointer(PointerDownEvent event) {
    super.addAllowedPointer(event);
    _fingers[event.pointer] = event.position;
    if (_fingers.length < 2) return;
    _apart = _measure();
    onStart?.call();
    resolve(GestureDisposition.accepted);
  }

  @override
  void handleEvent(PointerEvent event) {
    if (event is PointerMoveEvent && _fingers.containsKey(event.pointer)) {
      _fingers[event.pointer] = event.position;
      if (_fingers.length < 2) return;
      final now = _measure();
      // 손가락이 거의 붙어 있으면 조금만 움직여도 배율이 크게 튄다.
      if (now < 24 || _apart < 24) {
        _apart = now;
        return;
      }
      onSpread?.call(now / _apart, (_fingers.values.first + _fingers.values.last) / 2);
      _apart = now;
    } else if (event is PointerUpEvent || event is PointerCancelEvent) {
      _fingers.remove(event.pointer);
      resolvePointer(event.pointer, GestureDisposition.rejected);
      stopTrackingPointer(event.pointer);
    }
  }

  /// 목록이 먼저 차지한 손가락도 계속 지켜본다.
  @override
  void rejectGesture(int pointer) {}

  @override
  void didStopTrackingLastPointer(int pointer) => _fingers.clear();

  @override
  String get debugDescription => 'two fingers';
}
