import SwiftUI
import WidgetKit

@main
struct ShelfWidgets: WidgetBundle {
    var body: some Widget {
        SpinesWidget()
        QuoteWidget()
        PostersWidget()
    }
}

struct ShelfEntry: TimelineEntry {
    var date: Date
    var data: ShelfData
}

/// 책장과 영화: 앱에서 기록이 바뀔 때만 다시 그린다
struct ShelfProvider: TimelineProvider {
    func placeholder(in context: Context) -> ShelfEntry { ShelfEntry(date: Date(), data: ShelfData()) }

    func getSnapshot(in context: Context, completion: @escaping (ShelfEntry) -> Void) {
        completion(ShelfEntry(date: Date(), data: ShelfStore.load() ?? ShelfData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ShelfEntry>) -> Void) {
        completion(Timeline(entries: [ShelfEntry(date: Date(), data: ShelfStore.load() ?? ShelfData())], policy: .never))
    }
}

/// 문장: 세 시간마다 다음 문장으로 넘어간다
struct QuoteProvider: TimelineProvider {
    private static let every: TimeInterval = 3 * 60 * 60

    private func entry(_ date: Date, _ data: ShelfData) -> ShelfEntry {
        let turn = data.q.isEmpty ? 0 : Int(date.timeIntervalSince1970 / Self.every) % data.q.count
        var one = ShelfData()
        if let quote = data.q.dropFirst(turn).first {
            one.q = [quote]
            let key = quote.k + ":" + quote.id
            if let cover = data.c[key] { one.c = [key: cover] }
        }
        return ShelfEntry(date: date, data: one)
    }

    func placeholder(in context: Context) -> ShelfEntry { ShelfEntry(date: Date(), data: ShelfData()) }

    func getSnapshot(in context: Context, completion: @escaping (ShelfEntry) -> Void) {
        completion(entry(Date(), ShelfStore.load() ?? ShelfData()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<ShelfEntry>) -> Void) {
        let data = ShelfStore.load() ?? ShelfData(), now = Date()
        guard data.q.count > 1 else { return completion(Timeline(entries: [entry(now, data)], policy: .never)) }
        let next = (floor(now.timeIntervalSince1970 / Self.every) + 1) * Self.every
        let later = (0..<8).map { entry(Date(timeIntervalSince1970: next + Double($0) * Self.every), data) }
        completion(Timeline(entries: [entry(now, data)] + later, policy: .atEnd))
    }
}

private struct Sized<Content: View>: View {
    @Environment(\.widgetFamily) private var family
    @ViewBuilder let content: (ShelfSize) -> Content

    var body: some View {
        let size: ShelfSize = {
            switch family {
            case .systemMedium: return .medium
            case .systemLarge: return .large
            case .systemSmall: return .small
            default: return .lock
            }
        }()
        if #available(iOS 17.0, *) {
            content(size).containerBackground(for: .widget) { Color(UIColor.systemBackground) }
        } else if size == .lock {
            content(size)
        } else {
            content(size).padding(16).background(Color(UIColor.systemBackground))
        }
    }
}

struct SpinesWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "spines", provider: ShelfProvider()) { entry in
            Sized { SpinesView(books: entry.data.book, size: $0) }.widgetURL(ShelfLink.url("book", ""))
        }
        .configurationDisplayName(say("내 책장", "My shelf", "わたしの本棚", "我的书架"))
        .description(say("최근 읽은 책의 책등을 꽂아 둡니다.", "The spines of books you read lately.", "最近読んだ本の背表紙を並べます。", "摆放最近读过的书的书脊。"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct PostersWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "posters", provider: ShelfProvider()) { entry in
            Sized { PostersView(films: entry.data.film, size: $0) }.widgetURL(ShelfLink.url("film", ""))
        }
        .configurationDisplayName(say("내 영화관", "My films", "わたしの映画館", "我的影院"))
        .description(say("최근 본 영화의 포스터를 걸어 둡니다.", "Posters of films you watched lately.", "最近観た映画のポスターを並べます。", "挂上最近看过的电影海报。"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}

struct QuoteWidget: Widget {
    private var families: [WidgetFamily] {
        if #available(iOS 16.0, *) { return [.systemSmall, .systemMedium, .systemLarge, .accessoryRectangular] }
        return [.systemSmall, .systemMedium, .systemLarge]
    }

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "quote", provider: QuoteProvider()) { entry in
            let quote = entry.data.q.first
            Sized { QuoteView(quote: quote, cover: entry.data.c.values.first, size: $0) }
                .widgetURL(ShelfLink.url(quote?.k ?? "book", quote?.id ?? ""))
        }
        .configurationDisplayName(say("적어 둔 문장", "Saved lines", "保存した文章", "记下的句子"))
        .description(say("책과 영화에서 적어 둔 문장을 표지와 함께 보여 줍니다. 세 시간마다 바뀝니다.", "Lines you saved, with the cover. Changes every three hours.", "保存した文章を表紙と一緒に表示します。3時間ごとに変わります。", "与封面一起显示记下的句子，每三小时更换。"))
        .supportedFamilies(families)
    }
}
