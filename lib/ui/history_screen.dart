import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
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

  static (IconData, String, String?) _words(HistoryEntry e) => switch (e.deed) {
    Deed.scan => (
      CupertinoIcons.square_grid_2x2,
      tr('사진 {0}장 정리', [count(e.photos)]),
      [if (e.seconds > 0) _spent(e.seconds), if (e.stopped) tr('도중에 멈춤')].join(' · '),
    ),
    Deed.trash => (
      CupertinoIcons.trash,
      tr('사진 {0}장 지움', [count(e.photos)]),
      e.bytes == null ? '' : size(e.bytes!),
    ),
    Deed.restore => (CupertinoIcons.arrow_uturn_left, tr('사진 {0}장 되돌림', [count(e.photos)]), ''),
    Deed.albums => (
      CupertinoIcons.rectangle_stack,
      tr('휴대폰에 앨범 {0}개 만듦', [count(e.albums)]),
      tr('사진 {0}장', [count(e.photos)]),
    ),
  };

  @override
  Widget build(BuildContext context) {
    final all = ModelScope.of(context).history;
    final freed = all.where((e) => e.deed == Deed.trash).fold(0, (n, e) => n + (e.bytes ?? 0));
    return Scaffold(
      appBar: AppBar(title: Text(tr('정리 기록'))),
      body: all.isEmpty
          ? Center(
              child: Text(tr('아직 기록이 없어요'), style: body.copyWith(color: context.dim)),
            )
          : ListView.builder(
              padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
              itemCount: all.length + 1,
              itemBuilder: (context, i) {
                if (i == all.length) {
                  return Center(
                    child: TextButton(
                      onPressed: () =>
                          showLicensePage(context: context, applicationName: tr('사진정리')),
                      child: Text(tr('오픈소스 라이선스'), style: note.copyWith(color: context.dim)),
                    ),
                  );
                }
                final e = all[i];
                final (icon, title, detail) = _words(e);
                final first = i == 0 || fullDate(all[i - 1].at) != fullDate(e.at);
                final last = i == all.length - 1 || fullDate(all[i + 1].at) != fullDate(e.at);
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (i == 0 && freed > 0)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 4),
                        child: Text(tr('지금까지 {0}를 비웠어요', [size(freed)]), style: sectionTitle),
                      ),
                    if (first)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 22, 20, 4),
                        child: Text(fullDate(e.at), style: note.copyWith(color: context.dim)),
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
