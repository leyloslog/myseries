import Foundation
import WebKit

/// shelf://app/ 주소를 처리한다. 화면은 앱에 든 index.html을 주고, /api/ 요청은 내 서버로 넘긴다.
/// 화면과 검색이 같은 주소라서 표지 색을 읽는 기능도 웹과 똑같이 동작한다.
final class ShelfSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "shelf"
    static let home = URL(string: "shelf://app/")!

    private var running: [ObjectIdentifier: URLSessionDataTask] = [:]
    private let session: URLSession = {
        let config = URLSessionConfiguration.default
        config.timeoutIntervalForRequest = 20
        config.httpShouldSetCookies = false
        return URLSession(configuration: config)
    }()

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        if url.path == "/" || url.path.isEmpty {
            let html = page()
            answer(task, url, html == nil ? 500 : 200, "text/html; charset=utf-8", html ?? Data())
        } else if url.path.hasPrefix("/api/"), let target = remote(url) {
            forward(task, url, target)
        } else {
            answer(task, url, 404, "text/plain; charset=utf-8", Data())
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        running.removeValue(forKey: ObjectIdentifier(task))?.cancel()
    }

    private func page() -> Data? {
        guard let file = Bundle.main.url(forResource: "index", withExtension: "html"),
              var html = try? String(contentsOf: file, encoding: .utf8) else { return nil }
        if Server.base != nil {
            html = html.replacingOccurrences(of: "<html lang=\"ko\">", with: "<html lang=\"ko\" data-api=\"1\">")
        }
        return Data(html.utf8)
    }

    private func remote(_ url: URL) -> URL? {
        guard let base = Server.base, let from = URLComponents(url: url, resolvingAgainstBaseURL: false),
              var to = URLComponents(url: base, resolvingAgainstBaseURL: false) else { return nil }
        to.percentEncodedPath = from.percentEncodedPath
        to.percentEncodedQuery = from.percentEncodedQuery
        return to.url
    }

    private func forward(_ task: WKURLSchemeTask, _ url: URL, _ target: URL) {
        let id = ObjectIdentifier(task)
        let request = session.dataTask(with: target) { [weak self] data, response, error in
            DispatchQueue.main.async {
                // 화면이 이미 취소한 요청에 답하면 앱이 꺼지므로, 남아 있을 때만 답한다
                guard let self, self.running.removeValue(forKey: id) != nil else { return }
                if let http = response as? HTTPURLResponse, let data {
                    let type = http.value(forHTTPHeaderField: "Content-Type") ?? "application/octet-stream"
                    self.answer(task, url, http.statusCode, type, data)
                } else {
                    task.didFailWithError(error ?? URLError(.badServerResponse))
                }
            }
        }
        running[id] = request
        request.resume()
    }

    private func answer(_ task: WKURLSchemeTask, _ url: URL, _ status: Int, _ type: String, _ data: Data) {
        let headers = ["Content-Type": type, "Content-Length": String(data.count), "Cache-Control": "no-store"]
        guard let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: headers) else { return }
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
}
