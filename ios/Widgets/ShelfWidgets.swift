import AppIntents
import SwiftUI
import WidgetKit

@main
struct ShelfWidgets: WidgetBundle {
    var body: some Widget {
        ShelfWidget()
        QuoteWidget()
        StatsWidget()
    }
}

// MARK: 위젯을 길게 눌러 고르는 것

enum WorkKind: String, AppEnum {
    case book, film
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "보여 줄 기록"
    static let caseDisplayRepresentations: [WorkKind: DisplayRepresentation] = [.book: "책", .film: "영화"]
}

enum QuoteKind: String, AppEnum {
    case all, book, film
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "보여 줄 문장"
    static let caseDisplayRepresentations: [QuoteKind: DisplayRepresentation] = [.all: "책과 영화 모두", .book: "책", .film: "영화"]
}

enum StatsKind: String, AppEnum {
    case year, month, stars
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "보여 줄 통계"
    static let caseDisplayRepresentations: [StatsKind: DisplayRepresentation] = [.year: "올해와 목표", .month: "이번 달", .stars: "별점"]
}

struct ShelfChoice: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "책장 고르기"
    @Parameter(title: "보여 줄 기록", default: .book) var kind: WorkKind
}

struct QuoteChoice: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "문장 고르기"
    @Parameter(title: "보여 줄 문장", default: .all) var kind: QuoteKind
}

struct StatsChoice: WidgetConfigurationIntent {
    static let title: LocalizedStringResource = "통계 고르기"
    @Parameter(title: "보여 줄 기록", default: .book) var kind: WorkKind
    @Parameter(title: "보여 줄 통계", default: .year) var page: StatsKind
}

// MARK: 책장

struct ShelfEntry: TimelineEntry {
    var date = Date()
    var film = false
    var items: [ShelfData.Picture] = []
}

/// 앱에서 기록이 바뀔 때만 다시 그린다
struct ShelfProvider: AppIntentTimelineProvider {
    private func entry(_ choice: ShelfChoice) -> ShelfEntry {
        let data = ShelfStore.load() ?? ShelfData(), film = choice.kind == .film
        NSLog("CHOICE shelf %@", choice.kind.rawValue)
        return ShelfEntry(film: film, items: film ? data.film : data.book)
    }

    func placeholder(in context: Context) -> ShelfEntry { ShelfEntry() }
    func snapshot(for choice: ShelfChoice, in context: Context) async -> ShelfEntry { entry(choice) }
    func timeline(for choice: ShelfChoice, in context: Context) async -> Timeline<ShelfEntry> {
        Timeline(entries: [entry(choice)], policy: .never)
    }
}

