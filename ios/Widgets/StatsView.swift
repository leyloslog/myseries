import SwiftUI

enum StatsPage: String { case year, month, stars }

/// 오늘을 기준으로 센 숫자
struct StatsSum {
    struct Item { var year: Int, month: Int, day: Int, amount: Int, stars: Double }

    let year: Int, month: Int, today: Int, goal: Int
    let thisYear: [Item], thisMonth: [Item], lastMonth: Int
    /// 이 달 1일 앞의 빈칸(월요일 시작)과 날수
    let blank: Int, days: Int

    init(_ stats: ShelfData.Stats?, now: Date) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = .current
        let parts = calendar.dateComponents([.year, .month, .day], from: now)
        let y = parts.year ?? 0, m = parts.month ?? 1
        let first = calendar.date(from: DateComponents(year: y, month: m, day: 1)) ?? now
        let items: [Item] = (stats?.e ?? []).compactMap { line in
            let cell = line.split(separator: ",", omittingEmptySubsequences: false)
            let day = (cell.first ?? "").split(separator: "-").compactMap { Int($0) }
            guard cell.count == 3, day.count == 3 else { return nil }
            return Item(year: day[0], month: day[1], day: day[2], amount: Int(Double(cell[1]) ?? 0), stars: Double(cell[2]) ?? 0)
        }
        year = y
        month = m
        today = parts.day ?? 1
        goal = max(1, stats?.g ?? 1)
        thisYear = items.filter { $0.year == y }
        thisMonth = items.filter { $0.year == y && $0.month == m }
        lastMonth = items.filter { m == 1 ? $0.year == y - 1 && $0.month == 12 : $0.year == y && $0.month == m - 1 }.count
        blank = (calendar.component(.weekday, from: first) + 5) % 7
        days = calendar.range(of: .day, in: .month, for: first)?.count ?? 30
    }

    var months: [Int] { (1...12).map { m in thisYear.filter { $0.month == m }.count } }
    var rated: [Double] { thisYear.map(\.stars).filter { $0 > 0 } }
    var average: Double { rated.isEmpty ? 0 : rated.reduce(0, +) / Double(rated.count) }
    /// 5점부터 1점까지. 4.5점은 앱과 같이 4점 줄에 센다
    var spread: [Int] { [5, 4, 3, 2, 1].map { n in rated.filter { max(1, Int($0)) == n }.count } }
}

/// 앱의 정산을 줄인 통계
struct StatsView: View {
    let sum: StatsSum
    let film: Bool
    let page: StatsPage
    let size: ShelfSize

