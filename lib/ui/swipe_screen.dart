import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/album_book.dart';
import 'flick.dart';
import 'review_screen.dart';
import 'style.dart';
import 'thumb.dart';

/// 한 장씩 정리. 위로 밀면 삭제, 옆으로 넘기면 남기기.
/// 여기서는 '지울 사진'에 모으기만 하고, 확인 화면에서 한꺼번에 지운다.
class SwipeScreen extends StatefulWidget {
  const SwipeScreen({super.key, this.ids, this.title = '한 장씩 정리'});

  /// 없으면 전체 사진.
  final List<String>? ids;
  final String title;

  @override
  State<SwipeScreen> createState() => _SwipeScreenState();
}

class _SwipeScreenState extends State<SwipeScreen> with SingleTickerProviderStateMixin, Flick {
  late List<String> _deck;
  late int _at;
  late final PageController _pages;

  /// 이미 본 사진까지 처음부터 다시 보는 중.
  var _again = false;

  List<String> get _all => widget.ids ?? [for (final p in ModelScope.read(context).items) p.id];

  /// 하던 곳에서 이어지되, 앞서 본 사진도 왼쪽에 본 순서대로 두어 되짚어 볼 수 있게 한다.
  /// 다 봤으면 처음부터 다시 본다.
  @override
  void initState() {
    super.initState();
    final (seen, fresh) = ModelScope.read(context).bySeen(_all);
    _again = fresh.isEmpty;
    _deck = _again ? [..._all] : [...seen, ...fresh];
    _at = _again ? 0 : seen.length;
    _pages = PageController(initialPage: _at);
  }

  void _restart() {
    setState(() {
      _again = true;
      _deck = [..._all];
      _at = 0;
    });
    _pages.jumpToPage(0);
  }

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  void _toss() {
    if (_at >= _deck.length) return;
    flyOut(() {
      ModelScope.read(context).judge(_deck[_at], Verdict.toss);
      // 밀려난 사진 뒤에 다음 사진이 이미 보이므로 넘기는 움직임은 필요 없다.
      _pages.jumpToPage(_at + 1);
    });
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
    final picked = item != null && m.verdictOf(item.id) == Verdict.toss;
    final d = item?.createdAt;
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 60,
        actions: [
          if (!_again && item != null && left < _deck.length)
            TextButton(onPressed: _restart, child: const Text('처음부터')),
        ],
        title: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.2,
          child: Column(
            children: [
              Text(d == null ? widget.title : '${d.year}년 ${d.month}월 ${d.day}일'),
              Text(
                item == null && left == 0
                    ? '모두 봤어요'
                    : _again
                    ? '${count((_at + 1).clamp(0, _deck.length))} / ${count(_deck.length)}'
                    : item != null && m.verdictOf(item.id) != null
                    ? '이미 본 사진 · ${count(left)}장 남음'
                    : '${count(left)}장 남음',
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
          // 옆으로 넘긴 사진은 남기되, 본 것으로 적어 다음에는 그 뒤부터 이어지게 한다.
          if (i > _at && _at < _deck.length) m.judge(_deck[_at], Verdict.seen);
          setState(() => _at = i);
        },
        itemBuilder: (context, i) => i == _deck.length ? _end(tossed) : _card(i),
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 8, 20, 14),
        child: Row(
          children: [
            ToolButton(CupertinoIcons.trash, '삭제', item == null || picked ? null : _toss),
            Expanded(
              child: tossed == 0
                  ? Text(
                      '위로 밀면 삭제, 옆으로 넘기면 남기기',
                      textAlign: TextAlign.center,
                      style: note.copyWith(color: context.dim),
                    )
                  : TextButton(onPressed: _review, child: Text('지울 사진 ${count(tossed)}장 확인')),
            ),
            picked ? UntossButton(item.id) : const SizedBox(width: 48),
          ],
        ),
      ),
    );
  }

  Widget _card(int i) {
    if (i != _at) return _photo(i);
    return flickable(
      photo: _photo(i),
      behind: i + 1 < _deck.length ? _photo(i + 1) : null,
      label: '삭제',
      onUp: _toss,
      badge: ModelScope.of(context).verdictOf(_deck[i]) == Verdict.toss ? '지울 사진' : null,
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
            const Align(alignment: Alignment(0, 0.94), child: PhotoTag('동영상')),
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
        const SizedBox(height: 4),
        TextButton(onPressed: _restart, child: const Text('처음부터 다시 보기')),
      ],
    ),
  );
}

/// 한 장씩 보며 모은 사진을 확인 화면으로 보낸다. 거기서 뺀 사진은 남기기로 바꾼다.
Future<void> reviewTossed(BuildContext context) async {
  final m = ModelScope.read(context);
  final ids = m.tossed;
  m.mark(ids);
  await Navigator.of(context)
      .push(MaterialPageRoute<void>(builder: (_) => const ReviewScreen(stay: true)));
  for (final id in ids) {
    if (m.item(id) != null && !m.marked.contains(id)) m.judge(id, Verdict.keep);
  }
  m.unmark(ids);
}

/// 잘못 올린 사진을 지울 사진에서 뺀다. 이미 모은 사진을 볼 때만 보인다.
class UntossButton extends StatelessWidget {
  const UntossButton(this.id, {super.key});

  final String id;

  @override
  Widget build(BuildContext context) => ToolButton(
    CupertinoIcons.arrow_uturn_left,
    '지울 사진에서 빼기',
    () => ModelScope.read(context).judge(id, Verdict.keep),
  );
}
