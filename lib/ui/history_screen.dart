import 'package:material_ui/material_ui.dart';

import '../core/history.dart';
import '../core/lang.dart';
import 'style.dart';

/// 언제 무엇을 정리했는지.
class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});

  static String _spent(int seconds) => switch ((seconds ~/ 60, seconds % 60)) {
    (0, final s) => tr('{0}초', [s]),
    (final m, 0) => tr('{0}분', [m]),
    (final m, final s) => tr('{0}분 {1}초', [m, s]),
  };

  static (String, String, String?) _words(HistoryEntry e) => switch (e.deed) {
    Deed.scan => (
      Ic.albums,
      tr('사진 {0}장 정리', [count(e.photos)]),
      [if (e.seconds > 0) _spent(e.seconds), if (e.stopped) tr('도중에 멈춤')].join(' · '),
    ),
    Deed.trash => (
      Ic.trash,
      tr('사진 {0}장 지움', [count(e.photos)]),
      e.bytes == null ? '' : size(e.bytes!),
    ),
    Deed.restore => (Ic.undo, tr('사진 {0}장 되돌림', [count(e.photos)]), ''),
    Deed.albums => (
      Ic.tidy,
      tr('휴대폰에 앨범 {0}개 만듦', [count(e.albums)]),
      tr('사진 {0}장', [count(e.photos)]),
    ),
  };

  @override
  Widget build(BuildContext context) {
    final all = ModelScope.of(context).history;
    final freed = all.where((e) => e.deed == Deed.trash).fold(0, (n, e) => n + (e.bytes ?? 0));
    return Scaffold(
      extendBody: true,
      bottomNavigationBar: const BarSpot(),
      appBar: AppBar(),
      body: all.isEmpty
          ? Center(
              child: Text(tr('아직 기록이 없어요'), style: context.body.copyWith(color: context.dim)),
            )
          : ListView.builder(
              padding: EdgeInsets.fromLTRB(spare(context), 0, spare(context), listEnd(context)),
              itemCount: all.length,
              itemBuilder: (context, i) {
                final e = all[i];
                final (icon, title, detail) = _words(e);
                final first = i == 0 || fullDate(all[i - 1].at) != fullDate(e.at);
                final last = i == all.length - 1 || fullDate(all[i + 1].at) != fullDate(e.at);
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (i == 0)
                      PageHead(
                        tr('정리 기록'),
                        sub: freed > 0 ? tr('지금까지 {0}를 비웠어요', [size(freed)]) : null,
                      ),
                    if (first)
                      Padding(
                        padding: EdgeInsets.fromLTRB(20, i == 0 ? 4 : context.between, 20, 6),
                        child: Text(
                          fullDate(e.at),
                          style: context.note.copyWith(color: context.dim),
                        ),
                      ),
                    ListRow(
                      icon: icon,
                      title: title,
                      note: [clock(e.at), if (detail!.isNotEmpty) detail].join(' · '),
                      last: last,
                      plain: true,
                    ),
                  ],
                );
              },
            ),
    );
  }
}
