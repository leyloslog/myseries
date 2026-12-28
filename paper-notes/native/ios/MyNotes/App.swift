import SwiftUI
import UIKit
import WebKit

/// 나의 노트. 화면과 기능은 app 폴더의 웹 파일 그대로이고, 여기서는 그 파일을 띄우고
/// 저장, 파일 내보내기, 복사, 바깥 링크만 아이폰 기능으로 잇는다. 인터넷은 PubMed를 찾을 때만 쓴다.
@main
struct MyNotesApp: App {
    var body: some Scene {
        WindowGroup { NoteScreen().ignoresSafeArea() }
    }
}

struct NoteScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> NoteController { NoteController() }
    func updateUIViewController(_ controller: NoteController, context: Context) {}
}

final class NoteController: UIViewController {
    private var web: WKWebView!
    private let store = NoteStore()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(NoteFiles(store), forURLScheme: "note")
        config.allowsInlineMediaPlayback = true
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "note")
        for name in ["pubmed", "bridge"] {
            guard let url = Bundle.main.url(forResource: name, withExtension: "js", subdirectory: "web"),
                  let source = try? String(contentsOf: url, encoding: .utf8) else { fatalError("web/\(name).js가 앱에 없습니다") }
            config.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsLinkPreview = false
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.backgroundColor = .systemBackground
        web.scrollView.bounces = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        #if DEBUG
        web.isInspectable = true
        #endif
        view.addSubview(web)
        web.load(URLRequest(url: URL(string: "note://app/index.html")!))
        NotificationCenter.default.addObserver(self, selector: #selector(leave), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    /// 다른 앱으로 넘어갈 때 쓰던 글을 마저 저장한다.
    @objc private func leave() {
        let app = UIApplication.shared
        var id = UIBackgroundTaskIdentifier.invalid
        let end = { if id != .invalid { app.endBackgroundTask(id); id = .invalid } }
        id = app.beginBackgroundTask(expirationHandler: end)
        web.evaluateJavaScript("window.__leave && __leave()") { [store] _, _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { store.settle(end) }
        }
    }

    /// 공유 창을 띄운다. '파일에 저장', 에어드롭, 메일, 다른 앱으로 보내기가 여기 있다.
    private func share(_ file: URL, _ reply: @escaping (Any?, String?) -> Void) {
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
        sheet.popoverPresentationController?.permittedArrowDirections = []
        sheet.completionWithItemsHandler = { _, done, _, _ in
            try? FileManager.default.removeItem(at: file.deletingLastPathComponent())
            reply(done, nil)
        }
        present(sheet, animated: true)
    }
}

extension NoteController: WKScriptMessageHandlerWithReply {
    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, let m = message.body as? [String: Any], let op = m["op"] as? String else { return reply(nil, "bad message") }
        func s(_ k: String) -> String { m[k] as? String ?? "" }
        let box = s("store"), key = s("key"), id = s("id")
        switch op {
        case "list": let prefix = s("prefix"); store.run(reply) { try $0.list(box, prefix) }
        case "get": store.run(reply) { try $0.get(box, key) ?? NSNull() }
        case "has": store.run(reply) { FileManager.default.fileExists(atPath: $0.file(box, key).path) }
        case "set": let value = s("value"); store.run(reply) { try $0.set(box, key, value); return true }
        case "del": store.run(reply) { try $0.del(box, key); return true }
        case "chunk": let first = m["first"] as? Bool ?? false, data = s("data"); store.run(reply) { try $0.chunk(id, first, data); return true }
        case "keep": store.run(reply) { try $0.keep(id, box, key); return true }
        case "share":
            let name = s("name")
            store.run({ [weak self] path, error in
                guard let self, let path = path as? String else { return reply(nil, error ?? "no file") }
                self.share(URL(fileURLWithPath: path), reply)
            }) { try $0.named(id, name).path }
        case "copy": UIPasteboard.general.string = s("text"); reply(true, nil)
        case "copyImage":
            guard let data = Data(base64Encoded: s("data")), let image = UIImage(data: data) else { return reply(nil, "bad image") }
            UIPasteboard.general.image = image; reply(true, nil)
        default: reply(nil, "unknown op")
        }
    }
}

extension NoteController: WKNavigationDelegate, WKUIDelegate {
    /// 앱의 파일만 앱 안에서 연다. 사전, 번역, 논문 링크는 사파리나 그 앱으로 보낸다.
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url, !["note", "about", "blob"].contains(url.scheme ?? "") else { return decisionHandler(.allow) }
        if url.scheme == "https" { UIApplication.shared.open(url) }
        decisionHandler(.cancel)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    /// 메모리가 모자라 화면이 꺼졌으면 다시 띄운다. 자료는 파일에 있고, 보던 쪽도 다시 열린다.
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    #if DEBUG
    /// 자동 검사용: NOTES_JS에 적힌 자바스크립트를 돌리고 결과를 찍는다.
    func webView(_ w: WKWebView, didFinish navigation: WKNavigation!) {
        guard let js = ProcessInfo.processInfo.environment["NOTES_JS"] else { return }
        w.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { print("CHECK", $0); fflush(stdout) }
    }
    #endif
}

/// 자료, 필기, PDF. 한 항목이 파일 하나이고, 아이폰 백업(iCloud, 맥)에 들어간다.
final class NoteStore: @unchecked Sendable {
    private let queue = DispatchQueue(label: "notes.store", qos: .userInitiated)
    private let fm = FileManager.default
    private let root = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("notes")
    private let temp = FileManager.default.temporaryDirectory.appendingPathComponent("notes")
    private static let boxes: Set<String> = ["items", "ann", "misc", "blobs"]

    init() { try? fm.removeItem(at: temp) }

