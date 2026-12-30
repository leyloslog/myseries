import 'package:material_ui/material_ui.dart';

/// 아이콘 그림. 24x24 칸에 그린 선이고, 값은 SVG path다.
/// 같이 만드는 앱들(기준은 '나의 책장')과 같은 규칙으로 그린다: 굵기 1.7, 둥근 끝, 채우지 않음.
abstract final class Ic {
  static const library =
      'M8 8h12v11.5H8zM4.5 15.5V4.5H16.5M8.5 17.5l3.5-4 2.8 2.8 1.7-1.5 3 2.7M16.5 11h.01';
  static const tidy = 'M4.5 10.5h15V20h-15zM6.5 7.2h11M8.5 4h7';
  static const search = 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l4 4';
  static const settings =
      'M4 8h9M17 8h3M4 16h3M11 16h9M15 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z';
  static const bars = 'M6 20v-7M12 20V4M18 20v-10';

  static const _ring = 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z';
  static const circle = _ring;
  static const checked = '${_ring}M8.3 12.3l2.6 2.6 4.9-5.2';
  static const more = '${_ring}M8.4 12h.01M12 12h.01M15.6 12h.01';
  static const clock = '${_ring}M12 8v4.3l3 1.8';
  static const check = 'M5 12.5l4.5 4.5L19 7.5';
  static const minus = 'M6 12h12';
  static const plus = 'M6 12h12M12 6v12';
  static const close = 'M6.5 6.5l11 11M17.5 6.5l-11 11';
  static const back = 'M14.5 5l-7 7 7 7';
  static const next = 'M9.5 5l7 7-7 7';
  static const play = 'M8.5 5.5l10 6.5-10 6.5z';
  static const undo = 'M8.5 5L4 9.5 8.5 14M4.5 9.5H15a5 5 0 0 1 0 10h-5';
  static const trash = 'M4.5 7h15M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10.5 10.5v6M13.5 10.5v6';
  static const folder = 'M4 6h5.5l2 2.5H20V19H4z';
  static const oneByOne = 'M6 4h12v16H6zM12 15.5V8.5M9.2 11.2L12 8.5l2.8 2.7';
  static const similar = 'M8.5 8.5H20V20H8.5zM15.5 8.5V4H4v11.5h4.5';
  static const tray = 'M4 13.5L6.5 5h11L20 13.5V19H4zM4 13.5h5l1.2 2.5h3.6l1.2-2.5h5';
  static const fresh =
      'M10.5 5l1.8 5.2 5.2 1.8-5.2 1.8-1.8 5.2-1.8-5.2L3.5 12l5.2-1.8zM18.5 4v4M16.5 6h4';
  static const addAlbum = '${tidy}M12 12.8v5M9.5 15.3h5';
  static const lock = 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3';
  static const pencil = 'M4.5 19.5l1-4L16 5l3 3L8.5 18.5zM13.8 7.2l3 3';
  static const merge = 'M7 4v4.5l5 4.5 5-4.5V4M12 13v7M9.5 17.5L12 20l2.5-2.5';
  static const split = 'M12 20v-7L7 8.5V4M12 13l5-4.5V4M4.7 6.3L7 4l2.3 2.3M14.7 6.3L17 4l2.3 2.3';
  static const work = 'M4 8h16v11H4zM9 8V5h6v3M4 13h16';
  static const albums = 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z';
  static const broken = 'M4 5h16v14H4zM4.5 5.5l15 13';
}

/// [Ic]를 그린다. 크기와 색을 주지 않으면 주변 단추를 따른다.
class LineIcon extends StatelessWidget {
  const LineIcon(this.drawing, {super.key, this.size, this.color, this.label});

  final String drawing;
  final double? size;
  final Color? color;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final around = IconTheme.of(context);
    return Semantics(
      label: label,
      child: CustomPaint(
        size: Size.square(size ?? around.size ?? 18),
        painter: _Pen(drawing, color ?? around.color ?? const Color(0xFF000000)),
      ),
    );
  }
}

class _Pen extends CustomPainter {
  const _Pen(this.drawing, this.color);

  final String drawing;
  final Color color;

  static final _paths = <String, Path>{};

  @override
  void paint(Canvas canvas, Size size) {
    canvas
      ..save()
      ..scale(size.width / 24)
      ..drawPath(
        _paths[drawing] ??= readPath(drawing),
        Paint()
          ..color = color
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.7
          ..strokeCap = StrokeCap.round
          ..strokeJoin = StrokeJoin.round,
      )
      ..restore();
  }

  @override
  bool shouldRepaint(_Pen old) => old.drawing != drawing || old.color != color;
}

/// SVG path에서 [Ic]가 쓰는 것(M L H V A Z)만 읽는다. 호의 두 표시는 띄어 써야 한다.
Path readPath(String d) {
  final words = [for (final m in RegExp(r'[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)').allMatches(d)) m[0]!];
  final path = Path();
  final letter = RegExp('[a-zA-Z]');
  var at = Offset.zero, start = Offset.zero;
  var command = '';
  var i = 0;
  double number() => double.parse(words[i++]);
  while (i < words.length) {
    if (letter.hasMatch(words[i])) command = words[i++];
    final from = command == command.toLowerCase() ? at : Offset.zero;
    switch (command.toUpperCase()) {
      case 'M':
        start = at = from + Offset(number(), number());
        path.moveTo(at.dx, at.dy);
        command = command == 'm' ? 'l' : 'L';
      case 'L':
        at = from + Offset(number(), number());
        path.lineTo(at.dx, at.dy);
      case 'H':
        at = Offset(from.dx + number(), at.dy);
        path.lineTo(at.dx, at.dy);
      case 'V':
        at = Offset(at.dx, from.dy + number());
        path.lineTo(at.dx, at.dy);
      case 'A':
        final radius = Radius.elliptical(number(), number());
        final turn = number(), large = number() == 1, clockwise = number() == 1;
        at = from + Offset(number(), number());
        path.arcToPoint(at, radius: radius, rotation: turn, largeArc: large, clockwise: clockwise);
      case 'Z':
        path.close();
        at = start;
      default:
        throw FormatException('읽을 수 없는 그림: $command', d);
    }
  }
  return path;
}
