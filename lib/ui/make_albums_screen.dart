import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../core/models.dart';
import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'style.dart';

/// 휴대폰 갤러리에 앨범을 만들고 결과를 알린다. 만들었으면 true.
Future<bool> makeOnPhone(BuildContext context, List<Album> albums) async {
  final m = ModelScope.read(context);
  final messenger = ScaffoldMessenger.of(context)..clearSnackBars();
  try {
    final n = await m.makeAlbums(albums);
    if (n == 0) return false;
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          albums.length == 1
              ? tr('‘{0}’에 사진 {1}장을 넣었어요', [albums.single.name, count(n)])
              : tr('앨범 {0}개에 사진 {1}장을 넣었어요', [count(albums.length), count(n)]),
        ),
      ),
    );
    return true;
  } catch (e) {
    debugPrint('앨범 만들기 실패: $e');
    messenger.showSnackBar(SnackBar(content: Text(tr('앨범을 만들지 못했어요. 모든 사진 접근을 허용했는지 확인해 주세요.'))));
    return false;
  }
}

String _explain(TidyModel m) => m.gallery.albumsMoveFiles
    ? tr(
        '갤러리에 앨범이 생기고 사진 파일이 그 앨범으로 옮겨져요. 한 장은 한 앨범에만 들어가고, 여행 앨범에 넣은 사진은 종류별 앨범으로 다시 옮기지 않아요. 옮긴 뒤에는 앱에서 한 번에 되돌릴 수 없어요.',
      )
    : tr('사진 앱에 ‘사진정리’ 폴더가 생기고 그 안에 앨범이 만들어져요. 사진은 원래 자리에도 그대로 있고, 용량도 늘지 않아요.');

/// 보고 있는 앨범을 바로 휴대폰에 만드는 버튼.
class PhoneButton extends StatelessWidget {
  const PhoneButton(this.albums, {super.key});

  final List<Album> albums;

  Future<void> _ask(BuildContext context) async {
    final m = ModelScope.read(context);
    final yes = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: Theme.of(context).bottomSheetTheme.backgroundColor,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(28)),
        title: Text(
          albums.length == 1
              ? tr('‘{0}’ 앨범을 휴대폰에 만들까요?', [albums.single.name])
              : tr('휴대폰에 앨범 {0}개를 만들까요?', [count(albums.length)]),
          style: body.copyWith(fontWeight: FontWeight.w600),
        ),
        content: SingleChildScrollView(
          child: Text(
            [
              if (albums.length > 1) '${albums.map((a) => a.name).join(', ')}\n',
              _explain(m),
            ].join('\n'),
            style: TextStyle(fontSize: 13, height: 1.45, color: context.dim),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(tr('취소'))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text(tr('만들기'))),
        ],
      ),
    );
    if (yes == true && context.mounted) await makeOnPhone(context, albums);
  }

  @override
  Widget build(BuildContext context) =>
      TextButton(onPressed: () => _ask(context), child: Text(tr('휴대폰에 만들기')));
}

/// 앱에서 나눈 앨범을 골라 휴대폰 갤러리에도 만든다.
class MakeAlbumsScreen extends StatefulWidget {
  const MakeAlbumsScreen({super.key, required this.trips});

  /// 여행 앨범을 고르는지, 종류별 앨범을 고르는지.
  final bool trips;

  @override
  State<MakeAlbumsScreen> createState() => _MakeAlbumsScreenState();
}

class _MakeAlbumsScreenState extends State<MakeAlbumsScreen> {
  // 분류하지 못한 사진만 모인 앨범은 처음에 빼 둔다.
  late final _off = {
    ModelScope.read(context).labelOf(PhotoCategory.unsure),
    ModelScope.read(context).kindAlbum(SubKind.other),
  };
  var _busy = false;

  Future<void> _make(List<Album> picked) async {
    setState(() => _busy = true);
    final done = await makeOnPhone(context, picked);
    if (!mounted) return;
    setState(() => _busy = false);
    if (done) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final albums = widget.trips ? m.tripAlbums : m.albumsBy();
    final picked = [
      for (final a in albums)
        if (!_off.contains(a.name)) a,
    ];
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.trips ? tr('휴대폰에 여행 앨범 만들기') : tr('휴대폰에 앨범 만들기')),
        actions: [
          TextButton(
            onPressed: _busy
                ? null
                : () => setState(
                    () => picked.length == albums.length
                        ? _off.addAll([for (final a in albums) a.name])
                        : _off.clear(),
                  ),
            child: Text(picked.length == albums.length ? tr('모두 해제') : tr('모두 선택')),
          ),
          const SizedBox(width: 8),
        ],
      ),
      body: ListView(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 12),
            child: Text(_explain(m), style: note.copyWith(color: context.dim)),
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
                ? tr('만드는 중')
                : picked.isEmpty
                ? tr('선택한 앨범이 없어요')
                : tr('앨범 {0}개 만들기', [count(picked.length)]),
          ),
        ),
      ),
    );
  }
}
