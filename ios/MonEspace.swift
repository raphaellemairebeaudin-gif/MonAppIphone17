import UIKit
import UniformTypeIdentifiers
import WebKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}

final class BundledAssets: NSObject, WKURLSchemeHandler {
    static let scheme = "monespace"
    static let host = "localhost"
    static let home = URL(string: "monespace://localhost/index.html")!

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, url.host == Self.host,
              let resources = Bundle.main.resourceURL else {
            task.didFailWithError(URLError(.badURL))
            return
        }

        let root = resources.appendingPathComponent("Web", isDirectory: true).standardizedFileURL
        let file = root.appendingPathComponent(String(url.path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let bytes = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }

        let mime: String
        switch file.pathExtension {
        case "js", "mjs": mime = "text/javascript"
        case "css": mime = "text/css"
        case "html": mime = "text/html"
        case "webp": mime = "image/webp"
        case "svg": mime = "image/svg+xml"
        case "webmanifest": mime = "application/manifest+json"
        default: mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        }

        guard let response = HTTPURLResponse(
            url: url, statusCode: 200, httpVersion: "HTTP/1.1",
            headerFields: ["Content-Type": mime, "Content-Length": String(bytes.count)]
        ) else {
            task.didFailWithError(URLError(.badServerResponse))
            return
        }
        task.didReceive(response)
        task.didReceive(bytes)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class WebController: UIViewController, WKNavigationDelegate {
    private lazy var webView: WKWebView = {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(BundledAssets(), forURLScheme: BundledAssets.scheme)
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.navigationDelegate = self
        view.scrollView.contentInsetAdjustmentBehavior = .never
        return view
    }()
    private var watchdog: Timer?

    override func loadView() {
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        loadApp()
    }

    private func loadApp() {
        watchdog?.invalidate()
        webView.load(URLRequest(url: BundledAssets.home))
        watchdog = Timer.scheduledTimer(withTimeInterval: 18, repeats: false) { [weak self] _ in
            Task { @MainActor in
                self?.checkStartup()
            }
        }
    }

    private func checkStartup() {
        webView.evaluateJavaScript("document.querySelector('#launch')?.hidden === true || document.querySelector('#launch-retry')?.hidden === false") { [weak self] result, _ in
            if result as? Bool != true {
                self?.showStartupError()
            }
        }
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        if action.targetFrame?.isMainFrame == false {
            return decisionHandler(.allow)
        }
        if url.scheme == BundledAssets.scheme, url.host == BundledAssets.host {
            return decisionHandler(.allow)
        }
        if url.scheme == "https", action.navigationType == .linkActivated {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                 withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled else { return }
        showStartupError()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        loadApp()
    }

    private func showStartupError() {
        guard presentedViewController == nil else { return }
        let alert = UIAlertController(
            title: "Mon espace",
            message: "L’interface n’a pas pu démarrer.",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "Réessayer", style: .default) { [weak self] _ in
            self?.loadApp()
        })
        present(alert, animated: true)
    }
}
