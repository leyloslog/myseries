import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'flick.dart' show PhotoTag;
import 'style.dart';
import 'thumb.dart';

/// 크게 보는 동영상. 누르면 재생하고, 다시 누르면 멈춘다. 옆으로 넘어가면 저절로 꺼진다.
class VideoPlay extends StatefulWidget {
  const VideoPlay(this.id, {super.key, this.live = true, this.wrap});

  final String id;

  /// 지금 보고 있는 동영상인지. 아니면 그림만 보인다.
  final bool live;

  /// 그림에만 씌울 것(확대). 단추와 막대는 함께 커지지 않는다.
  final Widget Function(Widget picture)? wrap;

  @override
  State<VideoPlay> createState() => _VideoPlayState();
}

class _VideoPlayState extends State<VideoPlay> {
  late final TidyModel _m = ModelScope.read(context);
  VideoPlayerController? _video;
  var _opening = false, _failed = false, _playing = false;

  /// 막대를 끄는 동안의 자리.
  double? _drag;
  var _seeking = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // '지울 사진 확인'처럼 다른 화면이 위에 뜨면 멈춘다.
    if (!(ModalRoute.isCurrentOf(context) ?? true) && _playing) unawaited(_video?.pause());
  }

  @override
  void didUpdateWidget(VideoPlay old) {
    super.didUpdateWidget(old);
    if (old.live && !widget.live) _close();
  }

  @override
  void dispose() {
    _close();
    super.dispose();
  }

  void _close() {
    final video = _video;
    if (video == null && !_opening) return;
    _video = null;
    _opening = false;
    _drag = null;
    if (_playing) _awake(false);
    _playing = false;
    final m = _m;
    unawaited(
      () async {
        video?.removeListener(_changed);
        await video?.dispose();
        await m.gallery.closeVideo();
      }().catchError((_) {}),
    );
  }

  /// 재생하는 동안 화면이 꺼지지 않게 한다. 정리 중이면 정리가 켜 둔 것을 끄지 않는다.
  void _awake(bool on) {
    if (on || !_m.scanning) unawaited(WakelockPlus.toggle(enable: on).catchError((_) {}));
  }

  void _changed() {
    final v = _video?.value;
    if (v == null || !mounted) return;
    if (v.hasError && !_failed) return setState(() => _failed = true);
    if (v.isPlaying != _playing) {
      setState(() => _playing = v.isPlaying);
      _awake(_playing);
    }
  }

  Future<void> _tap() async {
    if (_opening) return;
    final video = _video;
    if (video == null || _failed) return _open();
    await (video.value.isPlaying ? video.pause() : video.play());
  }

  Future<void> _open() async {
    if (_video != null) _close();
    setState(() {
      _opening = true;
      _failed = false;
    });
    // 원본을 바로 못 열면 복사본을 만들어 한 번 더 해 본다.
    for (final copy in [false, true]) {
      VideoPlayerController? video;
      try {
        final uri = await _m.gallery.openVideo(widget.id, copy: copy);
        if (!mounted || !_opening) return;
        if (uri == null) continue;
        video = uri.isScheme('content')
            ? VideoPlayerController.contentUri(uri)
            : VideoPlayerController.networkUrl(uri);
        await video.initialize();
        if (!mounted || !_opening) {
          unawaited(video.dispose());
          return;
        }
        video.addListener(_changed);
        setState(() {
          _video = video;
          _opening = false;
        });
        if (ModalRoute.of(context)?.isCurrent ?? true) await video.play();
        return;
      } catch (_) {
        unawaited(video?.dispose().catchError((_) {}));
        if (!mounted || !_opening) return;
      }
    }
    setState(() {
      _opening = false;
      _failed = true;
    });
  }

  Future<void> _seek(double ms) async {
    setState(() => _drag = ms);
    // 끄는 동안 옮기라는 요청이 쌓이지 않게 하나씩, 늘 마지막 자리로 보낸다.
    if (_seeking) return;
    _seeking = true;
    try {
      double? to;
      while (mounted && _drag != null && _drag != to) {
        to = _drag;
        await _video?.seekTo(Duration(milliseconds: to!.round()));
      }
    } finally {
      _seeking = false;
    }
  }

  static String _clock(Duration d) {
    final s = '${d.inSeconds % 60}'.padLeft(2, '0');
    return d.inHours > 0
        ? '${d.inHours}:${'${d.inMinutes % 60}'.padLeft(2, '0')}:$s'
        : '${d.inMinutes}:$s';
  }

  @override
  Widget build(BuildContext context) {
    final video = _video, wrap = widget.wrap;
    final picture = ColoredBox(
      color: context.paper,
      child: Stack(
        fit: StackFit.expand,
        children: [
          PhotoThumb(widget.id, size: 1600, fit: BoxFit.contain),
          if (video != null)
            Center(
              child: AspectRatio(
                aspectRatio: video.value.aspectRatio,
                // 웹에서는 동영상이 누르기를 가로챈다.
                child: IgnorePointer(child: VideoPlayer(video)),
              ),
            ),
        ],
      ),
    );
    final whole = Stack(
      fit: StackFit.expand,
      children: [
        wrap == null ? picture : wrap(picture),
        if (_opening || _failed)
          Align(
            alignment: const Alignment(0, 0.94),
            child: IgnorePointer(
              child: PhotoTag(_opening ? tr('동영상을 불러오는 중') : tr('이 동영상은 재생할 수 없어요')),
            ),
          )
        else if (video != null)
          Align(alignment: Alignment.bottomCenter, child: _bar(video)),
        if (!_playing && !_opening)
          Center(
            child: Semantics(
              button: true,
              label: tr('재생'),
              child: const Glass(
                child: SizedBox.square(
                  dimension: 64,
                  child: Center(child: LineIcon(Ic.play, size: 30)),
                ),
              ),
            ),
          ),
      ],
    );
    return widget.live
        ? GestureDetector(behavior: HitTestBehavior.opaque, onTap: _tap, child: whole)
        : whole;
  }

  Widget _bar(VideoPlayerController video) => Padding(
    padding: const EdgeInsets.fromLTRB(24, 0, 24, 12),
    child: Glass(
      child: SizedBox(
        height: 44,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ValueListenableBuilder(
            valueListenable: video,
            builder: (context, v, _) {
              final end = v.duration.inMilliseconds.toDouble();
              final at = (_drag ?? v.position.inMilliseconds.toDouble()).clamp(0.0, end);
              final style = context.note.copyWith(
                fontFeatures: const [FontFeature.tabularFigures()],
              );
              return Row(
                children: [
                  Text(_clock(Duration(milliseconds: at.round())), style: style),
                  Expanded(
                    child: SliderTheme(
                      data: SliderThemeData(
                        trackHeight: 2,
                        activeTrackColor: context.ink,
                        inactiveTrackColor: context.line,
                        thumbColor: context.ink,
                        thumbShape: const RoundSliderThumbShape(
                          enabledThumbRadius: 6,
                          elevation: 0,
                          pressedElevation: 0,
                        ),
                        overlayShape: const RoundSliderOverlayShape(overlayRadius: 14),
                        overlayColor: Colors.transparent,
                      ),
                      child: Slider(
                        value: at,
                        max: end > 0 ? end : 1,
                        semanticFormatterCallback: (x) => _clock(Duration(milliseconds: x.round())),
                        onChanged: _seek,
                        onChangeEnd: (x) async {
                          await _seek(x);
                          if (mounted) setState(() => _drag = null);
                        },
                      ),
                    ),
                  ),
                  Text(_clock(v.duration), style: style),
                ],
              );
            },
          ),
        ),
      ),
    ),
  );
}
