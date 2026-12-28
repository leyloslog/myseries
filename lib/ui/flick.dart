import 'package:flutter/gestures.dart';
import 'package:material_ui/material_ui.dart';

import 'style.dart';

/// 사진을 위아래로 밀어 결정하는 움직임. 한 장씩 정리와 크게 보기가 같이 쓴다.
mixin Flick<T extends StatefulWidget> on State<T>, SingleTickerProviderStateMixin<T> {
  late final _fly = AnimationController.unbounded(vsync: this);
  var _flying = false;

  /// 이만큼 밀거나 빠르게 튕기면 결정한 것으로 본다.
  static const _far = 110.0, _fast = 700.0;

  @override
  void dispose() {
    _fly.dispose();
    super.dispose();
  }

  /// 사진을 화면 밖으로 밀어낸 뒤 [then]을 부른다. [then]에서 다음 사진으로 넘긴다.
  Future<void> flyOut({required bool up, required VoidCallback then}) async {
    if (_flying) return;
    _flying = true;
    final height = MediaQuery.sizeOf(context).height;
    await _fly.animateTo(
      up ? -height : height,
      duration: const Duration(milliseconds: 200),
      curve: Curves.easeIn,
    );
    if (!mounted) return;
    then();
    _fly.value = 0;
    _flying = false;
  }

  void _end(DragEndDetails d, VoidCallback onUp, VoidCallback? onDown) {
    final v = d.velocity.pixelsPerSecond.dy, y = _fly.value;
    if (y < -_far || (v < -_fast && y < 0)) {
      onUp();
    } else if (onDown != null && (y > _far || (v > _fast && y > 0))) {
      onDown();
    } else {
      _fly.animateTo(0, duration: const Duration(milliseconds: 180), curve: Curves.easeOut);
    }
  }

  /// 밀 수 있는 사진. [behind]는 밀려난 자리에 보일 다음 사진, [badge]는 이미 내린 결정.
  /// [onDown]이 없으면 아래로는 밀리지 않는다.
  Widget flickable({
    required Widget photo,
    required String up,
    required VoidCallback onUp,
    String? down,
    VoidCallback? onDown,
    Widget? behind,
    String? badge,
    bool enabled = true,
  }) => RawGestureDetector(
    behavior: HitTestBehavior.opaque,
    gestures: {
      if (enabled)
        _OneFinger: GestureRecognizerFactoryWithHandlers<_OneFinger>(
          _OneFinger.new,
          (r) => r
            ..onUpdate = (d) {
              if (_flying) return;
              final y = _fly.value + d.delta.dy;
              _fly.value = onDown == null && y > 0 ? 0 : y;
            }
            ..onEnd = (d) {
              if (!_flying) _end(d, onUp, onDown);
            }
            ..onCancel = () {
              if (!_flying) _fly.value = 0;
            },
        ),
    },
    child: AnimatedBuilder(
      animation: _fly,
      builder: (context, _) {
        final y = _fly.value, sure = (y.abs() / _far).clamp(0.0, 1.0);
        return ClipRect(
          child: Stack(
            fit: StackFit.expand,
            children: [
              if (y != 0 && behind != null)
                Opacity(opacity: 0.25 + 0.75 * (y.abs() / 500).clamp(0, 1), child: behind),
              Transform.translate(offset: Offset(0, y), child: photo),
              if (y != 0)
                Align(
                  alignment: y < 0 ? const Alignment(0, 0.8) : const Alignment(0, -0.8),
                  child: Opacity(opacity: sure, child: PhotoTag(y < 0 ? up : down ?? '')),
                )
              else if (badge != null)
                IgnorePointer(
                  child: Align(alignment: const Alignment(0, -0.94), child: PhotoTag(badge)),
                ),
            ],
          ),
        );
      },
    ),
  );
}

/// 한 손가락으로 밀 때만 받는다. 두 손가락으로 벌리는 것은 확대다.
class _OneFinger extends VerticalDragGestureRecognizer {
  var _down = false;

  @override
  void addAllowedPointer(PointerDownEvent event) {
    if (_down) {
      resolve(GestureDisposition.rejected);
      return;
    }
    _down = true;
    super.addAllowedPointer(event);
  }

  @override
  void didStopTrackingLastPointer(int pointer) {
    _down = false;
    super.didStopTrackingLastPointer(pointer);
  }
}

/// 사진 위에 얹는 짧은 말.
class PhotoTag extends StatelessWidget {
  const PhotoTag(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: ShapeDecoration(shape: const StadiumBorder(), color: context.ink),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 15,
          height: 1.2,
          fontWeight: FontWeight.w600,
          color: context.paper,
        ),
      ),
    ),
  );
}
