import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../core/models.dart';
import 'style.dart';

typedef _Key = (String id, int size, DateTime? modified);

/// 최근에 본 썸네일만 메모리에 둔다.
class ThumbCache {
  /// 크게 보는 사진은 한 장이 격자 사진 수십 장만큼 커서 몇 장만 둔다.
  static const _maxSmall = 600, _maxLarge = 24;
  static final _small = <_Key, Future<Uint8List?>>{}, _large = <_Key, Future<Uint8List?>>{};

  /// 다른 앱에서 사진을 고치면 [modified]가 달라져 새로 읽는다.
  static Future<Uint8List?> get(BuildContext context, String id, int size, DateTime? modified) {
    final data = size > 480 ? _large : _small;
    final key = (id, size, modified);
    var hit = data.remove(key);
    if (hit == null) {
      final read = hit = ModelScope.read(context).thumbnail(id, size);
      // 못 읽은 것은 기억하지 않는다(iCloud에서 아직 못 받은 사진).
      read.then((bytes) {
        if (bytes == null && identical(data[key], read)) data.remove(key);
      }).ignore();
    }
    data[key] = hit;
    if (data.length > (size > 480 ? _maxLarge : _maxSmall)) data.remove(data.keys.first);
    return hit;
  }

  static void clear() {
    _small.clear();
    _large.clear();
  }
}

class PhotoThumb extends StatefulWidget {
  const PhotoThumb(this.id, {super.key, this.size = 240, this.fit = BoxFit.cover});

  final String id;
  final int size;
  final BoxFit fit;

  @override
  State<PhotoThumb> createState() => _ThumbState();
}

class _ThumbState extends State<PhotoThumb> {
  DateTime? get _stamp => ModelScope.read(context).item(widget.id)?.modifiedAt;

  late var _modified = _stamp;
  late Future<Uint8List?> _bytes = ThumbCache.get(context, widget.id, widget.size, _modified);

  @override
  void didUpdateWidget(PhotoThumb old) {
    super.didUpdateWidget(old);
    // 방금 지운 사진은 사라질 때까지 보던 그림을 그대로 둔다.
    final stamp = _stamp ?? _modified;
    if (old.id != widget.id || old.size != widget.size || stamp != _modified) {
      _modified = stamp;
      _bytes = ThumbCache.get(context, widget.id, widget.size, stamp);
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _bytes,
    builder: (context, snap) => switch (snap) {
      AsyncSnapshot(data: final bytes?) => Image.memory(
        bytes,
        fit: widget.fit,
        gaplessPlayback: true,
      ),
      AsyncSnapshot(connectionState: ConnectionState.done) => ColoredBox(
        color: context.card,
        child: LineIcon(Ic.broken, color: context.dim),
      ),
      _ => ColoredBox(color: context.card),
    },
  );
}

/// 사진 한 칸. 고르는 중에는 오른쪽 아래에 동그라미가 생긴다.
class PhotoTile extends StatelessWidget {
  const PhotoTile({
    super.key,
    required this.item,
    required this.selecting,
    required this.selected,
    required this.onTap,
    this.onLongPress,
    this.caption,
    this.radius = 0,
    this.thumb = 240,
    this.tiny = false,
  });

  final PhotoItem item;
  final bool selecting, selected;
  final VoidCallback onTap;
  final VoidCallback? onLongPress;
  final String? caption;
  final double radius;

  /// 불러올 그림의 크기.
  final int thumb;

  /// 글자를 얹으면 사진을 가릴 만큼 작은 칸.
  final bool tiny;

  static const _onPhoto = TextStyle(
    color: Colors.white,
    fontSize: 12,
    fontWeight: FontWeight.w600,
    shadows: [Shadow(color: Colors.black87, blurRadius: 4)],
  );

  String get _length =>
      '${item.duration.inMinutes}:${'${item.duration.inSeconds % 60}'.padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selecting ? selected : null,
    label: '${item.isVideo ? tr('동영상') : tr('사진')} ${monthDay(item.createdAt)}',
    child: GestureDetector(
      onTap: onTap,
      onLongPress: onLongPress,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: Stack(
            fit: StackFit.expand,
            children: [
              PhotoThumb(item.id, size: thumb),
              // 배경과 같은 색의 캡처가 묻히지 않게 한다.
              DecoratedBox(
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(radius),
                  border: Border.all(color: context.ink.withValues(alpha: 0.08), width: 0.5),
                ),
              ),
              if (selected) ColoredBox(color: context.paper.withValues(alpha: 0.5)),
              if (caption != null && !tiny)
                Positioned(left: 6, bottom: 5, child: Text(caption!, style: _onPhoto)),
              if (item.isVideo && !selecting && !tiny)
                Positioned(right: 6, bottom: 5, child: Text(_length, style: _onPhoto)),
              if (selecting)
                Positioned(
                  right: 5,
                  bottom: 5,
                  child: Container(
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: selected ? Colors.black : Colors.black26,
                      border: Border.all(color: Colors.white, width: 1.5),
                    ),
                    child: selected
                        ? const LineIcon(Ic.check, color: Colors.white, size: 15)
                        : null,
                  ),
                ),
            ],
          ),
        ),
      ),
    ),
  );
}
