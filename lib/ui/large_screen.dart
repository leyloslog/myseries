import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'chips.dart';
import 'drag_select.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

/// 용량을 많이 차지하는 동영상과 사진.
class LargeScreen extends StatefulWidget {
  const LargeScreen({super.key});

  @override
  State<LargeScreen> createState() => _LargeScreenState();
}

class _LargeScreenState extends State<LargeScreen> {
  bool? _video;

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final videos = m.large(video: true), photos = m.large(video: false);
    // 다 지워서 비어버린 쪽에 머물지 않게 한다.
    final video = photos.isEmpty || (videos.isNotEmpty && (_video ?? true));
    final ids = video ? videos : photos;
    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        title: Text(tr('용량이 큰 항목')),
        actions: [SelectAll(ids), const SizedBox(width: 8)],
      ),
      bottomNavigationBar: const MarkBar(),
      body: Builder(
        builder: (context) => DragSelect(
          ids: ids,
          enabled: true,
          child: CustomScrollView(
            slivers: [
              if (videos.isNotEmpty && photos.isNotEmpty)
                SliverToBoxAdapter(
                  child: Chips([
                    (
                      tr('동영상 {0}', [count(videos.length)]),
                      video,
                      () => setState(() => _video = true),
                    ),
                    (
                      tr('사진 {0}', [count(photos.length)]),
                      !video,
                      () => setState(() => _video = false),
                    ),
                  ]),
                ),
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 10),
                  child: Text(
                    ids.isEmpty
                        ? tr('확인할 항목 없음')
                        : video
                        ? tr('{0}MB가 넘는 동영상, 큰 순서 · 모두 {1}', [
                            TidyModel.largeVideo >> 20,
                            size(m.bytesOfAll(ids)),
                          ])
                        : tr('{0}MB가 넘는 사진, 큰 순서 · 모두 {1}', [
                            TidyModel.largePhoto >> 20,
                            size(m.bytesOfAll(ids)),
                          ]),
                    style: note.copyWith(color: context.dim),
                  ),
                ),
              ),
              PhotoGrid(ids, selecting: true, showSize: true),
              SliverPadding(
                padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
