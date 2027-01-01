import SwiftUI
import UIKit
import WidgetKit

/// 위젯 크기. 시험에서도 그대로 그려 볼 수 있게 WidgetKit과 떼어 놓았다.
enum ShelfSize { case small, medium, large, lock }

func pretendard(_ size: CGFloat, bold: Bool = false) -> Font {
    .custom(bold ? "Pretendard-SemiBold" : "Pretendard-Regular", fixedSize: size)
}

private struct Photo: View {
    let picture: ShelfData.Picture

    var body: some View {
        if let data = Data(base64Encoded: picture.i), let image = UIImage(data: data) {
            fullColor(Image(uiImage: image).resizable())
        } else {
            Color.gray
        }
    }

    /// 홈 화면을 한 가지 색으로 물들여 써도 책은 제 색으로 보인다
    @ViewBuilder private func fullColor(_ image: Image) -> some View {
        if #available(iOS 18.0, *) { image.widgetAccentedRenderingMode(.fullColor) } else { image }
    }
}

struct EmptyShelfView: View {
    let text: String

    var body: some View {
        Text(text)
            .font(pretendard(13))
            .foregroundColor(.secondary)
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

/// 전체 기능을 사기 전의 문장과 통계 위젯. 누르면 구입 창이 열린다.
struct LockedView: View {
    var body: some View {
        EmptyShelfView(text: say("전체 기능을 열면\n여기에 보입니다", "Open the full version\nto see this here", "すべての機能を開くと\nここに表示されます", "开启完整功能后\n会显示在这里"))
    }
}

/// 최근 읽은 책의 책등
struct SpinesView: View {
    let books: [ShelfData.Picture]
    let size: ShelfSize

    var body: some View {
        if books.isEmpty {
            EmptyShelfView(text: say("책을 추가하면\n여기에 꽂힙니다", "Add a book and\nit will stand here", "本を追加すると\nここに並びます", "添加图书后\n会摆在这里"))
        } else {
            GeometryReader { space in
                let count = size == .large ? 2 : 1
                let gap: CGFloat = 16
                let height = (space.size.height - gap * CGFloat(count - 1)) / CGFloat(count)
                let rows = Self.rows(books, count: count, width: space.size.width, height: height - 1)
                VStack(spacing: gap) {
                    ForEach(0..<count, id: \.self) { row in
                        VStack(alignment: .leading, spacing: 0) {
                            Spacer(minLength: 0)
                            HStack(alignment: .bottom, spacing: 0) {
                                ForEach(rows.items[row], id: \.id) { book in
                                    spine(book, scale: rows.scale)
                                }
                            }
                            Rectangle().fill(Color.primary.opacity(0.55)).frame(height: 1)
                        }
                        .frame(width: space.size.width, height: height, alignment: .bottomLeading)
                    }
                }
            }
        }
    }

    @ViewBuilder private func spine(_ book: ShelfData.Picture, scale: CGFloat) -> some View {
        let picture = Photo(picture: book)
            .frame(width: book.w * scale, height: book.h * scale)
            .overlay(Rectangle().strokeBorder(Color.gray.opacity(0.35), lineWidth: 0.5))
            .accessibilityLabel(book.t)
        if size == .small { picture } else { Link(destination: ShelfLink.url("book", book.id)) { picture } }
    }

    /// 왼쪽부터 폭이 찰 때까지 꽂는다
    static func rows(_ books: [ShelfData.Picture], count: Int, width: CGFloat, height: CGFloat) -> (items: [[ShelfData.Picture]], scale: CGFloat) {
        let scale = height / CGFloat(max(1, books.map(\.h).max() ?? 1))
        var items = Array(repeating: [ShelfData.Picture](), count: count)
        var row = 0, used: CGFloat = 0
        for book in books {
            let wide = CGFloat(book.w) * scale
            if used + wide > width, !items[row].isEmpty {
                row += 1
                used = 0
                if row == count { break }
            }
            items[row].append(book)
            used += wide
        }
        return (items, scale)
    }
}

/// 최근 본 영화의 포스터
struct PostersView: View {
    let films: [ShelfData.Picture]
    let size: ShelfSize

    var body: some View {
        if films.isEmpty {
            EmptyShelfView(text: say("영화를 추가하면\n여기에 걸립니다", "Add a film and\nit will hang here", "映画を追加すると\nここに並びます", "添加电影后\n会挂在这里"))
        } else {
            let across = size == .small ? 2 : size == .medium ? 4 : 3
            let down = size == .large ? 2 : 1
            GeometryReader { space in
                let gap: CGFloat = 8
                let width = min((space.size.width - gap * CGFloat(across - 1)) / CGFloat(across),
                                (space.size.height - gap * CGFloat(down - 1)) / CGFloat(down) / 1.45)
                VStack(alignment: .leading, spacing: gap) {
                    ForEach(0..<down, id: \.self) { row in
                        HStack(spacing: gap) {
                            ForEach(Array(films.dropFirst(row * across).prefix(across)), id: \.id) { film in
                                poster(film, width: width)
                            }
                        }
                    }
                }
                .frame(width: space.size.width, height: space.size.height, alignment: films.count < across ? .leading : .center)
            }
        }
    }

    @ViewBuilder private func poster(_ film: ShelfData.Picture, width: CGFloat) -> some View {
        let picture = Photo(picture: film)
            .aspectRatio(CGFloat(film.w / max(1, film.h)), contentMode: .fill)
            .frame(width: width, height: width * 1.45)
            .clipShape(RoundedRectangle(cornerRadius: 4))
            .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(Color.gray.opacity(0.35), lineWidth: 0.5))
            .accessibilityLabel(film.t)
        if size == .small { picture } else { Link(destination: ShelfLink.url("film", film.id)) { picture } }
    }
}

/// 적어 둔 문장과 그 책
struct QuoteView: View {
    let quote: ShelfData.Quote?
    let cover: ShelfData.Picture?
    let size: ShelfSize

