import 'dart:convert';
import 'dart:io';

import '../core/album_book.dart';
import '../core/history.dart';
import '../core/models.dart';

/// 분석 결과와 내가 고친 내용을 기기 안 파일로 보관한다.
/// 덕분에 다음 번에는 새 사진만 분석한다.
class Store {
  Store(Directory dir)
    : _private = Directory('${dir.path}/private')..createSync(recursive: true),
      _choices = File('${dir.path}/choices.json'),
      _book = File('${dir.path}/albums.json'),
      _verdicts = File('${dir.path}/verdicts.jsonl'),
      _history = File('${dir.path}/history.jsonl');

  /// 찍은 곳과 사진에서 읽은 글자가 들어 있어 클라우드 백업에서 뺀다
  /// (AppDelegate.swift, backup_rules.xml).
  final Directory _private;
  late final _analyses = File('${_private.path}/analyses.jsonl');
  late final _texts = File('${_private.path}/texts.jsonl');
  final File _choices;

  /// 바꾼 앨범 이름, 고친 여행, 휴대폰에 만든 앨범.
  final File _book;

  /// 한 장씩 넘기며 내린 결정. 한 장마다 한 줄씩 덧붙이고, 같은 사진은 마지막 줄이 맞다.
  final File _verdicts;

  /// 언제 무엇을 정리했는지.
  final File _history;

  Future<Map<String, Analysis>> loadAnalyses() async {
    final out = <String, Analysis>{};
    await for (final json in _lines(_analyses)) {
      final a = Analysis.tryParse(json);
      if (a != null) out[a.id] = a;
    }
    return out;
  }

  /// 앱이 쓰는 도중 꺼져 마지막 줄이 깨졌을 수 있어 줄마다 따로 읽는다.
  Stream<Object?> _lines(File file) async* {
    if (!await file.exists()) return;
    for (final line in const LineSplitter().convert(
      utf8.decode(await file.readAsBytes(), allowMalformed: true),
    )) {
      try {
        yield jsonDecode(line);
      } on FormatException {
        continue;
      }
    }
  }

  /// 오래된 것부터.
  Future<List<HistoryEntry>> loadHistory() async => [
    await for (final json in _lines(_history)) ?HistoryEntry.tryParse(json),
  ];

  Future<void> addHistory(HistoryEntry e) =>
      _history.writeAsString('\n${jsonEncode(e.toJson())}\n', mode: FileMode.append, flush: true);

  /// 사진 id → 읽은 글자.
  Future<Map<String, String>> loadTexts() async => {
    await for (final json in _lines(_texts))
      if (json case {'id': final String id, 't': final String text}) id: text,
  }..removeWhere((_, text) => text.isEmpty);

  Future<void> appendTexts(Map<String, String> texts) =>
      _texts.writeAsString('\n${_textLines(texts)}', mode: FileMode.append, flush: true);

  Future<void> rewriteTexts(Map<String, String> texts) => _replace(_texts, _textLines(texts));

  static String _textLines(Map<String, String> texts) =>
      texts.entries.map((e) => '${jsonEncode({'id': e.key, 't': e.value})}\n').join();

  Future<Map<String, Verdict>> loadVerdicts() async => {
    await for (final json in _lines(_verdicts))
      if (json case {'id': final String id, 'v': final String v})
        id: ?Verdict.values.asNameMap()[v],
  };

  Future<void> addVerdicts(Iterable<String> ids, Verdict v) => _verdicts.writeAsString(
    '\n${ids.map((id) => '${jsonEncode({'id': id, 'v': v.name})}\n').join()}',
    mode: FileMode.append,
    flush: true,
  );

  Future<AlbumBook> loadBook() async {
    try {
      return AlbumBook.fromJson(jsonDecode(await _book.readAsString()));
    } catch (_) {
      return AlbumBook();
    }
  }

  Future<void> saveBook(AlbumBook book) => _replace(_book, jsonEncode(book.toJson()));

  Future<void> append(List<Analysis> items) => _analyses.writeAsString(
    '\n${items.map((a) => jsonEncode(a.toJson())).join('\n')}\n',
    mode: FileMode.append,
    flush: true,
  );

  /// 사라진 사진의 기록을 정리한다.
  Future<void> rewrite(Iterable<Analysis> items) =>
      _replace(_analyses, items.map((a) => '${jsonEncode(a.toJson())}\n').join());

  Future<(Map<String, PhotoCategory>, Set<String>)> loadChoices() async {
    try {
      final j = jsonDecode(await _choices.readAsString()) as Map<String, Object?>;
      return (
        {
          for (final e in (j['moved']! as Map<String, Object?>).entries)
            e.key: PhotoCategory.values.byName(e.value! as String),
        },
        (j['kept']! as List).cast<String>().toSet(),
      );
    } catch (_) {
      return (<String, PhotoCategory>{}, <String>{});
    }
  }

  Future<void> saveChoices(Map<String, PhotoCategory> moved, Set<String> kept) => _replace(
    _choices,
    jsonEncode({
      'moved': {for (final e in moved.entries) e.key: e.value.name},
      'kept': kept.toList(),
    }),
  );

  Future<void> _replace(File target, String text) async {
    final temp = File('${target.path}.tmp');
    await temp.writeAsString(text, flush: true);
    await temp.rename(target.path);
  }
}
