import 'dart:math' as math;
import 'dart:ui';

import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoPageTransitionsBuilder;
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'line_icon.dart';

export 'line_icon.dart';

/// 흑백만 쓴다. 색은 사진에서만 나온다. 라이트·다크에 따라 값이 뒤집힌다.
extension Tones on BuildContext {
  ColorScheme get _c => Theme.of(this).colorScheme;

  Color get paper => _c.surface;
  Color get card => _c.surfaceContainer;
  Color get line => _c.outlineVariant;
  Color get faint => _c.outline;
  Color get dim => _c.onSurfaceVariant;
  Color get ink => _c.onSurface;
}

/// Pretendard에는 한자가 없어 일본어는 Pretendard JP를 쓴다. 중국어 한자는 휴대폰 글꼴로 나온다
/// ('Chinese'는 체험판에만 넣는 글꼴이고, 앱에는 없어서 그냥 지나간다).
String get _font => lang == Lang.ja ? 'Pretendard JP' : 'Pretendard';
List<String>? get _more => lang.code == 'zh' ? const ['Chinese'] : null;

// 여기부터의 수치는 내가 만든 앱들(여백, 나의 책장, 사진정리, 단어장)이 함께 쓴다. 기준은 '여백'이다.
/// 글자. 자간은 글자 크기에 대한 비율(em)이다.
TextStyle type(double size, FontWeight weight, {double em = -0.018, double height = 1.45}) =>
    TextStyle(fontSize: size, fontWeight: weight, letterSpacing: size * em, height: height);

/// 화면 제목. 넓은 화면에서는 48까지 커진다.
TextStyle largeTitle(BuildContext context) => type(
  (MediaQuery.sizeOf(context).width * 0.05).clamp(34, 48).toDouble(),
  FontWeight.w700,
  em: -0.04,
  height: 1.1,
);
final sectionTitle = type(20, FontWeight.w700, em: -0.03);
final tally = type(14, FontWeight.w500);
final rowTitle = type(17, FontWeight.w600);
final note = type(14, FontWeight.w400);
final lead = type(15, FontWeight.w400);
final body = type(16, FontWeight.w400);
final _button = type(15, FontWeight.w600);

/// 떠 있는 하단 바의 높이와 화면 아래에서 띄우는 거리.
const barHeight = 62.0, _barGap = 16.0;

/// 넓은 화면에서 내용을 가운데 960에 모으려고 양옆에 더 비울 폭.
double spare(BuildContext context) {
  final w = MediaQuery.sizeOf(context).width;
  return w <= 600 ? 0 : math.max(4, (w - 1000) / 2);
}

/// 목록의 조각들을 가운데 폭에 모으고, 끝에는 하단 바에 가리지 않을 만큼 비운다.
/// 하단 바가 있으면 안전 영역에서 130, 없으면 52.
List<Widget> column(BuildContext context, List<Widget> slivers) => [
  SliverPadding(
    padding: EdgeInsets.symmetric(horizontal: spare(context)),
    sliver: SliverMainAxisGroup(slivers: slivers),
  ),
  SliverPadding(padding: EdgeInsets.only(bottom: listEnd(context))),
];

double listEnd(BuildContext context) =>
    MediaQuery.paddingOf(context).bottom + 130 - barHeight - _barGap;

