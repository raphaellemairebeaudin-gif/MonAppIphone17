import UIKit
import WebKit
import UserNotifications

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    var window: UIWindow?
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = WebController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
    func applicationDidBecomeActive(_ application: UIApplication) {
        (window?.rootViewController as? WebController)?.didBecomeActive()
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification) async -> UNNotificationPresentationOptions {
        [.banner, .sound, .list]
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse) async {
        await MainActor.run { (window?.rootViewController as? WebController)?.didBecomeActive() }
    }
}

@MainActor
final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private let startURL = URL(string: "https://raphaellemairebeaudin-gif.github.io/MonAppIphone17/native/")!
    private var notificationJob: Task<Void, Never>?
    private lazy var webView: WKWebView = {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.userContentController.add(self, name: "nativeReminders")
        return WKWebView(frame: .zero, configuration: config)
    }()
    override func loadView() {
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.isOpaque = false
        webView.backgroundColor = .white
        view = webView
    }
    override func viewDidLoad() {
        super.viewDidLoad()
        var req = URLRequest(url: startURL)
        req.cachePolicy = .reloadIgnoringLocalCacheData
        webView.load(req)
    }
    func didBecomeActive() {
        webView.evaluateJavaScript("window.nativeDidBecomeActive?.()") { _, _ in }
    }
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if action.targetFrame?.isMainFrame == false { return .allow }
        if url.scheme == "https", url.host == startURL.host {
            if url.path.hasPrefix("/MonAppIphone17/native/") {
                if action.targetFrame == nil { webView.load(action.request); return .cancel }
                return .allow
            }
            if url.path == "/MonAppIphone17/", URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.contains(where: { $0.name == "oauth_state_id" }) == true {
                var target = URLComponents(url: startURL, resolvingAgainstBaseURL: false)!
                target.percentEncodedQuery = URLComponents(url: url, resolvingAgainstBaseURL: false)?.percentEncodedQuery
                if let next = target.url { webView.load(URLRequest(url: next)) }
                return .cancel
            }
        }
        if url.scheme == "https", action.navigationType == .linkActivated { await UIApplication.shared.open(url) }
        return .cancel
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        guard (error as NSError).code != NSURLErrorCancelled, presentedViewController == nil else { return }
        let alert = UIAlertController(title: "Connexion impossible", message: "Vérifie ta connexion Internet.", preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Réessayer", style: .default) { [weak self] _ in
            guard let self else { return }
            self.webView.load(URLRequest(url: self.startURL))
        })
        present(alert, animated: true)
    }
    private func report(_ state: String) {
        webView.evaluateJavaScript("window.nativeReminderStatus?.('\(state)')") { _, _ in }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "nativeReminders", message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == "https",
              message.frameInfo.securityOrigin.host == startURL.host,
              webView.url?.path.hasPrefix("/MonAppIphone17/native/") == true,
              let body = message.body as? [String: Any], let enabled = body["enabled"] as? Bool else { return }
        let ask = body["ask"] as? Bool ?? false
        let rows = (body["jobs"] as? [[String: Any]] ?? []).prefix(60)
        let jobs: [(String, Date, String)] = rows.compactMap { item in
            guard let id = item["id"] as? String, id.count <= 80,
                  let at = item["at"] as? Double, at.isFinite,
                  let content = item["body"] as? String, content.count <= 200 else { return nil }
            let date = Date(timeIntervalSince1970: at)
            guard date > Date(), date.timeIntervalSinceNow < 23 * 86400 else { return nil }
            return ("routine-" + id, date, content)
        }
        let previous = notificationJob
        notificationJob = Task { [weak self] in
            await previous?.value
            guard let self else { return }
            let center = UNUserNotificationCenter.current()
            if !enabled {
                let pending = await center.pendingNotificationRequests()
                center.removePendingNotificationRequests(withIdentifiers: pending.filter { $0.identifier.hasPrefix("routine-") }.map(\.identifier))
                return
            }
            var settings = await center.notificationSettings()
            if settings.authorizationStatus == .notDetermined && ask {
                _ = try? await center.requestAuthorization(options: [.alert, .badge, .sound])
                settings = await center.notificationSettings()
            }
            guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional || settings.authorizationStatus == .ephemeral else {
                self.report("denied")
                return
            }
            let pending = await center.pendingNotificationRequests()
            let old = pending.filter { $0.identifier.hasPrefix("routine-") }.map(\.identifier)
            center.removePendingNotificationRequests(withIdentifiers: old)
            var failed = false
            for (id, date, text) in jobs {
                guard date.timeIntervalSinceNow > 0 else { continue }
                let content = UNMutableNotificationContent()
                content.title = "Mon espace"
                content.body = text
                content.sound = .default
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: max(1, date.timeIntervalSinceNow), repeats: false)
                do { try await center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger)) } catch { failed = true }
            }
            self.report(failed ? "unavailable" : "granted")
        }
    }
}
