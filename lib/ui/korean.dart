import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

/// 시스템이 붙이는 짧은 말(뒤로 버튼 설명, 글자 붙여넣기 메뉴)을 한국어로 보여준다.
class Korean extends DefaultMaterialLocalizations {
  const Korean();

  static const delegate = _Delegate();

  @override
  String get backButtonTooltip => '뒤로';
  @override
  String get closeButtonTooltip => '닫기';
  @override
  String get cutButtonLabel => '잘라내기';
  @override
  String get copyButtonLabel => '복사';
  @override
  String get pasteButtonLabel => '붙여넣기';
  @override
  String get selectAllButtonLabel => '모두 선택';
  @override
  String get modalBarrierDismissLabel => '닫기';
  @override
  String get scrimLabel => '닫기';
  @override
  String get dialogLabel => '알림';
  @override
  String get alertDialogLabel => '알림';
}

class _Delegate extends LocalizationsDelegate<MaterialLocalizations> {
  const _Delegate();

  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<MaterialLocalizations> load(Locale locale) => SynchronousFuture(const Korean());
  @override
  bool shouldReload(_Delegate old) => false;
}
