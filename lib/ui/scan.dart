import 'dart:async';

import 'package:wakelock_plus/wakelock_plus.dart';

import '../data/background.dart';
import '../data/reminder.dart';
import '../data/tidy_model.dart';

/// 분석한다. [range]가 없으면 새 사진만. 앱을 보고 있는 동안은 화면이 꺼지지 않게 하고, 나가도 이어지게 한다.
Future<void> scanAwake(TidyModel model, [ScanRange? range]) async {
  // 켜 두기에 실패해도 분석에는 지장이 없다.
  unawaited(WakelockPlus.enable().catchError((_) {}));
  try {
    await Background.during(model, () => range == null ? model.scanNew() : model.scan(range));
  } finally {
    unawaited(WakelockPlus.disable().catchError((_) {}));
    unawaited(Reminder.sync(model));
  }
}
