import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/album_book.dart';
import 'review_screen.dart';
import 'style.dart';
import 'thumb.dart';

/// 한 장씩 정리. 위로 밀면 삭제, 아래로 밀면 남기기, 옆으로는 사진 넘기기.
/// 여기서는 '지울 사진'에 모으기만 하고, 확인 화면에서 한꺼번에 지운다.
class SwipeScreen extends StatefulWidget {
  const SwipeScreen({super.key, this.ids, this.title = '한 장씩 정리'});

  /// 없으면 전체 사진.
  final List<String>? ids;
  final String title;

  @override
  State<SwipeScreen> createState() => _SwipeScreenState();
}

class _SwipeScreenState extends State<SwipeScreen> with SingleTickerProviderStateMixin {
  late List<String> _deck = _makeDeck();
  final _pages = PageController();
  late final _fly = AnimationController.unbounded(vsync: this);
  var _at = 0;
  var _busy = false;

  /// 이만큼 밀거나 빠르게 튕기면 결정한 것으로 본다.
  static const _far = 110.0, _fast = 700.0;

  /// 하던 곳부터 이어지게 아직 안 본 사진만 넣는다. 다 봤으면 처음부터 다시 본다.
  List<String> _makeDeck() {
    final m = ModelScope.read(context);
    final all = widget.ids ?? [for (final p in m.items) p.id];
    final unseen = all.where((id) => m.verdictOf(id) == null).toList();
    return unseen.isEmpty ? [...all] : unseen;
  }

  @override
  void dispose() {
    _pages.dispose();
    _fly.dispose();
    super.dispose();
  }

  Future<void> _decide(Verdict v) async {
    if (_busy || _at >= _deck.length) return;
    _busy = true;
    final m = ModelScope.read(context);
    final height = MediaQuery.sizeOf(context).height;
    await _fly.animateTo(
      v == Verdict.toss ? -height : height,
      duration: const Duration(milliseconds: 200),
      curve: Curves.easeIn,
    );
    if (!mounted) return;
    m.judge(_deck[_at], v);
    // 밀려난 사진 뒤에 다음 사진이 이미 보이므로 넘기는 움직임은 필요 없다.
    _pages.jumpToPage(_at + 1);
    _fly.value = 0;
    _busy = false;
  }

  void _dragEnd(DragEndDetails d) {
    final v = d.velocity.pixelsPerSecond.dy, y = _fly.value;
    if (y < -_far || (v < -_fast && y < 0)) {
      _decide(Verdict.toss);
    } else if (y > _far || (v > _fast && y > 0)) {
      _decide(Verdict.keep);
    } else {
      _fly.animateTo(0, duration: const Duration(milliseconds: 180), curve: Curves.easeOut);
    }
  }

