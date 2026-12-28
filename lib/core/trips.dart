import 'dart:math';

import 'album_book.dart';

/// 여행 이름에 쓸 도시.
class City {
  const City(this.lat, this.lng, this.people, this.country, this.name);
  final double lat, lng;
  final int people;
  final String country, name;
}

double _km(double lat1, double lng1, double lat2, double lng2) {
  const rad = pi / 180;
  final a =
      pow(sin((lat2 - lat1) * rad / 2), 2) +
      cos(lat1 * rad) * cos(lat2 * rad) * pow(sin((lng2 - lng1) * rad / 2), 2);
  return 12742 * asin(sqrt(min(1, a)));
}

/// 앱에 담아 둔 도시표. 위치를 인터넷에 묻지 않기 위해 쓴다. 만드는 법: tool/make_cities.py
class Cities {
  Cities(this.all);

  Cities.parse(String tsv)
    : all = [
        for (final line in tsv.split('\n'))
          if (line.split('\t') case [final lat, final lng, final people, final cc, final name])
            City(double.parse(lat), double.parse(lng), int.parse(people), cc, name),
      ];

  final List<City> all;
  final _known = <(int, int), City?>{};

  /// 사진을 찍은 곳을 대표하는 도시. 가까운 작은 동네보다 근처의 큰 도시를 고른다.
  City? near(double lat, double lng) => _known[((lat * 50).round(), (lng * 50).round())] ??= () {
    City? pulled, closest;
    var pull = 0.0, distance = 300.0;
    for (final c in all) {
      if ((c.lat - lat).abs() > 3) continue;
      final d = _km(lat, lng, c.lat, c.lng);
      if (d < distance) {
        distance = d;
        closest = c;
      }
      if (d <= 60 && c.people / pow(d + 10, 2) > pull) {
        pull = c.people / pow(d + 10, 2);
        pulled = c;
      }
    }
    return pulled ?? closest;
  }();
}

/// 위치가 있는 사진 한 장.
typedef Spot = ({String id, DateTime at, double lat, double lng});

class Trip {
  const Trip({
    required this.name,
    required this.start,
    required this.end,
    required this.ids,
    this.edited = false,
  });

  /// '27나고야'
  final String name;
  final DateTime start, end;

  /// 최신순.
  final List<String> ids;

  /// 내가 이름을 바꾸거나 합치고 나눈 여행인지.
  final bool edited;

  Trip keepOnly(bool Function(String id) test) =>
      Trip(name: name, start: start, end: end, ids: ids.where(test).toList(), edited: edited);
}

const _awayKm = 50.0;
const _restDays = 3;
const _fewest = 5;

int _day(DateTime t) => DateTime.utc(t.year, t.month, t.day).millisecondsSinceEpoch ~/ 86400000;

/// 집에서 [_awayKm] 넘게 떨어진 곳에서 이어서 찍은 사진을 한 여행으로 묶는다.
///
/// 집은 따로 묻지 않고, 앞뒤 여섯 달 동안 가장 여러 날 사진을 찍은 도시로 본다(이사해도 맞는다).
/// 집을 짐작할 만큼 사진이 없으면 해외 사진만 여행으로 본다.
List<Trip> findTrips(List<Spot> spots, Cities cities) {
  final sorted = [...spots]..sort((a, b) => a.at.compareTo(b.at));
  final city = [for (final s in sorted) cities.near(s.lat, s.lng)];

  final daysOf = <City, Set<int>>{};
  for (final (i, s) in sorted.indexed) {
    if (city[i] case final c?) (daysOf[c] ??= {}).add(_day(s.at));
  }

  // 같은 달은 집이 같다고 보고 한 번만 계산한다.
  final homes = <int, List<City>>{};
  List<City> homesAt(DateTime t) => homes[t.year * 12 + t.month] ??= () {
    final mid = _day(DateTime(t.year, t.month, 15));
    final seen = <(City, int)>[];
    for (final e in daysOf.entries) {
      final days = e.value.where((d) => (d - mid).abs() <= 183);
      if (days.length < 8 || days.reduce(max) - days.reduce(min) < 30) continue;
      seen.add((e.key, days.length));
    }
    if (seen.isEmpty) return const <City>[];
    final most = seen.map((e) => e.$2).reduce(max);
    // 주말마다 가는 본가처럼 자주 머무는 곳도 집으로 친다.
    return [
      for (final (c, n) in seen)
        if (n == most || (n >= 20 && n >= most * 0.3)) c,
    ];
  }();

  bool away(int i) {
    final c = city[i], s = sorted[i];
    final near = homesAt(s.at);
    if (near.isEmpty) return c != null && c.country != 'KR';
    return near.every((h) => _km(s.lat, s.lng, h.lat, h.lng) > _awayKm);
  }

  // 여행 중에 가족이 집에서 찍어 보낸 사진이 한두 장 끼어도 여행이 끊기지 않게 한다.
  bool goesOn(int from, int to) {
    final a = sorted[from], b = sorted[to];
    return _day(b.at) - _day(a.at) <= 1 && _km(a.lat, a.lng, b.lat, b.lng) <= 100;
  }

  final groups = <List<int>>[];
  var open = false;
  for (var i = 0; i < sorted.length; i++) {
    if (!away(i)) {
      open = false;
      continue;
    }
    final last = groups.lastOrNull?.last;
    if (last != null &&
        (open && _day(sorted[i].at) - _day(sorted[last].at) <= _restDays || goesOn(last, i))) {
      groups.last.add(i);
    } else {
      groups.add([i]);
    }
    open = true;
  }
  groups.removeWhere((g) => g.length < _fewest);

  final names = [
    for (final g in groups) tripName([for (final i in g) sorted[i]], cities),
  ];
  final used = <String, int>{};
  return [
    for (final (k, g) in groups.indexed)
      () {
        // 한 해에 같은 곳을 여러 번 갔으면 달을 붙인다.
        var name = names[k];
        if (names.where((n) => n == name).length > 1) name = '$name ${sorted[g.first].at.month}월';
        final n = used[name] = (used[name] ?? 0) + 1;
        return Trip(
          name: n == 1 ? name : '$name ($n)',
          start: sorted[g.first].at,
          end: sorted[g.last].at,
          ids: [for (final i in g.reversed) sorted[i].id],
        );
      }(),
  ].reversed.toList();
}

