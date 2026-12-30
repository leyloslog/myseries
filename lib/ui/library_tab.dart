import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'drag_select.dart';
import 'photo_grid.dart';
import 'search_screen.dart';
import 'style.dart';

/// 갤러리 전체. 최신 사진이 맨 아래에 오고, 위로 올릴수록 예전 사진이다.
class LibraryTab extends StatelessWidget {
  const LibraryTab({super.key, required this.selecting, required this.onSelecting});

  final bool selecting;
  final ValueChanged<bool> onSelecting;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final ids = [for (final p in m.items) p.id];
    final oldestFirst = ids.reversed.toList();
    final inset = MediaQuery.paddingOf(context);
    // 제목과 개수가 끝나는 곳. 제목은 넓은 화면에서, 둘 다 글자를 키우면 커진다.
    final head =
        inset.top +
        context.pageTop +
        (context.wide ? 8 : 6) +
        MediaQuery.textScalerOf(context)
            .clamp(maxScaleFactor: 1.3)
            .scale(context.title.fontSize! * 1.1 + context.lead.fontSize! * context.lead.height!);
    return Stack(
      children: [
        LayoutBuilder(
          builder: (_, box) {
            final columns = m.photoColumns(library: true);
            final top = head + 12, bottom = listEnd(context), side = spare(context);
            final width = box.maxWidth - side * 2;
            final across = PhotoCells.across(width, columns);
            final rows = (ids.length / across).ceil();
            // 한 화면에 다 들어가면 위에서부터, 넘치면 최신 사진이 있는 아래에서 시작한다.
            final fits = top + bottom + rows * width / across <= box.maxHeight;
            return Directionality(
              textDirection: fits ? TextDirection.ltr : TextDirection.rtl,
              child: DragSelect(
                ids: fits ? oldestFirst : ids,
                enabled: selecting,
                library: true,
                child: CustomScrollView(
                  key: ValueKey(fits),
                  reverse: !fits,
                  slivers: [
                    SliverPadding(
                      padding: EdgeInsets.only(
                        left: side,
                        right: side,
                        top: fits ? top : bottom,
                        bottom: fits ? bottom : top,
                      ),
                      sliver: PhotoGrid(
                        fits ? oldestFirst : ids,
                        pages: oldestFirst,
                        selecting: selecting,
                        library: true,
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
        // 사진 위에 제목이 떠 있어도 읽히게 위쪽을 배경색으로 덮는다.
        IgnorePointer(
          child: Container(
            height: head + 38,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                stops: [0, (head + 2) / (head + 38), 1],
                colors: [
                  context.paper,
                  context.paper.withValues(alpha: 0.9),
                  context.paper.withValues(alpha: 0),
                ],
              ),
            ),
          ),
        ),
        Padding(
          padding: EdgeInsets.fromLTRB(
            20 + spare(context),
            inset.top + context.pageTop,
            context.edge + spare(context),
            0,
          ),
          child: MediaQuery.withClampedTextScaling(
            maxScaleFactor: 1.3,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: IgnorePointer(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          child: Text(tr('보관함'), style: context.title),
                        ),
                        SizedBox(height: context.wide ? 8 : 6),
                        Text(
                          tr('{0}개의 항목', [count(ids.length)]),
                          style: context.lead.copyWith(color: context.dim),
                        ),
                      ],
                    ),
                  ),
                ),
                if (!selecting) ...[
                  IconButton(
                    tooltip: tr('검색'),
                    padding: EdgeInsets.zero,
                    constraints: BoxConstraints.tightFor(width: 36, height: context.type.control),
                    style: IconButton.styleFrom(
                      foregroundColor: context.dim,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    onPressed: () =>
                        Navigator.of(context)
                            .push(MaterialPageRoute<void>(builder: (_) => const SearchScreen())),
                    icon: const LineIcon(Ic.search),
                  ),
                ],
                if (selecting) ...[
                  if (m.marked.containsAll(ids))
                    _button(tr('선택 해제'), () => m.unmark(ids))
                  else
                    _button(tr('모두 선택'), () => m.mark(ids)),
                ],
                _button(selecting ? tr('취소') : tr('선택'), () => onSelecting(!selecting)),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _button(String label, VoidCallback onTap) =>
      TextButton(onPressed: onTap, child: Text(label));
}