  Future<void> _review() async {
    final id = _deck.elementAtOrNull(_at);
    await reviewTossed(context);
    if (!mounted) return;
    final m = ModelScope.read(context);
    final before = _at;
    setState(() {
      _deck = _deck.where((id) => m.item(id) != null).toList();
      final same = id == null ? _deck.length : _deck.indexOf(id);
      _at = same >= 0 ? same : before.clamp(0, _deck.length);
    });
    _pages.jumpToPage(_at);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final item = _at < _deck.length ? m.item(_deck[_at]) : null;
    final left = _deck.where((id) => m.verdictOf(id) == null).length;
    final tossed = m.tossed.length;
    final d = item?.createdAt;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 60,
        title: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Column(
            children: [
              Text(d == null ? widget.title : '${d.year}년 ${d.month}월 ${d.day}일'),
              Text(
                left == 0 ? '모두 봤어요' : '${count(left)}장 남음',
                style: note.copyWith(color: context.dim, fontWeight: FontWeight.w400),
              ),
            ],
          ),
        ),
      ),
      body: PageView.builder(
        controller: _pages,
        itemCount: _deck.length + 1,
        onPageChanged: (i) {
          // 옆으로 넘긴 사진은 남기되, 본 것으로 적어 다음에 다시 나오지 않게 한다.
          if (i > _at && _at < _deck.length) m.judge(_deck[_at], Verdict.seen);
          setState(() => _at = i);
        },
        itemBuilder: (context, i) => i == _deck.length ? _end(tossed) : _card(i),
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
        child: Row(
          children: [
            ToolButton(
              CupertinoIcons.trash,
              '삭제',
              item == null ? null : () => _decide(Verdict.toss),
            ),
            Expanded(
              child: tossed == 0
                  ? Text(
                      '위로 밀면 삭제, 아래로 밀면 남기기',
                      textAlign: TextAlign.center,
                      style: note.copyWith(color: context.dim),
                    )
                  : TextButton(onPressed: _review, child: Text('지울 사진 ${count(tossed)}장 확인')),
            ),
            ToolButton(
              CupertinoIcons.checkmark_alt,
              '남기기',
              item == null ? null : () => _decide(Verdict.keep),
            ),
          ],
        ),
      ),
    );
  }

  Widget _card(int i) {
    final m = ModelScope.of(context);
    final verdict = m.verdictOf(_deck[i]);
    final photo = _photo(i);
    if (i != _at) return photo;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onVerticalDragUpdate: (d) {
        if (!_busy) _fly.value += d.delta.dy;
      },
      onVerticalDragEnd: (d) {
        if (!_busy) _dragEnd(d);
      },
      child: AnimatedBuilder(
        animation: _fly,
        builder: (context, _) {
          final y = _fly.value, sure = (y.abs() / _far).clamp(0.0, 1.0);
          return ClipRect(
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (y != 0 && i + 1 < _deck.length)
                  Opacity(opacity: 0.25 + 0.75 * (y.abs() / 500).clamp(0, 1), child: _photo(i + 1)),
                Transform.translate(offset: Offset(0, y), child: photo),
                if (y != 0)
                  Align(
                    alignment: y < 0 ? const Alignment(0, 0.8) : const Alignment(0, -0.8),
                    child: Opacity(opacity: sure, child: _Tag(y < 0 ? '삭제' : '남기기')),
                  )
                else if (verdict == Verdict.toss || verdict == Verdict.keep)
                  Align(
                    alignment: const Alignment(0, -0.94),
                    child: _Tag(verdict == Verdict.toss ? '지울 사진' : '남긴 사진'),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _photo(int i) {
    final item = ModelScope.of(context).item(_deck[i]);
    return ColoredBox(
      color: context.paper,
      child: Stack(
        fit: StackFit.expand,
        children: [
          PhotoThumb(_deck[i], key: ValueKey(_deck[i]), size: 1600, fit: BoxFit.contain),
          if (item?.isVideo ?? false)
            const Align(alignment: Alignment(0, 0.94), child: _Tag('동영상')),
        ],
      ),
    );
  }

  Widget _end(int tossed) => Padding(
    padding: const EdgeInsets.all(32),
    child: Column(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(CupertinoIcons.checkmark_circle, size: 56, color: context.ink),
        const SizedBox(height: 18),
        const Text('끝까지 봤어요', style: sectionTitle),
        const SizedBox(height: 8),
        Text(
          tossed == 0 ? '지우기로 한 사진은 없어요.' : '아직 지우지 않았어요. 확인한 뒤 한꺼번에 지워요.',
          textAlign: TextAlign.center,
          style: TextStyle(color: context.dim, fontSize: 15, height: 1.45),
        ),
        const SizedBox(height: 24),
        if (tossed > 0)
          FilledButton(onPressed: _review, child: Text('사진 ${count(tossed)}장 확인하고 지우기'))
        else
          FilledButton(onPressed: () => Navigator.pop(context), child: const Text('완료')),
      ],
    ),
  );
}

/// 한 장씩 보며 모은 사진을 확인 화면으로 보낸다. 거기서 뺀 사진은 남기기로 바꾼다.
Future<void> reviewTossed(BuildContext context) async {
  final m = ModelScope.read(context);
  final ids = m.tossed;
  m.mark(ids);
  await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen()));
  for (final id in ids) {
    if (m.item(id) != null && !m.marked.contains(id)) m.judge(id, Verdict.keep);
  }
  m.unmark(ids);
}

class _Tag extends StatelessWidget {
  const _Tag(this.text);

  final String text;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: ShapeDecoration(shape: const StadiumBorder(), color: context.ink),
    child: Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 9),
      child: Text(
        text,
        style: TextStyle(
          fontSize: 15,
          height: 1.2,
          fontWeight: FontWeight.w600,
          color: context.paper,
        ),
      ),
    ),
  );
}
