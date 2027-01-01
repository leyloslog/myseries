import Foundation

/// 화면(index.html)이 만들어 앱에 넘기고, 앱이 위젯과 나누는 기록. 이름은 화면의 JSON과 같다.
struct ShelfData: Codable {
    struct Picture: Codable {
        var id: String
        var t: String
        /// JPEG를 base64로 적은 그림
        var i: String
        var w: Double
        var h: Double
        /// 인터넷이 끊겨 실제 사진 대신 그린 그림이면 true
        var x: Bool?
    }

    struct Quote: Codable {
        var k: String
        var id: String
        var t: String
        /// 책 제목, 저자, 쪽
        var n: String
        var a: String
        var p: String
        /// 형광펜과 볼펜: [시작, 끝, 색]
        var h: [[Int]]
    }

    var book: [Picture] = []
    var film: [Picture] = []
    var q: [Quote] = []
    var c: [String: Picture] = [:]
    var s: [String: Stats] = [:]
    /// 전체 기능을 사지 않아 문장과 통계 위젯이 잠겨 있으면 true
    var l: Bool?

    /// 다 읽은(본) 날의 목록. 해와 달이 바뀌어도 앱을 열지 않고 다시 셀 수 있게 날짜째로 둔다.
    struct Stats: Codable {
        /// 올해 목표
        var g: Int
        /// "2026-12-28,쪽수,별점"
        var e: [String]
    }

    /// 앱을 새로 고친 뒤 처음에는 예전 모양의 파일이 있을 수 있어, 없는 칸은 비워 둔다
    init() {}
    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: CodingKeys.self)
        book = try box.decodeIfPresent([Picture].self, forKey: .book) ?? []
        film = try box.decodeIfPresent([Picture].self, forKey: .film) ?? []
        q = try box.decodeIfPresent([Quote].self, forKey: .q) ?? []
        c = try box.decodeIfPresent([String: Picture].self, forKey: .c) ?? [:]
        s = try box.decodeIfPresent([String: Stats].self, forKey: .s) ?? [:]
        l = try box.decodeIfPresent(Bool.self, forKey: .l)
    }

    /// 새로 받은 것이 대신 그린 그림이면, 전에 받아 둔 실제 사진을 계속 쓴다
    func keepingPhotos(from old: ShelfData?) -> ShelfData {
        guard let old else { return self }
        func pick(_ new: Picture, _ before: Picture?) -> Picture {
            guard new.x == true, let before, before.x != true, before.t == new.t else { return new }
            return before
        }
        var out = self
        out.book = book.map { item in pick(item, old.book.first { $0.id == item.id }) }
        out.film = film.map { item in pick(item, old.film.first { $0.id == item.id }) }
        out.c = Dictionary(uniqueKeysWithValues: c.map { ($0.key, pick($0.value, old.c[$0.key])) })
        return out
    }
}

/// 앱과 위젯이 함께 쓰는 폴더. 앱 번호가 com.a.b면 폴더는 group.com.a.b다.
enum ShelfStore {
    private static var file: URL? {
        guard var id = Bundle.main.bundleIdentifier else { return nil }
        if Bundle.main.bundlePath.hasSuffix(".appex") { id = id.components(separatedBy: ".").dropLast().joined(separator: ".") }
        return FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: "group." + id)?
            .appendingPathComponent("shelf.json")
    }

    static func load() -> ShelfData? {
        file.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONDecoder().decode(ShelfData.self, from: $0) }
    }

    static func save(_ json: Data) -> Bool {
        guard let file, let new = try? JSONDecoder().decode(ShelfData.self, from: json),
              let data = try? JSONEncoder().encode(new.keepingPhotos(from: load())) else { return false }
        // 잠금 화면 위젯도 읽을 수 있어야 한다
        return (try? data.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])) != nil
    }
}

/// 위젯을 누르면 앱에 전해지는 주소
enum ShelfLink {
    static func url(_ kind: String, _ id: String) -> URL {
        var parts = URLComponents()
        parts.scheme = "bookshelf"
        parts.host = "open"
        parts.queryItems = [URLQueryItem(name: "kind", value: kind), URLQueryItem(name: "id", value: id)]
        return parts.url!
    }

    static func read(_ url: URL) -> (kind: String, id: String)? {
        guard url.scheme == "bookshelf", let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
              let kind = items.first(where: { $0.name == "kind" })?.value, ["book", "film"].contains(kind) else { return nil }
        return (kind, items.first { $0.name == "id" }?.value ?? "")
    }
}

/// 아이폰 언어에 맞는 말을 고른다
func say(_ ko: String, _ en: String, _ ja: String, _ zh: String) -> String {
    for language in Locale.preferredLanguages {
        switch language.prefix(2) {
        case "ko": return ko
        case "en": return en
        case "ja": return ja
        case "zh": return zh
        default: continue
        }
    }
    return en
}
