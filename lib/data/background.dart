import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'tidy_model.dart';

/// 앱을 나가 있어도 정리가 이어지게 휴대폰에 알린다.
///
/// Android는 알림이 떠 있는 동안 계속 돌고(ScanService.kt), iOS는 26부터 진행 상황을 띄운 채
/// 이어지고 그 전 버전은 시스템이 허락하는 동안만 돈다(BackgroundScan.swift).
class Background {
  static const _channel = MethodChannel('photo_tidy/background');

  static Future<void> _tell(String what, TidyModel m) async {
    try {
      await _channel.invokeMethod<void>(what, {
        'done': m.scanDone,
        'total': m.scanTotal,
        'away': WidgetsBinding.instance.lifecycleState != AppLifecycleState.resumed,
      });
    } on PlatformException catch (e) {
      debugPrint('백그라운드 알림 실패: $e'); // 앱을 켜 두면 정리에는 지장이 없다.
    } on MissingPluginException {
      // 웹 체험판과 테스트
    }
  }

  /// [work]를 하는 동안 진행 상황을 1초에 한 번 알린다.
  static Future<void> during(TidyModel m, Future<void> Function() work) async {
    final since = Stopwatch()..start();
    var told = false;
    void report() {
      if (!m.scanning || (told && since.elapsedMilliseconds < 1000)) return;
      since.reset();
      _tell(told ? 'progress' : 'start', m);
      told = true;
    }

    m.addListener(report);
    try {
      await work();
    } finally {
      m.removeListener(report);
      if (told) await _tell('finish', m);
    }
  }
}
