import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:photo_tidy/core/trips.dart';

void main() {
  final cities = Cities.parse(File('assets/cities.tsv').readAsStringSync());
  var serial = 0;

  const seoul = (37.56, 126.98), bundang = (37.38, 127.12), nagoya = (35.17, 136.90);
  const osaka = (34.69, 135.50), kyoto = (35.01, 135.76), jeju = (33.49, 126.50);
  const busan = (35.16, 129.16);

  List<Spot> at((double, double) where, DateTime from, {int days = 1, int each = 3}) => [
    for (var d = 0; d < days; d++)
      for (var i = 0; i < each; i++)
        (
          id: 'p${serial++}',
          at: DateTime(from.year, from.month, from.day + d, 10 + i),
          lat: where.$1 + i * 0.002,
          lng: where.$2 + i * 0.002,
        ),
  ];

  /// 사흘에 한 번씩 [months]달 동안 찍은 일상 사진.
  List<Spot> life((double, double) where, DateTime from, int months) => [
    for (var d = 0; d < months * 30; d += 3) ...at(where, from.add(Duration(days: d)), each: 1),
  ];

  test('찍은 곳의 도시 이름을 한글로 안다', () {
    String? n(double a, double b) => cities.near(a, b)?.name;
    expect(n(35.17, 136.90), '나고야');
    expect(n(35.25, 136.97), '나고야', reason: '근교는 가까운 큰 도시로');
    expect(n(34.685, 135.843), '나라');
    expect(n(33.245, 126.41), '서귀포');
    expect(n(33.459, 126.94), anyOf('제주', '서귀포'), reason: '성산');
    expect(n(33.266, 131.36), '유후인');
    expect(n(48.8584, 2.2945), '파리');
    expect(n(16.054, 108.247), '다낭');
    expect(n(35.158, 129.16), '부산');
    expect(n(37.795, 128.92), '강릉');
    expect(n(0, -30), isNull, reason: '바다 한가운데');
  });

  test('1월 1~5일 나고야 사진은 27나고야 한 여행이 된다', () {
    final trip = at(nagoya, DateTime(2027, 1, 1), days: 5);
    final found = findTrips([
      ...life(seoul, DateTime(2026, 9, 1), 4),
      ...trip,
      ...life(seoul, DateTime(2027, 1, 7), 3),
    ], cities);
    expect(found.single.name, '27나고야');
    expect(found.single.ids.toSet(), {for (final s in trip) s.id});
    expect((found.single.start.day, found.single.end.day), (1, 5));
    expect(found.single.ids.first, trip.last.id, reason: '최신순');
  });

  test('국내 여행도 묶고, 집 근처 나들이는 여행이 아니다', () {
    final found = findTrips([
      ...life(seoul, DateTime(2026, 1, 1), 10),
      ...at(bundang, DateTime(2026, 3, 7), each: 9),
      ...at(jeju, DateTime(2026, 5, 2), days: 3),
      ...at(busan, DateTime(2026, 8, 1), each: 6),
    ], cities);
    expect(found.map((t) => t.name), ['26부산', '26제주']);
  });

  test('여러 도시를 돌면 많이 찍은 두 곳을 함께 적고, 한 여행으로 둔다', () {
    final found = findTrips([
      ...life(seoul, DateTime(2026, 1, 1), 6),
      ...at(osaka, DateTime(2026, 4, 1), days: 3),
      ...at(kyoto, DateTime(2026, 4, 4), days: 2),
      // 그 사이 집에서 온 사진은 life에 섞여 있다.
    ], cities);
    expect(found.single.name, '26오사카·교토');
  });

  test('같은 해에 같은 곳을 두 번 가면 달로 구분한다', () {
    final found = findTrips([
      ...life(seoul, DateTime(2026, 1, 1), 11),
      ...at(jeju, DateTime(2026, 5, 2), days: 3),
      ...at(jeju, DateTime(2026, 10, 2), days: 3),
    ], cities);
    expect(found.map((t) => t.name), ['26제주 10월', '26제주 5월']);
  });

  test('이사하면 새 동네가 집이 된다', () {
    final found = findTrips([
      ...life(seoul, DateTime(2024, 1, 1), 12),
      ...life(busan, DateTime(2025, 1, 1), 18),
      ...at(seoul, DateTime(2026, 3, 1), days: 2),
    ], cities);
    expect(found.map((t) => t.name), ['26서울']);
  });

  test('집을 짐작할 수 없으면 해외 사진만 여행으로 본다', () {
    final found = findTrips([
      ...at(jeju, DateTime(2026, 5, 2), days: 3),
      ...at(nagoya, DateTime(2026, 6, 2), days: 3),
    ], cities);
    expect(found.map((t) => t.name), ['26나고야']);
  });

  test('사진이 몇 장뿐이면 여행으로 묶지 않는다', () {
    expect(findTrips(at(nagoya, DateTime(2026, 6, 2), each: 4), cities), isEmpty);
    expect(findTrips(const [], cities), isEmpty);
  });

  test('1만 장도 금방 끝난다', () {
    final fresh = Cities(cities.all);
    final many = [
      for (var i = 0; i < 1000; i++)
        ...at(
          (33 + i % 90 * 0.05, 126 + i % 70 * 0.05),
          DateTime(2020).add(Duration(days: i)),
          each: 10,
        ),
    ];
    final watch = Stopwatch()..start();
    findTrips(many, fresh);
    expect(watch.elapsed, lessThan(const Duration(seconds: 5)));
    // ignore: avoid_print
    print('여행 1만 장: ${watch.elapsedMilliseconds}ms');
  });
}
