import 'package:flutter/rendering.dart';
import 'package:material_ui/material_ui.dart';

import 'drag_select.dart';
import 'photo_screen.dart';
import 'style.dart';
import 'thumb.dart';

/// 빈틈없는 사진 격자. 누르면 크게 보고, 고르는 중에는 선택된다(길게 누르면 크게 보기).
class PhotoGrid extends StatelessWidget {
  const PhotoGrid(
    this.ids, {
    super.key,
    this.selecting = false,
    this.showSize = false,
    this.library = false,
    this.pages,
  });

  final List<String> ids;
  final bool selecting;
  final bool showSize;

  /// 보관함인지. 칸 크기를 보관함과 그 밖의 화면에서 따로 정한다.
  final bool library;

  /// 크게 볼 때 옆으로 넘기는 순서. 없으면 [ids] 순서.
  final List<String>? pages;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final columns = m.photoColumns(library: library);
    return SliverGrid.builder(
      gridDelegate: PhotoCells(columns),
      itemCount: ids.length,
      itemBuilder: (context, i) {
        final item = m.item(ids[i]);
        if (item == null) return const SizedBox.shrink();
        void open() => PhotoScreen.open(context, item.id, pages ?? ids, selecting: selecting);
        return MetaData(
          key: ValueKey(item.id),
          metaData: PhotoSpot(item.id, i),
          child: PhotoTile(
            item: item,
            thumb: columns < 3 ? 480 : 240,
            tiny: columns > 5,
            selecting: selecting,
            selected: m.marked.contains(item.id),
            caption: showSize && m.bytesOf(item.id) > 0 ? size(m.bytesOf(item.id)) : null,
            onTap: selecting ? () => m.toggle(item.id) : open,
            onLongPress: selecting ? open : null,
          ),
        );
      },
    );
  }
}

/// 정사각형 사진 칸. 휴대폰에서는 정한 수만큼, 태블릿에서는 폭에 맞춰 더 놓는다.
class PhotoCells extends SliverGridDelegate {
  const PhotoCells(this.columns);

  final int columns;

  static const gap = 2.0;

  /// [width]에 놓는 칸 수.
  static int across(double width, int columns) =>
      width <= 500 ? columns : (width / (440 / columns + gap)).ceil();

  @override
  SliverGridLayout getLayout(SliverConstraints constraints) =>
      SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: across(constraints.crossAxisExtent, columns),
        mainAxisSpacing: gap,
        crossAxisSpacing: gap,
      ).getLayout(constraints);

  @override
  bool shouldRelayout(PhotoCells old) => old.columns != columns;
}
