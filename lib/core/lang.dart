import 'words.dart';

/// 화면에 쓰는 언어. 휴대폰의 언어를 따르고, 없는 언어면 영어를 쓴다.
enum Lang {
  ko('ko', null, 'KR'),
  en('en', null, 'US'),
  ja('ja', null, 'JP'),
  hans('zh', 'Hans', 'CN'),
  hant('zh', 'Hant', 'TW');

  const Lang(this.code, this.script, this.country);
  final String code, country;
  final String? script;

  static Lang? _match(String code, String? script, String? country) => switch (code) {
    'ko' => ko,
    'en' => en,
    'ja' => ja,
    'zh' =>
      script == 'Hant' || (script == null && const {'TW', 'HK', 'MO'}.contains(country))
          ? hant
          : hans,
    _ => null,
  };

  /// 휴대폰에서 고른 언어를 앞에서부터 보고, 처음으로 쓸 수 있는 것.
  static Lang pick(Iterable<(String code, String? script, String? country)> wanted) =>
      wanted.map((w) => _match(w.$1, w.$2, w.$3)).nonNulls.firstOrNull ?? en;
}

/// 지금 언어. TidyApp이 휴대폰의 언어에 맞춰 바꾼다.
var lang = Lang.ko;

/// 한국어 문구를 지금 언어로. [args]는 {0}, {1} 자리에 들어간다. 번역은 words.dart.
/// 영어의 {s0}은 0번 값이 1이 아닐 때만 붙는 복수형 s다.
String tr(String ko, [List<Object> args = const []]) {
  final text = lang == Lang.ko ? ko : words[ko]?[lang.index - 1] ?? ko;
  if (args.isEmpty) return text;
  return text.replaceAllMapped(RegExp(r'\{(s?)(\d)\}'), (m) {
    final value = '${args[int.parse(m[2]!)]}';
    return m[1]!.isEmpty ? value : (value == '1' ? '' : 's');
  });
}

const _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', //
];

/// '12월'
String month(DateTime t) => switch (lang) {
  Lang.ko => '${t.month}월',
  Lang.en => _months[t.month - 1],
  _ => '${t.month}月',
};

/// '12월 28일'
String monthDay(DateTime t) => switch (lang) {
  Lang.ko => '${t.month}월 ${t.day}일',
  Lang.en => '${month(t)} ${t.day}',
  _ => '${t.month}月${t.day}日',
};

/// '2026년 12월 28일'
String fullDate(DateTime t) => switch (lang) {
  Lang.ko => '${t.year}년 ${monthDay(t)}',
  Lang.en => '${monthDay(t)}, ${t.year}',
  _ => '${t.year}年${monthDay(t)}',
};

/// '1월 1일 – 5일'
String period(DateTime a, DateTime b) {
  final from = monthDay(a);
  final wide = lang == Lang.ko || lang == Lang.en;
  if (a.year != b.year || a.month != b.month) {
    return wide ? '$from – ${monthDay(b)}' : '$from–${monthDay(b)}';
  }
  if (a.day == b.day) return from;
  return switch (lang) {
    Lang.ko => '$from – ${b.day}일',
    Lang.en => '$from – ${b.day}',
    _ => '$from–${b.day}日',
  };
}

/// '오후 3:20'
String clock(DateTime t) {
  final minute = t.minute.toString().padLeft(2, '0');
  final hour = (t.hour + 11) % 12 + 1;
  return switch (lang) {
    Lang.ko => '${t.hour < 12 ? '오전' : '오후'} $hour:$minute',
    Lang.en => '$hour:$minute ${t.hour < 12 ? 'AM' : 'PM'}',
    _ => '${t.hour}:$minute',
  };
}
