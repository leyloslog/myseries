import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import 'review_screen.dart';
import 'style.dart';

/// 고른 장수. 여기서는 지우지 않고 확인 화면으로만 보낸다.
class MarkBar extends StatelessWidget {
  const MarkBar({super.key, this.last = true, this.onDone});

  /// 화면 맨 아래에 있는지. 아래에 탭이 있으면 바로 위에 놓인다.
  final bool last;

  /// 확인 화면에서 돌아왔을 때 고른 것이 남아 있지 않으면 부른다.
  final VoidCallback? onDone;

  Future<void> _review(BuildContext context) async {
    final m = ModelScope.read(context);
    await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen()));
    if (m.marked.isEmpty) onDone?.call();
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    if (m.marked.isEmpty) return last ? const BarSpot() : const SizedBox.shrink();
    final bytes = m.knownBytes(m.marked);
    return BarSpot(
      last: last,
      child: Glass(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 10, 0),
          child: Row(
            children: [
              Expanded(
                child: MediaQuery.withClampedTextScaling(
                  maxScaleFactor: 1.3,
                  child: Text(
                    tr('{0}장 선택됨', [count(m.marked.length)]) +
                        (bytes == null ? '' : ' · ${size(bytes)}'),
                    maxLines: 2,
                    style: context.type(13, 13, FontWeight.w600, height: 1.25),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              FilledButton(
                style: FilledButton.styleFrom(
                  minimumSize: const Size(56, 32),
                  tapTargetSize: MaterialTapTargetSize.padded,
                ),
                onPressed: () => _review(context),
                child: Text(tr('삭제')),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
