import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/gallery.dart';
import '../data/tidy_model.dart';
import 'home_screen.dart';
import 'system_words.dart';
import 'style.dart';

class TidyApp extends StatefulWidget {
  const TidyApp({super.key, required this.model, this.navigatorKey, this.speaks});

  final TidyModel model;
  final GlobalKey<NavigatorState>? navigatorKey;

  /// 정해 두면 휴대폰의 언어 대신 이 언어를 쓴다(체험판).
  final Lang? speaks;

  /// 휴대폰에서 고른 언어.
  static Lang get phoneLang => Lang.pick([
    for (final l in WidgetsBinding.instance.platformDispatcher.locales)
      (l.languageCode, l.scriptCode, l.countryCode),
  ]);

  @override
  State<TidyApp> createState() => _TidyAppState();
}

extension on Lang {
  Locale get locale =>
      Locale.fromSubtags(languageCode: code, scriptCode: script, countryCode: country);
}

class _TidyAppState extends State<TidyApp> with WidgetsBindingObserver {
  late final _navigator = widget.navigatorKey ?? GlobalKey<NavigatorState>();

  // 다른 앱에서 사진을 찍거나 지우고 돌아오면 목록을 새로 맞춘다.
  late final _lifecycle = AppLifecycleListener(onResume: _onResume);

  Future<void> _onResume() async {
    widget.model.access == GalleryAccess.denied
        ? await widget.model.start()
        : await widget.model.refresh();
  }

  @override
  void initState() {
    super.initState();
    _lifecycle;
    WidgetsBinding.instance.addObserver(this);
    lang = widget.speaks ?? TidyApp.phoneLang;
  }

  @override
  void didUpdateWidget(TidyApp old) {
    super.didUpdateWidget(old);
    _speak();
  }

  /// 앱을 켠 채로 휴대폰의 언어를 바꿨을 때.
  @override
  void didChangeLocales(List<Locale>? locales) => _speak();

  void _speak() {
    final to = widget.speaks ?? TidyApp.phoneLang;
    if (to == lang) return;
    setState(() => lang = to);
    widget.model.relearnPlaces();
    // 여행 이름이 바뀌므로 열어 둔 앨범 대신 첫 화면에서 다시 시작한다.
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _navigator.currentState?.popUntil((r) => r.isFirst),
    );
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _lifecycle.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ModelScope(
    model: widget.model,
    child: MaterialApp(
      title: tr('사진정리'),
      debugShowCheckedModeBanner: false,
      localizationsDelegates: systemWords,
      locale: lang.locale,
      supportedLocales: [for (final l in Lang.values) l.locale],
      navigatorKey: _navigator,
      // 체험판을 컴퓨터에서 볼 때 마우스로도 밀 수 있게 한다.
      scrollBehavior: const MaterialScrollBehavior().copyWith(
        dragDevices: PointerDeviceKind.values.toSet(),
      ),
      // 앱바가 없는 화면에서도 상태 표시줄 글자가 보이게 한다.
      builder: (context, child) => AnnotatedRegion(
        value: Theme.of(context).brightness == Brightness.dark
            ? SystemUiOverlayStyle.light
            : SystemUiOverlayStyle.dark,
        child: child!,
      ),
      // 휴대폰의 라이트·다크 설정을 따른다.
      theme: buildTheme(Brightness.light, context.type),
      darkTheme: buildTheme(Brightness.dark, context.type),
      home: const HomeScreen(),
    ),
  );
}