    /// 일을 차례대로 하나씩 하고, 답은 화면 쪽 줄에서 돌려준다.
    func run(_ reply: @escaping (Any?, String?) -> Void, _ work: @escaping (NoteStore) throws -> Any) {
        queue.async { [self] in
            var value: Any?, failed: String?
            do { value = try work(self) } catch { failed = error.localizedDescription }
            let result = (value, failed)
            DispatchQueue.main.async { reply(result.0, result.1) }
        }
    }

    func settle(_ done: @escaping () -> Void) { queue.async { DispatchQueue.main.async(execute: done) } }

    private func folder(_ box: String) -> URL { root.appendingPathComponent(Self.boxes.contains(box) ? box : "misc") }
    private func safe(_ key: String) -> String { key.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? "_" }
    func file(_ box: String, _ key: String) -> URL { folder(box).appendingPathComponent(safe(key)) }

    func list(_ box: String, _ prefix: String) throws -> [String: String] {
        guard fm.fileExists(atPath: folder(box).path) else { return [:] }
        let start = prefix.isEmpty ? "" : safe(prefix)
        var out: [String: String] = [:]
        for f in try fm.contentsOfDirectory(at: folder(box), includingPropertiesForKeys: nil) where f.lastPathComponent.hasPrefix(start) {
            if let key = f.lastPathComponent.removingPercentEncoding { out[key] = try String(contentsOf: f, encoding: .utf8) }
        }
        return out
    }

    func get(_ box: String, _ key: String) throws -> String? {
        let f = file(box, key)
        return fm.fileExists(atPath: f.path) ? try String(contentsOf: f, encoding: .utf8) : nil
    }

    func set(_ box: String, _ key: String, _ value: String) throws {
        try fm.createDirectory(at: folder(box), withIntermediateDirectories: true)
        try Data(value.utf8).write(to: file(box, key), options: .atomic)
    }

    func del(_ box: String, _ key: String) throws {
        let f = file(box, key)
        if fm.fileExists(atPath: f.path) { try fm.removeItem(at: f) }
    }

    private func part(_ id: String) -> URL { temp.appendingPathComponent(safe(id)) }

    func chunk(_ id: String, _ first: Bool, _ text: String) throws {
        guard let data = Data(base64Encoded: text) else { throw CocoaError(.fileReadCorruptFile) }
        if first {
            try fm.createDirectory(at: temp, withIntermediateDirectories: true)
            return try data.write(to: part(id))
        }
        let h = try FileHandle(forWritingTo: part(id))
        defer { try? h.close() }
        try h.seekToEnd()
        try h.write(contentsOf: data)
    }

    func keep(_ id: String, _ box: String, _ key: String) throws {
        try fm.createDirectory(at: folder(box), withIntermediateDirectories: true)
        try del(box, key)
        try fm.moveItem(at: part(id), to: file(box, key))
    }

    /// 내보낼 파일에 이름을 붙인다.
    func named(_ id: String, _ name: String) throws -> URL {
        let dir = temp.appendingPathComponent("out-" + safe(id))
        try fm.createDirectory(at: dir, withIntermediateDirectories: true)
        let to = dir.appendingPathComponent(name.replacingOccurrences(of: "/", with: "-"))
        try fm.moveItem(at: part(id), to: to)
        return to
    }

    func data(_ box: String, _ key: String, _ done: @escaping (Data?) -> Void) {
        queue.async { [self] in
            let d = try? Data(contentsOf: file(box, key), options: .mappedIfSafe)
            DispatchQueue.main.async { done(d) }
        }
    }
}

/// note://app/… 주소로 앱에 담긴 웹 파일과 저장해 둔 PDF를 내준다.
final class NoteFiles: NSObject, WKURLSchemeHandler {
    private static let types = ["html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "woff2": "font/woff2", "txt": "text/plain"]
    private static let font = "https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.css"
    private let store: NoteStore
    private var live = Set<ObjectIdentifier>()

    init(_ store: NoteStore) { self.store = store }

    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        live.insert(ObjectIdentifier(task))
        guard let url = task.request.url, let base = Bundle.main.resourceURL?.standardizedFileURL else { return send(task, nil, "") }
        if url.path.hasPrefix("/_file/blobs/") {
            return store.data("blobs", url.lastPathComponent) { [weak self] in self?.send(task, $0, "application/pdf") }
        }
        let native = url.path.hasPrefix("/_native/")
        let folder = base.appendingPathComponent(native ? "web" : "app")
        let file = folder.appendingPathComponent(native ? String(url.path.dropFirst(9)) : url.path).standardizedFileURL
        guard file.path.hasPrefix(folder.path + "/"), let type = Self.types[file.pathExtension], var data = try? Data(contentsOf: file) else { return send(task, nil, "") }
        if file.lastPathComponent == "index.html", let html = String(data: data, encoding: .utf8) {
            // 인터넷 글꼴 대신 앱에 담긴 글꼴을 쓴다.
            data = Data(html.replacingOccurrences(of: Self.font, with: "_native/fonts/pretendard.css").utf8)
        }
        send(task, data, type.hasPrefix("text") ? type + "; charset=utf-8" : type)
    }

    /// 이미 그만둔 요청에 답하면 앱이 꺼지므로, 살아 있는지 먼저 본다.
    private func send(_ task: WKURLSchemeTask, _ data: Data?, _ type: String) {
        guard live.remove(ObjectIdentifier(task)) != nil else { return }
        guard let data, let url = task.request.url,
              let head = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": type, "Content-Length": "\(data.count)"])
        else { return task.didFailWithError(URLError(.fileDoesNotExist)) }
        task.didReceive(head)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) { live.remove(ObjectIdentifier(task)) }
}
