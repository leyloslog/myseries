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

  const cheonan = (36.815, 127.114); // 서울에서 약 84km
  final daily = life(seoul, DateTime(2025, 1, 1), 24);

  test('50km 넘는 회사: 띄엄띄엄 반복해서 찍힌 곳은 여행이 아니다', () {
    final office = [
      // 두 주에 한 번쯤 몇 장, 어느 날은 워크숍이라 많이.
      for (var w = 0; w < 26; w++)
        ...at(cheonan, DateTime(2025, 2, 3 + w * 14), each: w % 5 == 0 ? 9 : 2),
      // 회사 근처에서 먹은 점심
      ...at((36.86, 127.16), DateTime(2025, 6, 10), each: 6),
    ];
    final jeju1 = at(jeju, DateTime(2025, 5, 3), days: 3);
    final found = findTrips([...daily, ...office, ...jeju1], cities);
    expect(found.map((t) => t.name), ['25제주']);
  });

  test('아주 오랜 기간 드문드문 간 곳도 자주 가는 곳이다', () {
    final rare = [
      for (var i = 0; i < 14; i++) ...at(cheonan, DateTime(2025, 1, 8 + i * 45), each: 6),
    ];
    expect(findTrips([...daily, ...rare], cities), isEmpty);
  });

  test('갈 때마다 다른 데를 찍어도, 주말마다 가는 도시는 여행이 아니다', () {
    final weekends = [
      for (var w = 0; w < 20; w++)
        ...at((35.08 + w % 5 * 0.03, 128.95 + w % 4 * 0.05), DateTime(2025, 3, 1 + w * 7), days: 2),
    ];
    expect(findTrips([...daily, ...weekends], cities), isEmpty);
  });

  test('몇 번 다시 간 여행지와 오래 머문 여행은 그대로 여행이다', () {
    final found = findTrips([
      ...daily,
      ...at(jeju, DateTime(2025, 4, 5), days: 3),
      ...at(jeju, DateTime(2025, 8, 5), days: 4),
      ...at(jeju, DateTime(2026, 2, 5), days: 3),
      ...at((48.86, 2.35), DateTime(2025, 10, 1), days: 35),
    ], cities);
    expect(found.map((t) => t.name), ['26제주', '25파리', '25제주 8월', '25제주 4월']);
  });

  test('여행이 아니라고 한 곳은 근처까지 묶지 않는다', () {
    final spots = [
      ...daily,
      ...at(cheonan, DateTime(2025, 3, 3), days: 2),
      ...at(jeju, DateTime(2025, 5, 3), days: 2),
    ];
    expect(findTrips(spots, cities), hasLength(2));
    expect(findTrips(spots, cities, routine: [cheonan]).single.name, '25제주');
  });
}
