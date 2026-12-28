import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'tidy_model.dart';

/// 마지막으로 정리한 뒤 새 사진이 쌓이면 알림을 띄우게 휴대폰에 맡긴다.
/// 세는 일은 하루에 한 번쯤 앱 밖에서 한다(NewPhotosJob.kt, NewPhotos.swift).
class Reminder {
  static const _channel = MethodChannel('photo_tidy/reminder');

  static Future<void> sync(TidyModel m, {int atLeast = TidyModel.remindAt}) async {
    final since = m.lastScan;
    try {
      await _channel.invokeMethod<void>('set', {
        'on': m.remind && since != null,
        'since': since?.millisecondsSinceEpoch ?? 0,
        'atLeast': atLeast,
      });
    } on PlatformException catch (e) {
      debugPrint('새 사진 알림 설정 실패: $e');
    } on MissingPluginException {
      // 웹 체험판과 테스트
    }
  }
}