ThemeData buildTheme(Brightness brightness) {
  final light = brightness == Brightness.light;
  final ink = light ? const Color(0xFF000000) : const Color(0xFFFFFFFF);
  final paper = light ? const Color(0xFFFFFFFF) : const Color(0xFF000000);
  final card = light ? const Color(0xFFF2F2F7) : const Color(0xFF1C1C1E);
  final dim = light ? const Color(0xFF6C6C70) : const Color(0xFF98989F);
  final line = light ? const Color(0xFFE5E5EA) : const Color(0xFF2C2C2E);
  TextStyle own(TextStyle s) => s.copyWith(fontFamily: _font, fontFamilyFallback: _more);
  final button = own(_button);
  final base = own(body).copyWith(color: ink);
  return ThemeData(
    brightness: brightness,
    fontFamily: _font,
    fontFamilyFallback: _more,
    textTheme: TextTheme(bodyLarge: base, bodyMedium: base),
    scaffoldBackgroundColor: paper,
    canvasColor: paper,
    splashFactory: NoSplash.splashFactory,
    highlightColor: ink.withValues(alpha: 0.06),
    iconTheme: IconThemeData(size: 23, color: ink),
    actionIconTheme: ActionIconThemeData(
      backButtonIconBuilder: (_) => LineIcon(Ic.back, label: tr('뒤로')),
    ),
    pageTransitionsTheme: PageTransitionsTheme(
      builders: {for (final p in TargetPlatform.values) p: const CupertinoPageTransitionsBuilder()},
    ),
    colorScheme: (light ? const ColorScheme.light() : const ColorScheme.dark()).copyWith(
      primary: ink,
      onPrimary: paper,
      secondary: ink,
      onSecondary: paper,
      surface: paper,
      onSurface: ink,
      onSurfaceVariant: dim,
      surfaceContainer: card,
      outline: light ? const Color(0xFFC7C7CC) : const Color(0xFF48484A),
      outlineVariant: line,
      error: ink,
      onError: paper,
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: paper,
      foregroundColor: ink,
      surfaceTintColor: Colors.transparent,
      scrolledUnderElevation: 0,
      centerTitle: true,
      titleTextStyle: own(rowTitle).copyWith(color: ink),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(44, 44),
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 8),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        shape: const StadiumBorder(),
        textStyle: button,
        disabledBackgroundColor: card,
        disabledForegroundColor: dim,
      ),
    ),
    // 설정 같은 글자 메뉴.
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: dim,
        minimumSize: const Size(44, 44),
        padding: const EdgeInsets.symmetric(horizontal: 12),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
        visualDensity: VisualDensity.standard,
        textStyle: button.copyWith(fontWeight: FontWeight.w500),
      ),
    ),
    // 검색, 입력 칸.
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: card,
      isDense: true,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
      constraints: const BoxConstraints(minHeight: 44),
      hintStyle: own(body).copyWith(color: dim),
      errorStyle: own(note).copyWith(color: ink),
      errorMaxLines: 3,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide.none,
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: paper,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(24),
        side: BorderSide(color: line, width: 0.5),
      ),
      titleTextStyle: own(rowTitle).copyWith(color: ink),
      contentTextStyle: own(note).copyWith(color: dim),
      actionsPadding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: paper,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        side: BorderSide(color: line, width: 0.5),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: light ? const Color(0xFF1C1C1E) : const Color(0xFFE5E5EA),
      contentTextStyle: own(lead).copyWith(color: paper),
      actionTextColor: paper,
      behavior: SnackBarBehavior.floating,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
  );
}

class ModelScope extends InheritedNotifier<TidyModel> {
  const ModelScope({super.key, required TidyModel model, required super.child})
    : super(notifier: model);

  static TidyModel of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<ModelScope>()!.notifier!;

  /// 다시 그리기를 걸지 않고 읽기만 한다.
  static TidyModel read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<ModelScope>()!.notifier!;
}

String count(int n) {
  final s = n.toString();
  return s.replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');
}

String size(int bytes) {
  if (bytes >= 1 << 30) return '${(bytes / (1 << 30)).toStringAsFixed(1)}GB';
  if (bytes >= 1 << 20) return '${(bytes / (1 << 20)).toStringAsFixed(1)}MB';
  return '${(bytes / 1024).ceil()}KB';
}

/// 평소에는 화면을 꽉 채우고, 글자를 키워 내용이 넘치면 스크롤된다.
class FillScroll extends StatelessWidget {
  const FillScroll({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      CustomScrollView(slivers: [SliverFillRemaining(hasScrollBody: false, child: child)]);
}

/// 뒤가 비치는 떠 있는 알약. 탭과 도구 막대가 쓴다.
class Glass extends StatelessWidget {
  const Glass({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: const ShapeDecoration(
      shape: StadiumBorder(),
      shadows: [BoxShadow(color: Color(0x1F000000), blurRadius: 24, offset: Offset(0, 6))],
    ),
    child: ClipPath(
      clipper: const ShapeBorderClipper(shape: StadiumBorder()),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 22, sigmaY: 22),
        child: Material(
          color: context.paper.withValues(alpha: 0.88),
          shape: StadiumBorder(side: BorderSide(color: context.line, width: 0.5)),
          child: child,
        ),
      ),
    ),
  );
}

/// 하단 바의 자리. 화면 양옆과 안전 영역에서 16씩 띄우고, 460보다 넓어지지 않는다.
class BarSpot extends StatelessWidget {
  const BarSpot({super.key, required this.child, this.last = true});

  final Widget child;

