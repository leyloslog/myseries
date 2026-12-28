import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../core/models.dart';
import '../core/trips.dart';
import 'style.dart';

/// 아래에서 올라오는 목록. 고른 값을 돌려준다.
Future<T?> pickFrom<T>(
  BuildContext context,
  List<({T value, String title, String? note, IconData? icon})> rows, {
  String? title,
}) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  builder: (context) => SafeArea(
    minimum: const EdgeInsets.symmetric(vertical: 14),
    child: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 6, 20, 8),
              child: Text(title, style: body.copyWith(fontWeight: FontWeight.w600)),
            ),
          for (final r in rows)
            ListRow(
              title: r.title,
              note: r.note,
              icon: r.icon,
              onTap: () => Navigator.pop(context, r.value),
              last: r == rows.last,
            ),
        ],
      ),
    ),
  ),
);

/// 새 이름을 묻는다. 취소하면 null.
Future<String?> askName(BuildContext context, String now) => showDialog<String>(
  context: context,
  builder: (_) => ModelScope(model: ModelScope.read(context), child: _NameDialog(now)),
);

class _NameDialog extends StatefulWidget {
  const _NameDialog(this.now);

  final String now;

  @override
  State<_NameDialog> createState() => _NameDialogState();
}

class _NameDialogState extends State<_NameDialog> {
  late final _name = TextEditingController(text: widget.now)
    ..selection = TextSelection(baseOffset: 0, extentOffset: widget.now.length);
  String? _problem;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  void _done() {
    final name = _name.text.trim();
    final problem = ModelScope.read(context).nameProblem(name, now: widget.now);
    problem == null ? Navigator.pop(context, name) : setState(() => _problem = problem);
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    backgroundColor: Theme.of(context).bottomSheetTheme.backgroundColor,
    surfaceTintColor: Colors.transparent,
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
    title: Text(tr('이름 바꾸기'), style: body.copyWith(fontWeight: FontWeight.w600)),
    content: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          TextField(
            controller: _name,
            autofocus: true,
            maxLength: 30,
            style: body,
            cursorColor: context.ink,
            onSubmitted: (_) => _done(),
            decoration: InputDecoration(
              errorText: _problem,
              counterText: '',
              enabledBorder: UnderlineInputBorder(borderSide: BorderSide(color: context.faint)),
              focusedBorder: UnderlineInputBorder(borderSide: BorderSide(color: context.ink)),
            ),
          ),
          if (ModelScope.read(context).isOnPhone(widget.now))
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Text(
                tr('휴대폰에 이미 만든 앨범의 이름은 바뀌지 않아요. 다시 만들면 새 이름으로 하나 더 생겨요.'),
                style: note.copyWith(color: context.dim),
              ),
            ),
        ],
      ),
    ),
    actions: [
      TextButton(onPressed: () => Navigator.pop(context), child: Text(tr('취소'))),
      TextButton(onPressed: _done, child: Text(tr('바꾸기'))),
    ],
  );
}

enum _Do { swipe, rename, merge, split, reset, notTrip }

/// 앨범 화면의 더 보기 메뉴. 한 장씩 정리를 고르면 [onSwipe]를 부르고,
/// 여행 이름이 달라지면 [onTrip]에 새 이름을 준다.
Future<void> openAlbumMenu(
  BuildContext context, {
  PhotoCategory? category,
  SubKind? kind,
  String? trip,
  required VoidCallback onSwipe,
  required ValueChanged<String?> onTrip,
}) async {
  final m = ModelScope.read(context);
  final t = trip == null ? null : m.trips.firstWhere((t) => t.name == trip);
  final others = [
    for (final o in m.trips)
      if (o.name != trip) o,
  ];
  final days = t == null ? const <(DateTime, int)>[] : _days(t, (id) => m.item(id)!.createdAt);

  final what = await pickFrom<_Do>(context, [
    (value: _Do.swipe, title: tr('한 장씩 정리'), note: null, icon: CupertinoIcons.square_stack),
    (value: _Do.rename, title: tr('이름 바꾸기'), note: null, icon: CupertinoIcons.pencil),
    if (t != null) ...[
      if (others.isNotEmpty)
        (value: _Do.merge, title: tr('다른 여행과 합치기'), note: null, icon: CupertinoIcons.arrow_merge),
      if (days.length > 1)
        (value: _Do.split, title: tr('여행 둘로 나누기'), note: null, icon: CupertinoIcons.arrow_branch),
      if (t.edited)
        (
          value: _Do.reset,
          title: tr('처음 묶음으로 되돌리기'),
          note: tr('합치거나 나누고 바꾼 이름을 취소해요'),
          icon: CupertinoIcons.arrow_uturn_left,
        ),
      (
        value: _Do.notTrip,
        title: tr('여행이 아니에요'),
        note: tr('회사나 본가처럼 자주 가는 곳이면, 앞으로 이 근처는 여행으로 묶지 않아요'),
        icon: CupertinoIcons.briefcase,
      ),
    ],
  ]);
  if (what == null || !context.mounted) return;

  switch (what) {
    case _Do.swipe:
      onSwipe();
    case _Do.rename:
      final now = trip ?? (kind != null ? m.kindLabel(kind) : m.labelOf(category!));
      final name = await askName(context, now);
      if (name == null || name == now) return;
      if (trip == null) return m.renameCategory(category!, kind, name);
      final saved = m.renameTrip(trip, name);
      onTrip(name);
      await saved;
    case _Do.merge:
      final other = await pickFrom<String>(context, title: tr('‘{0}’에 합칠 여행', [trip!]), [
        for (final o in others)
          (
            value: o.name,
            title: o.name,
            note: tr('{0} · {1}장', [period(o.start, o.end), count(o.ids.length)]),
            icon: null,
          ),
      ]);
      if (other != null) await m.mergeTrips(trip, other);
    case _Do.split:
      final day = await pickFrom<DateTime>(context, title: tr('두 번째 여행이 시작하는 날'), [
        for (final (d, n) in days.skip(1))
          (value: d, title: monthDay(d), note: tr('이날 사진 {0}장', [count(n)]), icon: null),
      ]);
      if (day == null) return;
      await m.splitTrip(trip!, day);
      onTrip(null);
    case _Do.notTrip:
      final messenger = ScaffoldMessenger.of(context)..clearSnackBars();
      final saved = m.markNotTrip(trip!);
      onTrip(null);
      final place = await saved;
      messenger.showSnackBar(
        SnackBar(
          persist: false,
          content: Text(tr('‘{0}’ 근처는 이제 여행으로 묶지 않아요', [place.name])),
          action: SnackBarAction(label: tr('되돌리기'), onPressed: () => m.allowTrip(place)),
        ),
      );
    case _Do.reset:
      final saved = m.resetTrip(trip!);
      onTrip(null);
      await saved;
  }
}

/// 여행의 날짜와 그날 사진 수. 이른 날부터.
List<(DateTime, int)> _days(Trip t, DateTime Function(String) at) {
  final n = <DateTime, int>{};
  for (final id in t.ids.reversed) {
    final d = at(id);
    n.update(DateTime(d.year, d.month, d.day), (v) => v + 1, ifAbsent: () => 1);
  }
  return [for (final e in n.entries) (e.key, e.value)];
}
