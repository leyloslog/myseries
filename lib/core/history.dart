/// 정리 기록 한 줄에 남기는 일.
enum Deed { scan, trash, restore, albums }

class HistoryEntry {
  const HistoryEntry({
    required this.at,
    required this.deed,
    required this.photos,
    this.bytes,
    this.albums = 0,
    this.seconds = 0,
    this.stopped = false,
  });

  final DateTime at;
  final Deed deed;
  final int photos;

  /// 지운 사진의 용량. 모르면 null.
  final int? bytes;
  final int albums;
  final int seconds;

  /// 정리를 끝까지 하지 않고 멈췄는지.
  final bool stopped;

  Map<String, Object?> toJson() => {
    'at': at.millisecondsSinceEpoch,
    'do': deed.name,
    'n': photos,
    if (bytes != null) 'b': bytes,
    if (albums > 0) 'a': albums,
    if (seconds > 0) 's': seconds,
    if (stopped) 'x': 1,
  };

  static HistoryEntry? tryParse(Object? json) {
    try {
      final j = json! as Map<String, Object?>;
      return HistoryEntry(
        at: DateTime.fromMillisecondsSinceEpoch(j['at']! as int),
        deed: Deed.values.byName(j['do']! as String),
        photos: j['n']! as int,
        bytes: j['b'] as int?,
        albums: j['a'] as int? ?? 0,
        seconds: j['s'] as int? ?? 0,
        stopped: j['x'] == 1,
      );
    } catch (_) {
      return null;
    }
  }
}
