import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../core/models.dart';
import 'mark_bar.dart';
import 'photo_screen.dart';
import 'style.dart';
import 'thumb.dart';

class DuplicatesScreen extends StatelessWidget {
  const DuplicatesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final groups = m.duplicates;
    final extras = [for (final g in groups) ...g.extras.keys];
    final allMarked = m.marked.containsAll(extras);
    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        actions: acts(context, [
          if (extras.isNotEmpty)
            TextButton(
              onPressed: () => allMarked ? m.unmark(extras) : m.mark(extras),
              child: Text(allMarked ? tr('선택 해제') : tr('모두 선택')),
            ),
        ]),
      ),
      bottomNavigationBar: const MarkBar(),
      body: groups.isEmpty
          ? Center(
              child: Text(tr('비슷한 사진 없음'), style: context.body.copyWith(color: context.dim)),
            )
          : Builder(
              builder: (context) => ListView.builder(
                padding: EdgeInsets.fromLTRB(spare(context), 0, spare(context), listEnd(context)),
                itemCount: groups.length + 1,
                itemBuilder: (context, i) => i == 0
                    ? PageHead(
                        tr('비슷한 사진'),
                        sub: tr('‘모두 선택’을 누르면 묶음마다 가장 좋은 한 장은 남겨요. 길게 누르면 크게 볼 수 있어요.'),
                      )
                    : _Group(groups[i - 1], key: ValueKey(groups[i - 1].keep)),
              ),
            ),
    );
  }
}

class _Group extends StatelessWidget {
  const _Group(this.group, {super.key});

  final DuplicateGroup group;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final keep = m.item(group.keep);
    if (keep == null) return const SizedBox.shrink();

    Widget tile(PhotoItem p, {required bool best}) => SizedBox(
      width: 130,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            height: 130,
            child: PhotoTile(
              item: p,
              radius: 12,
              selecting: true,
              selected: m.marked.contains(p.id),
              onTap: () => m.toggle(p.id),
              onLongPress: () => PhotoScreen.open(context, p.id, group.ids, selecting: true),
            ),
          ),
          const SizedBox(height: 6),
          Text(
            best ? tr('가장 좋은 사진') : size(m.bytesOf(p.id)),
            style: context.note.copyWith(
              color: best ? context.ink : context.dim,
              fontWeight: best ? FontWeight.w600 : null,
            ),
          ),
        ],
      ),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: EdgeInsets.fromLTRB(20, context.between - 14, context.edge, 6),
          child: Row(
            children: [
              Expanded(
                child: GroupTitle(
                  monthDay(keep.createdAt),
                  tail: tr('{0}장', [count(group.ids.length)]),
                ),
              ),
              TextButton(onPressed: () => m.keep(group.ids), child: Text(tr('모두 남기기'))),
            ],
          ),
        ),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
          child: Row(
            spacing: 8,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              tile(keep, best: true),
              for (final id in group.extras.keys)
                if (m.item(id) case final p?) tile(p, best: false),
            ],
          ),
        ),
      ],
    );
  }
}
