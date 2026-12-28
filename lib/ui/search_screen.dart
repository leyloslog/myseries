import 'package:cupertino_ui/cupertino_ui.dart' show CupertinoIcons;
import 'package:material_ui/material_ui.dart';

import '../core/lang.dart';
import '../data/tidy_model.dart';
import 'drag_select.dart';
import 'mark_bar.dart';
import 'photo_grid.dart';
import 'style.dart';

/// 사진 속 글자와 앨범·여행 이름으로 찾는다.
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final _query = TextEditingController();
  var _selecting = false;

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final m = ModelScope.of(context);
    final asked = _query.text.trim().isNotEmpty;
    final ids = m.search(_query.text);
    final pending = m.pendingIn(ScanRange.all);
    return Scaffold(
      extendBody: true,
      appBar: AppBar(
        titleSpacing: 0,
        title: TextField(
          controller: _query,
          autofocus: true,
          textInputAction: TextInputAction.search,
          style: body,
          cursorColor: context.ink,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: tr('사진 속 글자, 앨범, 여행'),
            hintStyle: body.copyWith(color: context.dim),
            isDense: true,
            filled: true,
            fillColor: context.card,
            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(22),
              borderSide: BorderSide.none,
            ),
            suffixIcon: _query.text.isEmpty
                ? null
                : IconButton(
                    tooltip: tr('지우기'),
                    iconSize: 18,
                    icon: Icon(CupertinoIcons.xmark_circle_fill, color: context.dim),
                    onPressed: () => setState(_query.clear),
                  ),
          ),
        ),
        actions: [
          if (ids.isNotEmpty || _selecting)
            TextButton(
              onPressed: () {
                if (_selecting) m.unmark([...m.marked]);
                setState(() => _selecting = !_selecting);
              },
              child: Text(_selecting ? tr('취소') : tr('선택')),
            ),
          const SizedBox(width: 12),
        ],
      ),
      bottomNavigationBar: MarkBar(onDone: () => setState(() => _selecting = false)),
      body: Builder(
        builder: (context) => DragSelect(
          ids: ids,
          enabled: _selecting,
          child: CustomScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            slivers: [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(20, 10, 20, 12),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          [
                            if (!asked)
                              tr('캡처와 문서에서 읽은 글자로 찾아요. 읽은 글자는 이 휴대폰 안에만 저장돼요.')
                            else
                              ids.isEmpty ? tr('찾은 사진이 없어요.') : tr('{0}장', [count(ids.length)]),
                            if (pending > 0) tr('아직 정리하지 않은 {0}장은 찾지 못해요.', [count(pending)]),
                          ].join(' '),
                          style: note.copyWith(color: context.dim),
                        ),
                      ),
                      if (_selecting) SelectAll(ids),
                    ],
                  ),
                ),
              ),
              PhotoGrid(ids, selecting: _selecting),
              SliverPadding(
                padding: EdgeInsets.only(bottom: MediaQuery.paddingOf(context).bottom + 24),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
