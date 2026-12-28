import UIKit
import WebKit

final class ShelfViewController: UIViewController {
    private let handler = ShelfSchemeHandler()
    private var web: WKWebView!
    private var asked = false
    private var loaded = false

    /// 화면(index.html)이 쓰는 다리. 안드로이드 앱도 같은 이름과 모양으로 만들면 화면은 고칠 필요가 없다.
    private static let bridge = """
    window.ShelfApp = {
      platform: 'ios',
      save: (name, data) => window.webkit.messageHandlers.shelf.postMessage({ do: 'save', name, data }),
      server: () => window.webkit.messageHandlers.shelf.postMessage({ do: 'server' })
    };
    """

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground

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
    }

    /// 시계 자리의 높이가 정해진 뒤에 화면을 부른다. 먼저 부르면 그만큼 내려간 채 시작해 제목이 가려진다.
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard !loaded, view.window != nil else { return }
        loaded = true
        web.load(URLRequest(url: ShelfSchemeHandler.home))
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if !asked, Server.base == nil, !UserDefaults.standard.bool(forKey: "server-later") { askServer() }
        asked = true
    }

    // MARK: 검색 서버

    private func askServer(_ text: String? = nil, problem: String? = nil) {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(
            title: "검색 서버",
            message: problem ?? "지금 쓰는 내 Cloudflare 주소를 넣으면 책과 영화를 검색할 수 있습니다. 설정에서 언제든 바꿀 수 있습니다.",
            preferredStyle: .alert)
        alert.addTextField {
            $0.text = text ?? Server.base?.host
            $0.placeholder = "내주소.workers.dev"
            $0.keyboardType = .URL
            $0.autocapitalizationType = .none
            $0.autocorrectionType = .no
            $0.clearButtonMode = .whileEditing
        }
        alert.addAction(UIAlertAction(title: "나중에", style: .cancel) { _ in
            UserDefaults.standard.set(true, forKey: "server-later")
        })
        alert.addAction(UIAlertAction(title: "연결", style: .default) { [weak self, weak alert] _ in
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
            return askServer(text, problem: "주소를 다시 확인해 주세요. 예: 내주소.workers.dev")
        }
        Server.check(url) { [weak self] ok in
            guard let self else { return }
            guard ok else {
                return self.askServer(text, problem: "이 주소에서 책장 서버를 찾지 못했습니다. 주소와 인터넷 연결을 확인해 주세요.")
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
