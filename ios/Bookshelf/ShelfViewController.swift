import CoreMotion
import UIKit
import WebKit
import WidgetKit

final class ShelfViewController: UIViewController {
    private let handler = ShelfSchemeHandler()
    private var web: WKWebView!
    private var asked = false
    private var loaded = false
    private let lift = UIImpactFeedbackGenerator(style: .medium)
    private let drop = UIImpactFeedbackGenerator(style: .rigid)
    private let tick = UISelectionFeedbackGenerator()
    private let notice = UINotificationFeedbackGenerator()
    private let motion = CMMotionManager()
    private static weak var current: ShelfViewController?
    private static var pending: (kind: String, id: String)?

    /// 화면(index.html)이 쓰는 다리. 안드로이드 앱도 같은 이름과 모양으로 만들면 화면은 고칠 필요가 없다.
    private static let bridge = """
    window.ShelfApp = {
      platform: 'ios',
      save: (name, data) => window.webkit.messageHandlers.shelf.postMessage({ do: 'save', name, data }),
      widget: (data) => window.webkit.messageHandlers.shelf.postMessage({ do: 'widget', data }),
      haptic: (kind) => window.webkit.messageHandlers.shelf.postMessage({ do: 'haptic', kind }),
      pro: (kind) => window.webkit.messageHandlers.shelf.postMessage({ do: 'pro', kind }),
      tilt: (on) => window.webkit.messageHandlers.shelf.postMessage({ do: 'tilt', on }),
      server: () => window.webkit.messageHandlers.shelf.postMessage({ do: 'server' })
    };
    """

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        Self.current = self

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(handler, forURLScheme: ShelfSchemeHandler.scheme)
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.addUserScript(
            WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "shelf")

        web = WKWebView(frame: view.bounds, configuration: config)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .systemBackground
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        Store.listen { [weak self] own in self?.web.evaluateJavaScript("window.shelfPro?.(\(own))", completionHandler: nil) }
        web.load(URLRequest(url: ShelfSchemeHandler.home))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if !asked, Server.base == nil, !UserDefaults.standard.bool(forKey: "server-later") { askServer() }
        asked = true
    }

    // MARK: 위젯

    /// 위젯에서 누른 책을 연다. 화면이 아직 뜨기 전이면 기억해 두었다가 연다.
    static func open(_ url: URL) {
        guard let target = ShelfLink.read(url) else { return }
        pending = target
        current?.openPending()
    }

    private func openPending() {
        guard loaded, let target = Self.pending else { return }
        Self.pending = nil
        web.callAsyncJavaScript("return window.shelfOpen?.(kind, id) ?? false", arguments: ["kind": target.kind, "id": target.id],
                                in: nil, in: .page, completionHandler: nil)
    }

    // MARK: 햅틱

    /// 책을 들 때, 칸을 지날 때, 내려놓을 때, 완독했을 때, 삭제 경고창이 뜰 때. 아이폰 설정에서 햅틱을 끄면 저절로 울리지 않는다.
    private func haptic(_ kind: String) -> Bool {
        switch kind {
        case "lift":
            lift.impactOccurred()
            tick.prepare()
            drop.prepare()
        case "tick":
            tick.selectionChanged()
            tick.prepare()
        case "drop": drop.impactOccurred()
        case "ok": notice.notificationOccurred(.success)
        case "warn": notice.notificationOccurred(.warning)
        default: return false
        }
        return true
    }

    // MARK: 기울이기

    /// 둘러보기 화면이 열려 있는 동안만 중력 방향을 재서 화면에 넘긴다. 값은 저장하거나 밖으로 보내지 않는다.
    private func tilt(_ on: Bool) -> Bool {
        motion.stopDeviceMotionUpdates()
        guard on else { return true }
        guard motion.isDeviceMotionAvailable else { return false }
        motion.deviceMotionUpdateInterval = 1.0 / 40
        motion.startDeviceMotionUpdates(to: .main) { [weak self] data, _ in
            guard let self, let g = data?.gravity else { return }
            self.web.evaluateJavaScript("window.shelfTilt?.(\(g.x),\(g.y),\(g.z))", completionHandler: nil)
        }
        return true
    }

    // MARK: 검색 서버

    private func askServer(_ text: String? = nil, problem: String? = nil) {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(
            title: say("검색 서버", "Search server", "検索サーバー", "搜索服务器"),
            message: problem ?? say("지금 쓰는 내 Cloudflare 주소를 넣으면 책과 영화를 검색할 수 있습니다. 설정에서 언제든 바꿀 수 있습니다.", "Enter your Cloudflare address to search books and films. You can change it later in Settings.", "Cloudflareのアドレスを入れると本と映画を検索できます。設定でいつでも変更できます。", "输入你的Cloudflare地址即可搜索图书和电影，之后可在设置中更改。"),
            preferredStyle: .alert)
        alert.addTextField {
            $0.text = text ?? Server.base?.host
            $0.placeholder = say("내주소.workers.dev", "yourname.workers.dev", "yourname.workers.dev", "yourname.workers.dev")
            $0.keyboardType = .URL
            $0.autocapitalizationType = .none
            $0.autocorrectionType = .no
            $0.clearButtonMode = .whileEditing
        }
        alert.addAction(UIAlertAction(title: say("나중에", "Later", "あとで", "以后再说"), style: .cancel) { _ in
            UserDefaults.standard.set(true, forKey: "server-later")
        })
        alert.addAction(UIAlertAction(title: say("연결", "Connect", "接続", "连接"), style: .default) { [weak self, weak alert] _ in
            self?.connect(alert?.textFields?.first?.text ?? "")
        })
        present(alert, animated: true)
    }

    private func connect(_ text: String) {
        if text.trimmingCharacters(in: .whitespaces).isEmpty {
            Server.set(nil)
            web.reload()
            return
        }
        guard let url = Server.normalize(text) else {
            return askServer(text, problem: say("주소를 다시 확인해 주세요. 예: 내주소.workers.dev", "Check the address. Example: yourname.workers.dev", "アドレスを確認してください。例: yourname.workers.dev", "请检查地址，例如yourname.workers.dev"))
        }
        Server.check(url) { [weak self] ok in
            guard let self else { return }
            guard ok else {
                return self.askServer(text, problem: say("이 주소에서 책장 서버를 찾지 못했습니다. 주소와 인터넷 연결을 확인해 주세요.", "No shelf server was found there. Check the address and your connection.", "このアドレスに本棚サーバーが見つかりません。アドレスと接続を確認してください。", "在该地址找不到书架服务器，请检查地址和网络。"))
            }
            Server.set(url)
            self.web.load(URLRequest(url: ShelfSchemeHandler.home))
        }
    }

    // MARK: 파일 저장

    private func save(_ name: String, _ data: Data, reply: @escaping (Any?, String?) -> Void) {
        let safe = name.replacingOccurrences(of: "/", with: "-")
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let file = folder.appendingPathComponent(safe.isEmpty ? "file" : safe)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: file)
        } catch {
            return reply(nil, "write")
        }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        sheet.completionWithItemsHandler = { _, completed, _, _ in
            // 중간에 다른 앱 화면으로 넘어갔다 오면 여러 번 불릴 수 있어, 창이 닫힐 때 한 번만 답한다
            guard sheet.completionWithItemsHandler != nil else { return }
            sheet.completionWithItemsHandler = nil
            try? FileManager.default.removeItem(at: folder)
            reply(completed, nil)
        }
        present(sheet, animated: true)
    }
}

