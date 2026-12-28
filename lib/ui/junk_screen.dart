import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'drag_select.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

class JunkScreen extends StatelessWidget {
  const JunkScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final junk = m.junk;
    final all = [for (final ids in junk.values) ...ids];
    return Scaffold(
      extendBody: true,
      appBar: AppBar(actions: acts(context, [SelectAll(all)])),
      bottomNavigationBar: const MarkBar(),
      body: junk.isEmpty
          ? Center(
              child: Text(tr('확인할 사진 없음'), style: context.body.copyWith(color: context.dim)),
            )
          : Builder(
              builder: (context) => DragSelect(
                ids: all,
                enabled: true,
                child: CustomScrollView(
                  slivers: column(context, [
                    SliverToBoxAdapter(
                      child: PageHead(
                        tr('지워도 될 사진'),
                        sub: tr('얼굴, 영수증, 즐겨찾기 사진은 넣지 않았어요. 길게 누르면 크게 볼 수 있어요.'),
                      ),
                    ),
                    for (final e in junk.entries) ...[
                      SliverToBoxAdapter(
                        child: Padding(
                          padding: EdgeInsets.fromLTRB(20, context.between - 6, context.edge, 6),
                          // 글자를 키워 좁아지면 버튼이 다음 줄로 내려간다.
                          child: Wrap(
                            alignment: WrapAlignment.spaceBetween,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              GroupTitle(e.key.label, tail: count(e.value.length)),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  TextButton(
                                    onPressed: () => m.keep(e.value),
                                    child: Text(tr('남기기')),
                                  ),
                                  m.marked.containsAll(e.value)
                                      ? TextButton(
                                          onPressed: () => m.unmark(e.value),
                                          child: Text(tr('선택 해제')),
                                        )
                                      : TextButton(
                                          onPressed: () => m.mark(e.value),
                                          child: Text(tr('모두 선택')),
                                        ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                      PhotoGrid(e.value, selecting: true),
                    ],
                  ]),
                ),
              ),
            ),
    );
  }
}
