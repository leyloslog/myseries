import 'package:material_ui/material_ui.dart';

import 'style.dart';

/// 옆으로 넘기는 갈래 고르기. (이름, 선택됨, 눌렀을 때)
class Chips extends StatelessWidget {
  const Chips(this.items, {super.key});

  final List<(String, bool, VoidCallback)> items;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
    child: Row(spacing: 8, children: [for (final (text, on, tap) in items) _Chip(text, on, tap)]),
  );
}

class _Chip extends StatelessWidget {
  const _Chip(this.text, this.selected, this.onTap);

  final String text;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    child: GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
        decoration: ShapeDecoration(
          shape: const StadiumBorder(),
          color: selected ? context.ink : context.card,
        ),
        child: Text(
          text,
          style: TextStyle(
            fontSize: 15,
            height: 1.2,
            fontWeight: FontWeight.w600,
            color: selected ? context.paper : context.ink,
          ),
        ),
      ),
    ),
  );
}
