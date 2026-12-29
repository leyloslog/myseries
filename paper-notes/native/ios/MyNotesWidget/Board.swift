import Foundation

/// 위젯에 보일 것. 앱(native/web/widget.js)이 추려서 함께 쓰는 폴더에 적어 두고, 위젯은 읽기만 한다.
/// 앱과 위젯이 이 파일을 같이 쓴다.
struct Board: Codable, Equatable {
    /// 기한 하나. s는 기간의 시작(마감일만 있으면 빈칸), e는 마감일
    struct Due: Codable, Equatable {
        var t: String, s: String, e: String, todo: Bool, done: Bool, w: String, u: String
        /// 아직 챙겨야 하는 것인지. 할 일은 끝낼 때까지, 정한 것은 그날까지
        func open(on today: String) -> Bool { todo ? !done : e >= today }
        func covers(_ day: String) -> Bool { s.isEmpty ? day == e : s <= day && day <= e }
    }
    struct Recent: Codable, Equatable { var t: String, w: String, ic: String, pic: String, d: String?, u: String } // d는 마지막으로 연 날
    struct Make: Codable, Equatable { var n: String, ic: String, u: String }
    var v = 1, due: [Due] = [], recent: [Recent] = [], make: [Make] = []

    /// 앞으로의 것을 가까운 순서로 먼저, 자리가 남으면 지난 것을 최근 순서로
    func list(_ today: String, _ n: Int) -> [Due] {
        let l = due.filter { $0.open(on: today) }
        return Array((l.filter { $0.e >= today }.sorted { $0.e < $1.e } + l.filter { $0.e < today }.sorted { $0.e > $1.e }).prefix(n))
    }
    func late(_ today: String) -> Int { due.filter { $0.open(on: today) && $0.e < today }.count }

    // 저장하는 곳. 앱 이름이 바뀌어도 앱과 위젯이 같은 폴더를 찾도록 이름에서 만든다
    static var group: String {
        let id = Bundle.main.bundleIdentifier ?? ""
        return "group." + (id.hasSuffix(".widget") ? String(id.dropLast(7)) : id)
    }
    #if !os(Linux)
    static var file: URL? { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?.appendingPathComponent("widget.json") }
    static func read() -> Board { file.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(Board.self, from: $0) } ?? Board() }
    #endif
}

/// 날짜는 앱과 같은 글자(2026-12-29)로 다룬다. 기기의 달력 종류가 달라도 서기로 센다.
enum Day {
    static var cal: Calendar { var c = Calendar(identifier: .gregorian); c.timeZone = .current; return c }
    static func text(_ d: Date) -> String {
        let c = cal.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year!, c.month!, c.day!)
    }
    static func date(_ s: String) -> Date? {
        let p = s.split(separator: "-").compactMap { Int($0) }
        return p.count == 3 ? cal.date(from: DateComponents(year: p[0], month: p[1], day: p[2])) : nil
    }
    static func left(_ s: String, from today: String) -> Int {
        guard let a = date(today), let b = date(s) else { return 0 }
        return cal.dateComponents([.day], from: a, to: b).day ?? 0
    }
    /// 그 달의 칸. 일요일부터이고, 달 앞의 빈칸은 nil
    static func month(_ today: String) -> [String?] {
        guard let first = date(today.prefix(8) + "01"), let days = cal.range(of: .day, in: .month, for: first) else { return [] }
        return Array(repeating: nil, count: cal.component(.weekday, from: first) - 1) + days.map { today.prefix(8) + String(format: "%02d", $0) }
    }
    static func short(_ s: String) -> String { "\(Int(s.dropFirst(5).prefix(2)) ?? 0)/\(Int(s.suffix(2)) ?? 0)" }
    /// 앱의 기한 말과 같은 뜻: 오늘, D-3, 2일 지남, 3일 뒤 시작
    static func say(_ d: Board.Due, _ today: String) -> String {
        let n = left(d.e, from: today)
        if !d.s.isEmpty, left(d.s, from: today) > 0 { return "\(left(d.s, from: today))일 뒤 시작" }
        return n > 0 ? "D-\(n)" : n == 0 ? "오늘" : "\(-n)일 지남"
    }
    /// 마지막으로 연 날: 오늘, 어제, 12/27
    static func ago(_ s: String, _ today: String) -> String {
        let n = left(today, from: s)
        return n <= 0 ? "오늘" : n == 1 ? "어제" : short(s)
    }
    /// 오늘과 다음 자정들. 자정마다 위젯의 '오늘'이 바뀐다
    static func midnights(_ now: Date, _ n: Int) -> [Date] {
        [now] + (1...n).compactMap { cal.date(byAdding: .day, value: $0, to: cal.startOfDay(for: now)) }
    }
}
