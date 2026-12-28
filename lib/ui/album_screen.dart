import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import 'chips.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

/// 앨범 하나. 종류별 앨범은 [category], 여행 앨범은 [trip] 이름으로 연다.
class AlbumScreen extends StatefulWidget {
  const AlbumScreen.category(PhotoCategory this.category, {super.key}) : trip = null;
  const AlbumScreen.trip(String this.trip, {super.key}) : category = null;

  final PhotoCategory? category;
  final String? trip;

  @override
  State<AlbumScreen> createState() => _AlbumScreenState();
}

class _AlbumScreenState extends State<AlbumScreen> {
  SubKind? _kind;
  var _selecting = false;

  void _pick(SubKind? k) => setState(() => _kind = k);

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final c = widget.category;
    final trip = m.trips.where((t) => t.name == widget.trip).firstOrNull;
    final all = c == null ? trip?.ids ?? const <String>[] : m.inCategory(c);
    final kinds = [
      for (final k in SubKind.values)
        if (k.parent == c)
          if (m.inCategory(k.parent, kind: k).length case final n when n > 0) (k, n),
    ];
    // 지우거나 옮겨서 비어버린 갈래에 머물지 않게 한다.
    final kind = kinds.any((k) => k.$1 == _kind) ? _kind : null;
    final ids = kind == null ? all : m.inCategory(kind.parent, kind: kind);

    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        title: Text(c?.label ?? widget.trip!),
        actions: [
          TextButton(
            onPressed: () {
              if (_selecting) m.unmark(all);
              setState(() => _selecting = !_selecting);
            },
            child: Text(_selecting ? '취소' : '선택'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      bottomNavigationBar: MarkBar(onDone: () => setState(() => _selecting = false)),
      body: Builder(
        builder: (context) => CustomScrollView(
          slivers: [
            if (kinds.length > 1)
              SliverToBoxAdapter(
                child: Chips([
                  ('전체 ${count(all.length)}', kind == null, () => _pick(null)),
                  for (final (k, n) in kinds) ('${k.label} ${count(n)}', kind == k, () => _pick(k)),
                ]),
              ),
            if (c == PhotoCategory.video || trip != null)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                  child: Text(
                    trip == null ? '용량이 큰 순서' : period(trip.start, trip.end),
                    style: note.copyWith(color: context.dim),
                  ),
                ),
              ),
            PhotoGrid(ids, selecting: _selecting, showSize: c == PhotoCategory.video),
            SliverPadding(
              padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
            ),
          ],
        ),
      ),
    );
  }
}
