import 'package:material_ui/material_ui.dart';

import 'style.dart';

/// 나눠 고르기. 길면 옆으로 넘긴다. (이름, 선택됨, 눌렀을 때)
class Chips extends StatelessWidget {
  const Chips(this.items, {super.key});

  final List<(String, bool, VoidCallback)> items;

  /// 칸은 36이지만 손가락으로 누르기 쉽게 위아래로 더 넓게 받는다.
  static const _touch = 50.0, _pill = 36.0 + 3 * 2;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
    child: MediaQuery.withClampedTextScaling(
      maxScaleFactor: 1.4,
      child: Stack(
        children: [
          Positioned.fill(
            top: (_touch - _pill) / 2,
            bottom: (_touch - _pill) / 2,
            child: DecoratedBox(
              decoration: ShapeDecoration(shape: const StadiumBorder(), color: context.card),
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 3),
            child: Row(
              children: [for (final (text, on, tap) in items) _cell(context, text, on, tap)],
            ),
          ),
        ],
      ),
    ),
  );

  Widget _cell(BuildContext context, String text, bool selected, VoidCallback onTap) => Semantics(
    button: true,
    selected: selected,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: SizedBox(
        height: _touch,
        child: Center(
          child: Container(
            height: 36,
            constraints: const BoxConstraints(minWidth: 44),
            alignment: Alignment.center,
            padding: const EdgeInsets.symmetric(horizontal: 14),
            decoration: ShapeDecoration(
              shape: const StadiumBorder(),
              color: selected ? context.ink : null,
            ),
            child: Text(
              text,
              style: type(
                14,
                selected ? FontWeight.w600 : FontWeight.w500,
              ).copyWith(color: selected ? context.paper : context.dim),
            ),
          ),
        ),
      ),
    ),
  );
}