    var body: some View {
        switch size {
        case .small, .lock:
            head.frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        case .medium:
            HStack(spacing: 18) {
                head.frame(width: 112, alignment: .topLeading).frame(maxHeight: .infinity)
                chart.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        case .large:
            VStack(alignment: .leading, spacing: 20) {
                head.frame(maxWidth: .infinity, alignment: .topLeading).frame(height: 128)
                chart.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
    }

    // MARK: 숫자

    private var head: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title).font(pretendard(12, bold: true)).foregroundColor(.secondary).lineLimit(1).minimumScaleFactor(0.8)
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(number).font(pretendard(44, bold: true)).monospacedDigit()
                Text(unit).font(pretendard(15, bold: true))
            }
            .lineLimit(1).minimumScaleFactor(0.6).padding(.top, 4)
            Spacer(minLength: 4)
            if page == .year {
                bar(min(1, Double(sum.thisYear.count) / Double(sum.goal))).frame(height: 5).padding(.bottom, 7)
            }
            ForEach(lines, id: \.self) { Text($0).font(pretendard(12)).foregroundColor(.secondary).lineLimit(1).minimumScaleFactor(0.75) }
        }
        .accessibilityElement(children: .combine)
    }

    private var title: String {
        let year = String(sum.year)
        switch page {
        case .year:
            return film ? say("\(year)년 본 영화", "Films in \(year)", "\(year)年に観た映画", "\(year)年看过的电影")
                : say("\(year)년 읽은 책", "Books in \(year)", "\(year)年に読んだ本", "\(year)年读过的书")
        case .month:
            var calendar = Calendar(identifier: .gregorian)
            calendar.locale = Locale(identifier: "en_US")
            let name = calendar.shortMonthSymbols[sum.month - 1]
            return film ? say("\(sum.month)월 본 영화", "Films in \(name)", "\(sum.month)月に観た映画", "\(sum.month)月看过的电影")
                : say("\(sum.month)월 읽은 책", "Books in \(name)", "\(sum.month)月に読んだ本", "\(sum.month)月读过的书")
        case .stars:
            return say("\(year)년 평균 별점", "Average in \(year)", "\(year)年の平均評価", "\(year)年平均评分")
        }
    }

    private var number: String {
        switch page {
        case .year: return String(sum.thisYear.count)
        case .month: return String(sum.thisMonth.count)
        case .stars: return sum.rated.isEmpty ? "–" : String(format: "%.1f", sum.average)
        }
    }

    private var unit: String {
        if page == .stars { return "★" }
        return film ? say("편", "", "本", "部") : say("권", "", "冊", "本")
    }

    private func count(_ n: Int) -> String {
        film ? say("\(n)편", "\(n)", "\(n)本", "\(n)部") : say("\(n)권", "\(n)", "\(n)冊", "\(n)本")
    }

    /// 영화는 상영 시간을 저장하지 않는 것이 있어, 모두 알 때만 합계를 낸다
    private func amount(_ items: [StatsSum.Item]) -> [String] {
        guard !items.isEmpty, items.allSatisfy({ $0.amount > 0 }) else { return [] }
        let total = items.reduce(0) { $0 + $1.amount }
        if film { let h = Int((Double(total) / 60).rounded()); return [say("\(h)시간", "\(h) hours", "\(h)時間", "\(h)小时")] }
        let n = total.formatted()
        return [say("\(n)쪽", "\(n) pages", "\(n)ページ", "\(n)页")]
    }

    private var lines: [String] {
        switch page {
        case .year:
            let percent = Int((Double(sum.thisYear.count) / Double(sum.goal) * 100).rounded())
            let goal = say("목표 \(count(sum.goal)) 중 \(percent)%", "\(percent)% of \(sum.goal)", "目標\(count(sum.goal))の\(percent)%", "目标\(count(sum.goal))的\(percent)%")
            return [goal] + (size == .small ? [] : amount(sum.thisYear))
        case .month:
            let gap = sum.thisMonth.count - sum.lastMonth
            let last = gap == 0 ? say("지난달과 같음", "Same as last month", "先月と同じ", "与上月相同")
                : gap > 0 ? say("지난달보다 \(count(gap)) 더", "\(gap) more than last month", "先月より\(count(gap))多い", "比上月多\(count(gap))")
                : say("지난달보다 \(count(-gap)) 덜", "\(-gap) fewer than last month", "先月より\(count(-gap))少ない", "比上月少\(count(-gap))")
            return amount(sum.thisMonth) + [last]
        case .stars:
            let n = sum.rated.count
            return [say("별점 준 \(film ? "영화" : "책") \(count(n))", "\(n) rated", "評価した\(film ? "映画" : "本") \(count(n))", "已评分\(count(n))")]
        }
    }

    // MARK: 그림

    @ViewBuilder private var chart: some View {
        switch page {
        case .year: monthsChart
        case .month: calendar
        case .stars: starsChart
        }
    }

    private func bar(_ part: Double) -> some View {
        GeometryReader { space in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.primary.opacity(0.12))
                if part > 0 { Capsule().fill(Color.primary).frame(width: max(space.size.height, space.size.width * part)) }
            }
        }
    }

    private var monthsChart: some View {
        let months = sum.months, most = max(1, months.max() ?? 1)
        return HStack(alignment: .bottom, spacing: 2) {
            ForEach(0..<12, id: \.self) { n in
                VStack(spacing: 4) {
                    GeometryReader { space in
                        VStack(spacing: 3) {
                            Spacer(minLength: 0)
                            // 숫자는 가장 많은 달과 이번 달에만 적는다
                            if months[n] > 0, months[n] == most || n == sum.month - 1 {
                                Text(String(months[n])).font(pretendard(10, bold: true)).fixedSize()
                            }
                            RoundedRectangle(cornerRadius: 3)
                                .fill(Color.primary.opacity(n == sum.month - 1 ? 1 : 0.3))
                                .frame(width: min(12, space.size.width - 2),
                                       height: months[n] == 0 ? 2 : max(6, (space.size.height - 16) * CGFloat(months[n]) / CGFloat(most)))
                        }
                        .frame(width: space.size.width, height: space.size.height)
                    }
                    Text(String(n + 1)).font(pretendard(9, bold: n == sum.month - 1)).fixedSize()
                        .foregroundColor(n == sum.month - 1 ? .primary : .secondary)
                }
                .frame(maxWidth: .infinity)
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(n + 1): \(months[n])")
            }
        }
    }

    /// 다 읽은 날은 검게 칠하고, 오늘은 테두리를 두른다
    private var calendar: some View {
        let done = Dictionary(grouping: sum.thisMonth, by: \.day)
        let rows = (sum.blank + sum.days + 6) / 7
        return GeometryReader { space in
            let cell = min(space.size.width / 7, space.size.height / CGFloat(rows))
            VStack(spacing: 0) {
                ForEach(0..<rows, id: \.self) { row in
                    HStack(spacing: 0) {
                        ForEach(0..<7, id: \.self) { column in
                            let day = row * 7 + column - sum.blank + 1
                            ZStack {
                                if day >= 1, day <= sum.days {
                                    if done[day] != nil { Circle().fill(Color.primary).padding(cell * 0.06) }
                                    if day == sum.today { Circle().strokeBorder(Color.primary, lineWidth: 1).padding(cell * 0.06) }
                                    Text(String(day)).font(pretendard(min(14, cell * 0.44), bold: done[day] != nil))
                                        .foregroundColor(done[day] != nil ? Color(UIColor.systemBackground) : .secondary)
                                }
                            }
                            .frame(width: space.size.width / 7, height: cell)
                        }
                    }
                }
            }
            .frame(width: space.size.width, height: space.size.height)
        }
    }

    private var starsChart: some View {
        let spread = sum.spread, most = max(1, spread.max() ?? 1)
        return VStack(spacing: size == .large ? 16 : 0) {
            ForEach(0..<5, id: \.self) { n in
                HStack(spacing: 8) {
                    Text("★\(5 - n)").font(pretendard(12, bold: true)).frame(width: 26, alignment: .leading)
                    bar(Double(spread[n]) / Double(most)).frame(height: size == .large ? 10 : 7)
                    Text(String(spread[n])).font(pretendard(12)).foregroundColor(.secondary).frame(width: 24, alignment: .trailing)
                }
                .frame(maxHeight: size == .large ? nil : .infinity)
            }
            if size == .large { Spacer(minLength: 0) }
        }
    }
}