/// '27나고야'. [spots]는 비어 있지 않아야 한다.
String tripName(List<Spot> spots, Cities cities) {
  final first = spots.map((s) => s.at).reduce((a, b) => a.isBefore(b) ? a : b);
  return '${(first.year % 100).toString().padLeft(2, '0')}'
      '${_placeName([for (final s in spots) cities.near(s.lat, s.lng)?.name])}';
}

/// 자동으로 묶은 여행에 내가 고친 것을 덮어쓴다.
///
/// 고친 여행과 같은 여행에서 나중에 더 분석된 사진은, 찍은 때가 가장 가까운 쪽에 넣는다.
List<Trip> applyEdits(List<Trip> auto, List<TripEdit> edits, DateTime? Function(String id) at) {
  final owner = <String, int>{};
  for (final (k, e) in edits.indexed) {
    for (final id in e.ids) {
      if (at(id) != null) owner.putIfAbsent(id, () => k);
    }
  }
  final out = <Trip>[];
  final loose = <Trip>[];
  for (final t in auto) {
    final pinned = [
      for (final id in t.ids)
        if (owner.containsKey(id)) id,
    ];
    if (pinned.isEmpty) {
      loose.add(t);
      continue;
    }
    // 둘 다 최신순이라 나란히 훑으면 된다.
    var k = 0;
    for (final id in t.ids) {
      if (owner.containsKey(id)) continue;
      Duration gap(int i) => at(pinned[i])!.difference(at(id)!).abs();
      while (k + 1 < pinned.length && gap(k + 1) <= gap(k)) {
        k++;
      }
      owner[id] = owner[pinned[k]]!;
    }
  }
  final members = List.generate(edits.length, (_) => <String>[]);
  owner.forEach((id, k) => members[k].add(id));
  final used = <String>{};
  for (final (k, e) in edits.indexed) {
    final ids = members[k]..sort((a, b) => at(b)!.compareTo(at(a)!));
    if (ids.isEmpty) continue;
    used.add(e.name);
    out.add(Trip(name: e.name, start: at(ids.last)!, end: at(ids.first)!, ids: ids, edited: true));
  }
  for (final t in loose) {
    var name = t.name;
    for (var n = 2; !used.add(name); n++) {
      name = '${t.name} ($n)';
    }
    out.add(Trip(name: name, start: t.start, end: t.end, ids: t.ids));
  }
  return out..sort((a, b) => b.start.compareTo(a.start));
}

/// 가장 많이 찍은 도시. 두 번째 도시도 많으면 함께 적는다.
String _placeName(List<String?> names) {
  final n = <String, int>{};
  for (final name in names.nonNulls) {
    n[name] = (n[name] ?? 0) + 1;
  }
  if (n.isEmpty) return '여행';
  final top = n.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
  return [
    top.first.key,
    if (top.length > 1 && top[1].value >= names.length * 0.25) top[1].key,
  ].join('·');
}
