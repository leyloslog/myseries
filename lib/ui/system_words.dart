import 'package:cupertino_ui/cupertino_ui.dart'
    show CupertinoLocalizations, DefaultCupertinoLocalizations;
import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';

/// 시스템이 붙이는 짧은 말(뒤로 버튼 설명, 글자 붙여넣기 메뉴)을 앱과 같은 언어로 보여준다.
const systemWords = <LocalizationsDelegate<Object>>[
  _Delegate<MaterialLocalizations>(_Material()),
  _Delegate<CupertinoLocalizations>(_Cupertino()),
];

class _Material extends DefaultMaterialLocalizations {
  const _Material();

  @override
  String get backButtonTooltip => tr('뒤로');
  @override
  String get closeButtonTooltip => tr('닫기');
  @override
  String get cutButtonLabel => tr('잘라내기');
  @override
  String get copyButtonLabel => tr('복사');
  @override
  String get pasteButtonLabel => tr('붙여넣기');
  @override
  String get selectAllButtonLabel => tr('모두 선택');
  @override
  String get modalBarrierDismissLabel => tr('닫기');
  @override
  String get scrimLabel => tr('닫기');
  @override
  String get dialogLabel => tr('알림');
  @override
  String get alertDialogLabel => tr('알림');
}

class _Cupertino extends DefaultCupertinoLocalizations {
  const _Cupertino();

  @override
  String get cutButtonLabel => tr('잘라내기');
  @override
  String get copyButtonLabel => tr('복사');
  @override
  String get pasteButtonLabel => tr('붙여넣기');
  @override
  String get selectAllButtonLabel => tr('모두 선택');
  @override
  String get modalBarrierDismissLabel => tr('닫기');
  @override
  String get alertDialogLabel => tr('알림');
}

class _Delegate<T extends Object> extends LocalizationsDelegate<T> {
  const _Delegate(this.words);

  final T words;

  @override
  bool isSupported(Locale locale) => true;
  @override
  Future<T> load(Locale locale) => SynchronousFuture(words);
  @override
  bool shouldReload(_Delegate<T> old) => false;
}