    var body: some View {
        if let quote {
            switch size {
            case .lock:
                VStack(alignment: .leading, spacing: 1) {
                    Text(quote.t).font(pretendard(13, bold: true)).lineLimit(3).minimumScaleFactor(0.85)
                    if !quote.n.isEmpty, quote.t.count < 34 { Text(quote.n).font(pretendard(11)).lineLimit(1).opacity(0.7) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case .small:
                VStack(alignment: .leading, spacing: 8) {
                    sentence(quote, 14)
                    Spacer(minLength: 0)
                    HStack(spacing: 7) {
                        if let cover { picture(cover, height: 28) }
                        Text(quote.n).font(pretendard(11, bold: true)).lineLimit(2)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            case .medium:
                GeometryReader { space in
                    HStack(alignment: .top, spacing: 16) {
                        if let cover { picture(cover, height: space.size.height) }
                        VStack(alignment: .leading, spacing: 8) {
                            sentence(quote, 15)
                            Spacer(minLength: 0)
                            source(quote)
                        }
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    }
                }
            case .large:
                VStack(alignment: .leading, spacing: 16) {
                    sentence(quote, 20)
                    Spacer(minLength: 0)
                    HStack(alignment: .bottom, spacing: 14) {
                        if let cover { picture(cover, height: 116) }
                        source(quote)
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            }
        } else if size == .lock {
            Text(say("적어 둔 문장이 없습니다", "No saved lines yet", "保存した文章がありません", "还没有保存的句子")).font(pretendard(12))
        } else {
            EmptyShelfView(text: say("책에서 만난 문장을 적으면\n여기에 보입니다", "Save a line from a book\nand it will show here", "本の一文を保存すると\nここに表示されます", "记下书中的句子后\n会显示在这里"))
        }
    }

    private func sentence(_ quote: ShelfData.Quote, _ size: CGFloat) -> some View {
        Text(Self.marked(quote)).font(pretendard(size)).lineSpacing(size * 0.3).minimumScaleFactor(0.7)
    }

    private func source(_ quote: ShelfData.Quote) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            if !quote.n.isEmpty { Text(quote.n).font(pretendard(12, bold: true)).lineLimit(1) }
            if !quote.a.isEmpty { Text(quote.a).font(pretendard(11)).foregroundColor(.secondary).lineLimit(1) }
        }
    }

    private func picture(_ cover: ShelfData.Picture, height: CGFloat) -> some View {
        Photo(picture: cover)
            .frame(width: height * CGFloat(cover.w / max(1, cover.h)), height: height)
            .overlay(Rectangle().strokeBorder(Color.gray.opacity(0.35), lineWidth: 0.5))
            .accessibilityHidden(true)
    }

    private static let colors: [Color] = [(255, 228, 92), (181, 239, 189), (255, 194, 218), (17, 17, 17), (217, 45, 32), (29, 95, 209)]
        .map { Color(red: Double($0.0) / 255, green: Double($0.1) / 255, blue: Double($0.2) / 255) }

    /// 앱에서 그은 형광펜(0~2)과 볼펜 밑줄(3~5)을 그대로 보인다
    static func marked(_ quote: ShelfData.Quote) -> AttributedString {
        var text = AttributedString(quote.t)
        let units = quote.t.utf16
        for mark in quote.h where mark.count == 3 && mark[0] >= 0 && mark[0] < mark[1] && mark[1] <= units.count && colors.indices.contains(mark[2]) {
            guard let from = units.index(units.startIndex, offsetBy: mark[0]).samePosition(in: quote.t),
                  let to = units.index(units.startIndex, offsetBy: mark[1]).samePosition(in: quote.t) else { continue }
            let start = text.index(text.startIndex, offsetByCharacters: quote.t.distance(from: quote.t.startIndex, to: from))
            let end = text.index(start, offsetByCharacters: quote.t.distance(from: from, to: to))
            if mark[2] < 3 {
                text[start..<end].swiftUI.backgroundColor = colors[mark[2]]
                text[start..<end].swiftUI.foregroundColor = .black
            } else {
                text[start..<end].swiftUI.underlineStyle = Text.LineStyle(pattern: .solid, color: mark[2] == 3 ? .primary : colors[mark[2]])
            }
        }
        return text
    }
}
