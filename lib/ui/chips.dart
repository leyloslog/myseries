import 'package:material_ui/material_ui.dart';

import 'style.dart';

/// 나눠 고르기. 길면 옆으로 넘긴다. (이름, 선택됨, 눌렀을 때)
class Chips extends StatelessWidget {
  const Chips(this.items, {super.key, this.tabs = false});

  final List<(String, bool, VoidCallback)> items;

  /// 앨범 갈래 같은 분류 탭. 휴대폰에서는 배경 없이 글자만 놓는다.
  final bool tabs;

  @override
  Widget build(BuildContext context) {
    final bare = tabs && !context.wide;
    // 칸은 작아도 위아래로 더 넓게 눌린다.
    final cell = context.wide ? 36.0 : 28.0, touch = context.wide ? 50.0 : 44.0;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: EdgeInsets.fromLTRB(bare ? 12 : 20, 0, bare ? 12 : 20, 4),
      child: MediaQuery.withClampedTextScaling(
        maxScaleFactor: 1.4,
        child: Stack(
          children: [
            if (!bare)
              Positioned.fill(
                top: (touch - cell) / 2 - 3,
                bottom: (touch - cell) / 2 - 3,
                child: DecoratedBox(
                  decoration: ShapeDecoration(shape: const StadiumBorder(), color: context.card),
                ),
              ),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: bare ? 0 : 3),
              child: Row(
                children: [
                  for (final (text, on, tap) in items)
                    Semantics(
                      button: true,
                      selected: on,
                      child: GestureDetector(
                        behavior: HitTestBehavior.opaque,
                        onTap: tap,
                        child: SizedBox(
                          height: touch,
                          child: Center(
                            child: Container(
                              height: cell,
                              alignment: Alignment.center,
                              // 글자만 놓을 때는 글자 사이가 16이다.
                              padding: EdgeInsets.symmetric(
                                horizontal: bare ? 8 : (context.wide ? 14 : 11),
                              ),
                              decoration: bare || !on
                                  ? null
                                  : ShapeDecoration(
                                      shape: const StadiumBorder(),
                                      color: context.ink,
                                    ),
                              child: Text(text, style: _style(context, bare, on)),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  TextStyle _style(BuildContext context, bool bare, bool on) => bare
      ? context.body.copyWith(
          fontWeight: on ? FontWeight.w700 : FontWeight.w400,
          color: on ? context.ink : context.dim,
        )
      : context
            .type(12, 14, on ? FontWeight.w600 : FontWeight.w500)
            .copyWith(color: on ? context.paper : context.dim);
}