  /// 화면 맨 아래에 있는지. 아래에 다른 바가 있으면 그 위에 8만 띄운다.
  final bool last;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      _barGap,
      0,
      _barGap,
      last ? MediaQuery.paddingOf(context).bottom + _barGap : 8,
    ),
    child: Align(
      heightFactor: 1,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 460),
        child: SizedBox(width: double.infinity, height: barHeight, child: child),
      ),
    ),
  );
}

/// 화면 아래의 주요 단추. 하단 바와 같은 자리에 놓인다.
class BottomButton extends StatelessWidget {
  const BottomButton(this.label, this.onTap, {super.key});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => BarSpot(
    child: Center(
      child: SizedBox(
        width: double.infinity,
        child: FilledButton(onPressed: onTap, child: Text(label)),
      ),
    ),
  );
}

/// 보조 단추. 주요 단추와 크기는 같고 옅은 회색 면이다.
class SoftButton extends StatelessWidget {
  const SoftButton({super.key, required this.onPressed, required this.child});

  final VoidCallback? onPressed;
  final Widget child;

  @override
  Widget build(BuildContext context) => FilledButton(
    style: FilledButton.styleFrom(backgroundColor: context.card, foregroundColor: context.ink),
    onPressed: onPressed,
    child: child,
  );
}

/// 화면 아래에 떠 있는 동그란 버튼.
class ToolButton extends StatelessWidget {
  const ToolButton(this.icon, this.label, this.onTap, {super.key});

  final String icon;
  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Glass(
    child: IconButton(
      tooltip: label,
      iconSize: 23,
      constraints: const BoxConstraints.tightFor(width: 48, height: 48),
      onPressed: onTap,
      icon: LineIcon(icon),
    ),
  );
}

/// 뒤로 가는 화면의 제목과 그 아래 설명.
class PageHead extends StatelessWidget {
  const PageHead(this.title, {super.key, this.sub, this.action});

  final String title;
  final String? sub;

  /// 설명 오른쪽의 글자 메뉴.
  final Widget? action;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20, 4, action == null ? 20 : 8, 14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(header: true, child: Text(title, style: largeTitle(context))),
        if (sub != null || action != null)
          Padding(
            padding: EdgeInsets.only(top: action == null ? 8 : 0),
            child: Row(
              children: [
                Expanded(
                  child: Text(sub ?? '', style: lead.copyWith(color: context.dim)),
                ),
                ?action,
              ],
            ),
          ),
      ],
    ),
  );
}

/// 묶음 제목. [tail]은 제목 옆의 개수처럼 작은 글씨다.
class GroupTitle extends StatelessWidget {
  const GroupTitle(this.text, {super.key, this.tail = ''});

  final String text, tail;

  @override
  Widget build(BuildContext context) => Text.rich(
    TextSpan(
      text: text,
      children: [
        if (tail.isNotEmpty)
          TextSpan(
            text: tail,
            style: tally.copyWith(color: context.dim),
          ),
      ],
    ),
    style: sectionTitle,
  );
}

/// 설정 앱 같은 목록 한 줄.
class ListRow extends StatelessWidget {
  const ListRow({
    super.key,
    required this.title,
    this.icon,
    this.value,
    this.trailing,
    this.onTap,
    this.last = false,
    this.note,
    this.plain = false,
    this.action,
  });

  final String title;
  final String? icon;
  final String? value;
  final String? trailing;
  final VoidCallback? onTap;
  final bool last;

  /// 제목 아래 작은 글씨.
  final String? note;

  /// 누르는 줄이 아니라 읽기만 하는 줄. 흐리게 하지 않는다.
  final bool plain;

  /// 오른쪽에 놓는 스위치 같은 것.
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final color = onTap == null && !plain ? context.dim : context.ink;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.only(left: 20),
        child: Row(
          children: [
            if (icon != null) ...[
              LineIcon(icon!, size: 23, color: color),
              const SizedBox(width: 14),
            ],
            Expanded(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  border: last ? null : Border(bottom: BorderSide(color: context.line)),
                ),
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(0, 13, 20, 13),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(title, style: rowTitle.copyWith(color: color)),
                            if (note != null)
                              Text(
                                note!,
                                style: type(14, FontWeight.w400).copyWith(color: context.dim),
                              ),
                          ],
                        ),
                      ),
                      if (value != null) ...[
                        const SizedBox(width: 12),
                        Text(value!, style: tally.copyWith(color: context.dim)),
                      ],
                      ?action,
                      if (trailing != null) ...[
                        const SizedBox(width: 6),
                        LineIcon(trailing!, size: 18, color: context.faint),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
