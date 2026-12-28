import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/models.dart';
import '../data/gallery.dart';
import 'style.dart';

/// 앱에서 나눈 앨범을 골라 휴대폰 갤러리에도 만든다.
class MakeAlbumsScreen extends StatefulWidget {
  const MakeAlbumsScreen({super.key});

  @override
  State<MakeAlbumsScreen> createState() => _MakeAlbumsScreenState();
}

class _MakeAlbumsScreenState extends State<MakeAlbumsScreen> {
  // 분류하지 못한 사진만 모인 앨범은 처음에 빼 둔다.
  final _off = {PhotoCategory.unsure.label, SubKind.other.albumName};
  var _busy = false;

  Future<void> _make(List<Album> picked) async {
    final m = ModelScope.read(context);
    final nav = Navigator.of(context);
    final messenger = ScaffoldMessenger.of(context)..clearSnackBars();
    setState(() => _busy = true);
    var failed = false, n = 0;
    try {
      n = await m.makeAlbums(picked);
    } catch (e) {
      debugPrint('앨범 만들기 실패: $e');
      failed = true;
    }
    if (mounted) setState(() => _busy = false);
    if (failed) {
      messenger.showSnackBar(
        const SnackBar(content: Text('앨범을 만들지 못했어요. 모든 사진 접근을 허용했는지 확인해 주세요.')),
      );
    } else if (n > 0) {
      messenger.showSnackBar(
        SnackBar(content: Text('앨범 ${count(picked.length)}개에 사진 ${count(n)}장을 넣었어요')),
      );
      if (mounted) nav.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final albums = m.albums;
    final picked = [
      for (final a in albums)
        if (!_off.contains(a.name)) a,
    ];
    return Scaffold(
      appBar: AppBar(
        title: const Text('휴대폰에 앨범 만들기'),
        actions: [
          TextButton(
            onPressed: _busy
                ? null
                : () => setState(
                    () => picked.length == albums.length
                        ? _off.addAll([for (final a in albums) a.name])
                        : _off.clear(),
                  ),
            child: Text(picked.length == albums.length ? '모두 해제' : '모두 선택'),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
            child: Text(
              m.gallery.albumsMoveFiles
                  ? '갤러리에 앨범이 생기고 사진 파일이 그 앨범으로 옮겨져요. 한 장은 한 앨범에만 들어가서, '
                        '여행 앨범부터 채워요. 옮긴 뒤에는 앱에서 한 번에 되돌릴 수 없어요.'
                  : '사진 앱에 ‘사진정리’ 폴더가 생기고 그 안에 앨범이 만들어져요. 사진은 원래 자리에도 '
                        '그대로 있고, 용량도 늘지 않아요.',
              style: note.copyWith(color: context.dim),
            ),
          ),
          for (final a in albums)
            Semantics(
              checked: !_off.contains(a.name),
              child: ListRow(
                title: a.name,
                value: count(a.ids.length),
                icon: _off.contains(a.name)
                    ? CupertinoIcons.circle
                    : CupertinoIcons.checkmark_circle_fill,
                onTap: _busy
                    ? null
                    : () => setState(() {
                        if (!_off.remove(a.name)) _off.add(a.name);
                      }),
                last: a == albums.last,
              ),
            ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(20, 10, 20, 16),
        child: FilledButton(
          onPressed: picked.isEmpty || _busy ? null : () => _make(picked),
          child: Text(
            _busy
                ? '만드는 중'
                : picked.isEmpty
                ? '선택한 앨범이 없어요'
                : '앨범 ${count(picked.length)}개 만들기',
          ),
        ),
      ),
    );
  }
}