struct ShelfWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "shelf", intent: ShelfChoice.self, provider: ShelfProvider()) { entry in
            Sized { size in
                if entry.film { PostersView(films: entry.items, size: size) } else { SpinesView(books: entry.items, size: size) }
            }
            .widgetURL(ShelfLink.url(entry.film ? "film" : "book", ""))
        }
        .configurationDisplayName(say("내 책장", "My shelf", "わたしの本棚", "我的书架"))
        .description(say("최근 읽은 책의 책등이나 최근 본 영화의 포스터를 보여 줍니다. 길게 눌러 책과 영화 중에 고릅니다.", "Spines of recent books or posters of recent films. Touch and hold to choose.", "最近読んだ本の背表紙か、最近観た映画のポスターを表示します。長押しで選べます。", "显示最近读过的书的书脊或最近看过的电影海报。长按即可选择。"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

// MARK: 문장

struct QuoteEntry: TimelineEntry {
    var date: Date
    var quote: ShelfData.Quote?
    var cover: ShelfData.Picture?
}

/// 세 시간마다 다음 문장으로 넘어간다
struct QuoteProvider: AppIntentTimelineProvider {
    private static let every: TimeInterval = 3 * 60 * 60

    private func load(_ choice: QuoteChoice) -> ShelfData {
        var data = ShelfStore.load() ?? ShelfData()
        if choice.kind != .all { data.q = data.q.filter { $0.k == choice.kind.rawValue } }
        return data
    }

    private func entry(_ date: Date, _ data: ShelfData) -> QuoteEntry {
        guard !data.q.isEmpty else { return QuoteEntry(date: date) }
        let quote = data.q[Int(date.timeIntervalSince1970 / Self.every) % data.q.count]
        return QuoteEntry(date: date, quote: quote, cover: data.c[quote.k + ":" + quote.id])
    }

    func placeholder(in context: Context) -> QuoteEntry { QuoteEntry(date: Date()) }
    func snapshot(for choice: QuoteChoice, in context: Context) async -> QuoteEntry { entry(Date(), load(choice)) }
    func timeline(for choice: QuoteChoice, in context: Context) async -> Timeline<QuoteEntry> {
        let data = load(choice), now = Date()
        guard data.q.count > 1 else { return Timeline(entries: [entry(now, data)], policy: .never) }
        let next = (floor(now.timeIntervalSince1970 / Self.every) + 1) * Self.every
        let later = (0..<8).map { entry(Date(timeIntervalSince1970: next + Double($0) * Self.every), data) }
        return Timeline(entries: [entry(now, data)] + later, policy: .atEnd)
    }
}

struct QuoteWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "quote", intent: QuoteChoice.self, provider: QuoteProvider()) { entry in
            Sized { QuoteView(quote: entry.quote, cover: entry.cover, size: $0) }
                .widgetURL(ShelfLink.url(entry.quote?.k ?? "book", entry.quote?.id ?? ""))
        }
        .configurationDisplayName(say("적어 둔 문장", "Saved lines", "保存した文章", "记下的句子"))
        .description(say("책과 영화에서 적어 둔 문장을 표지와 함께 보여 줍니다. 세 시간마다 바뀝니다.", "Lines you saved, with the cover. Changes every three hours.", "保存した文章を表紙と一緒に表示します。3時間ごとに変わります。", "与封面一起显示记下的句子，每三小时更换。"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular])
    }
}

// MARK: 통계

struct StatsEntry: TimelineEntry {
    var date: Date
    var film = false
    var page = StatsPage.year
    var stats: ShelfData.Stats?
}

/// 날짜가 바뀌면 앱을 열지 않아도 다시 센다
struct StatsProvider: AppIntentTimelineProvider {
    private func entry(_ date: Date, _ choice: StatsChoice) -> StatsEntry {
        StatsEntry(date: date, film: choice.kind == .film, page: StatsPage(rawValue: choice.page.rawValue) ?? .year,
                   stats: ShelfStore.load()?.s[choice.kind.rawValue])
    }

    func placeholder(in context: Context) -> StatsEntry { StatsEntry(date: Date()) }
    func snapshot(for choice: StatsChoice, in context: Context) async -> StatsEntry { entry(Date(), choice) }
    func timeline(for choice: StatsChoice, in context: Context) async -> Timeline<StatsEntry> {
        let now = Date(), today = Calendar.current.startOfDay(for: now)
        let later = (1...3).compactMap { Calendar.current.date(byAdding: .day, value: $0, to: today) }.map { entry($0, choice) }
        return Timeline(entries: [entry(now, choice)] + later, policy: .atEnd)
    }
}

struct StatsWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "stats", intent: StatsChoice.self, provider: StatsProvider()) { entry in
            Sized { StatsView(sum: StatsSum(entry.stats, now: entry.date), film: entry.film, page: entry.page, size: $0) }
                .widgetURL(ShelfLink.url(entry.film ? "film" : "book", entry.page == .month ? "report:m" : "report:y"))
        }
        .configurationDisplayName(say("통계", "Statistics", "統計", "统计"))
        .description(say("올해와 목표, 이번 달, 별점을 보여 줍니다. 길게 눌러 책과 영화, 통계 종류를 고릅니다.", "This year and your goal, this month, or ratings. Touch and hold to choose.", "今年と目標、今月、評価を表示します。長押しで選べます。", "显示今年与目标、本月或评分。长按即可选择。"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

private struct Sized<Content: View>: View {
    @Environment(\.widgetFamily) private var family
    @ViewBuilder let content: (ShelfSize) -> Content

    var body: some View {
        content(size).containerBackground(for: .widget) { Color(UIColor.systemBackground) }
    }

    private var size: ShelfSize {
        switch family {
        case .systemSmall: return .small
        case .systemMedium: return .medium
        case .systemLarge: return .large
        default: return .lock
        }
    }
}
