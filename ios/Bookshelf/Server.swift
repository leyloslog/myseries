import Foundation

/// 책과 영화를 검색해 주는 내 Cloudflare 주소. 인증키는 앱이 아니라 그 서버에만 있다.
enum Server {
    private static let key = "server"

    static var base: URL? {
        normalize(UserDefaults.standard.string(forKey: key) ?? "")
    }

    static func set(_ url: URL?) {
        UserDefaults.standard.set(url?.absoluteString, forKey: key)
    }

    /// "내주소.workers.dev"처럼 적어도 받아들이고, 뒤에 붙은 경로는 버린다.
    static func normalize(_ text: String) -> URL? {
        var text = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.lowercased().hasPrefix("http://") { text = String(text.dropFirst(7)) }
        if !text.lowercased().hasPrefix("https://") { text = "https://" + text }
        guard let parts = URLComponents(string: text), let host = parts.host,
              host.contains(".") || host == "localhost" else { return nil }
        var clean = URLComponents()
        clean.scheme = "https"
        clean.host = host.lowercased()
        clean.port = parts.port
        return clean.url
    }

    /// 책장 서버가 맞는지 빈 검색을 한 번 보내 확인한다.
    static func check(_ base: URL, done: @escaping (Bool) -> Void) {
        guard let url = URL(string: "/api/books?q=", relativeTo: base) else { return done(false) }
        URLSession.shared.dataTask(with: URLRequest(url: url, timeoutInterval: 15)) { data, _, _ in
            let body = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
            let ok = body?["items"] != nil || body?["error"] != nil
            DispatchQueue.main.async { done(ok) }
        }.resume()
    }
}
