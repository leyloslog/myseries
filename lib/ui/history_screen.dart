import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/history.dart';
import 'style.dart';

/// 언제 무엇을 정리했는지.
class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});

  static String _time(DateTime t) =>
      '${t.hour < 12 ? '오전' : '오후'} ${(t.hour + 11) % 12 + 1}:${t.minute.toString().padLeft(2, '0')}';

  static String _spent(int seconds) => seconds < 60
      ? '$seconds초'
      : '${seconds ~/ 60}분${seconds % 60 == 0 ? '' : ' ${seconds % 60}초'}';

  static (IconData, String, String?) _words(HistoryEntry e) => switch (e.deed) {
    Deed.scan => (
      CupertinoIcons.square_grid_2x2,
      '사진 ${count(e.photos)}장 정리',
      [if (e.seconds > 0) _spent(e.seconds), if (e.stopped) '도중에 멈춤'].join(' · '),
    ),
    Deed.trash => (
      CupertinoIcons.trash,
      '사진 ${count(e.photos)}장 삭제',
      e.bytes == null ? '' : size(e.bytes!),
    ),
    Deed.restore => (CupertinoIcons.arrow_uturn_left, '사진 ${count(e.photos)}장 되돌림', ''),
    Deed.albums => (
      CupertinoIcons.rectangle_stack,
      '휴대폰에 앨범 ${count(e.albums)}개 만듦',
      '사진 ${count(e.photos)}장',
    ),
  };

  @override
  Widget build(BuildContext context) {
    final all = ModelScope.of(context).history;
    final freed = all.where((e) => e.deed == Deed.trash).fold(0, (n, e) => n + (e.bytes ?? 0));
    String day(DateTime t) => '${t.year}년 ${t.month}월 ${t.day}일';
    return Scaffold(
      appBar: AppBar(title: const Text('정리 기록')),
      body: all.isEmpty
          ? Center(
              child: Text('아직 기록이 없어요', style: body.copyWith(color: context.dim)),
            )
          : ListView.builder(
              padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
              itemCount: all.length + 1,
              itemBuilder: (context, i) {
                if (i == all.length) {
                  return Center(
                    child: TextButton(
                      onPressed: () => showLicensePage(context: context, applicationName: '사진정리'),
                      child: Text('오픈소스 라이선스', style: note.copyWith(color: context.dim)),
                    ),
                  );
                }
                final e = all[i];
                final (icon, title, detail) = _words(e);
                final first = i == 0 || day(all[i - 1].at) != day(e.at);
                final last = i == all.length - 1 || day(all[i + 1].at) != day(e.at);
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (i == 0 && freed > 0)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 8, 20, 4),
                        child: Text('지금까지 ${size(freed)}를 비웠어요', style: sectionTitle),
                      ),
                    if (first)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 22, 20, 4),
                        child: Text(day(e.at), style: note.copyWith(color: context.dim)),
                      ),
                    ListRow(
                      icon: icon,
                      title: title,
                      note: [_time(e.at), if (detail!.isNotEmpty) detail].join(' · '),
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