extension ShelfViewController: WKScriptMessageHandlerWithReply {
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.scheme == ShelfSchemeHandler.scheme,
              let body = message.body as? [String: Any] else { return replyHandler(nil, "bad") }
        switch body["do"] as? String {
        case "server":
            askServer()
            replyHandler(true, nil)
        case "haptic":
            replyHandler(haptic(body["kind"] as? String ?? ""), nil)
        case "pro":
            let kind = body["kind"] as? String ?? ""
            Task { @MainActor in
                let answer = await Store.run(kind)
                replyHandler(answer, answer == nil ? "bad" : nil)
            }
        case "tilt":
            replyHandler(tilt(body["on"] as? Bool ?? false), nil)
        case "widget":
            let ok = (body["data"] as? String).map { ShelfStore.save(Data($0.utf8)) } ?? false
            if ok { WidgetCenter.shared.reloadAllTimelines() }
            replyHandler(ok, nil)
        case "save":
            guard presentedViewController == nil, let name = body["name"] as? String,
                  let text = body["data"] as? String, let data = Data(base64Encoded: text) else { return replyHandler(nil, "bad") }
            save(name, data, reply: replyHandler)
        default:
            replyHandler(nil, "bad")
        }
    }
}

extension ShelfViewController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = action.request.url?.scheme ?? ""
        decisionHandler([ShelfSchemeHandler.scheme, "about", "blob"].contains(scheme) ? .allow : .cancel)
        if scheme == "https", action.navigationType == .linkActivated, action.targetFrame != nil, let url = action.request.url {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        loaded = false
        motion.stopDeviceMotionUpdates()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        loaded = true
        openPending()
    }

    /// 예스24 같은 바깥 링크는 Safari에서 연다
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, url.scheme == "https" { UIApplication.shared.open(url) }
        return nil
    }

    /// 바코드 카메라: 아이폰의 권한 창은 그대로 뜨고, 웹 화면이 한 번 더 묻는 창만 줄인다
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(origin.protocol == ShelfSchemeHandler.scheme && type == .camera ? .grant : .deny)
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        webView.reload()
    }
}
