import AppKit
import WebKit
import UniformTypeIdentifiers

@main @MainActor
final class Paper: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
    static func main() {
        let app = NSApplication.shared
        let delegate = Paper()
        app.setActivationPolicy(.regular)
        app.delegate = delegate
        withExtendedLifetime(delegate) { app.run() }
    }

    private var window: NSWindow!
    private var web: WKWebView!
    private let worker = DispatchQueue(label: "studio.zhihui.image", qos: .userInitiated)
    private let page = Bundle.main.url(forResource: "studio", withExtension: "html")!
    private let projectType = UTType(exportedAs: "studio.zhihui.paper-project", conformingTo: .json)

    func applicationDidFinishLaunching(_ notification: Notification) {
        installMenus()
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "native")
        config.userContentController.addUserScript(WKUserScript(source: """
            document.addEventListener('click', e => {
                if (e.target instanceof HTMLInputElement && e.target.type === 'file')
                    window.__paperAccept = e.target.accept;
            }, true);
            """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.preferences.isElementFullscreenEnabled = true
        let available = NSScreen.main?.visibleFrame.size ?? NSSize(width: 1440, height: 900)
        let rect = NSRect(x: 0, y: 0, width: min(1580, available.width - 38), height: min(1040, available.height - 64))
        window = NSWindow(contentRect: rect, styleMask: [.titled, .closable, .resizable, .miniaturizable], backing: .buffered, defer: false)
        window.title = "纸绘"
        window.delegate = self
        window.contentMinSize = NSSize(width: min(1000, rect.width), height: min(640, rect.height))
        window.isReleasedWhenClosed = false
        window.tabbingMode = .disallowed
        window.center()
        window.setFrameAutosaveName("PaperStudioMainWindow")
        web = WKWebView(frame: rect, configuration: config)
        web.autoresizingMask = [.width, .height]
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsBackForwardNavigationGestures = false
        window.contentView = web
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
        window.makeKeyAndOrderFront(nil)
        window.makeFirstResponder(web)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    private var ready = false
    private var pendingFile: URL?
    private func allowDiscard() -> Bool {
        guard let window, window.isDocumentEdited else { return true }
        let alert = NSAlert()
        alert.messageText = "工程有尚未保存的修改"
        alert.informativeText = "要保留图层和可编辑文字，请返回编辑器，点击「保存工程」。"
        alert.addButton(withTitle: "返回编辑器")
        alert.addButton(withTitle: "放弃修改")
        alert.buttons[0].keyEquivalent = "\r"
        alert.buttons[1].hasDestructiveAction = true
        return alert.runModal() == .alertSecondButtonReturn
    }
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        guard allowDiscard() else { return false }
        sender.isDocumentEdited = false
        return true
    }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        return allowDiscard() ? .terminateNow : .terminateCancel
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        ready = true
        if let url = pendingFile {
            pendingFile = nil
            openProject(url)
        }
    }
    func application(_ application: NSApplication, open urls: [URL]) {
        guard let url = urls.first(where: { $0.pathExtension.lowercased() == "paper" }) else {return}
        if ready {openProject(url)} else {pendingFile = url}
    }
    private func openProject(_ url: URL) {
        guard allowDiscard() else {return}
        window.makeKeyAndOrderFront(nil)
        do {
            let text = try String(contentsOf: url,encoding: .utf8)
            web.callAsyncJavaScript("await window.paperReady; await window.openPaper(source); return true", arguments: ["source": text], in: nil, in: .page) { result in
                if case .failure(let error) = result {NSAlert(error:error).runModal()}
            }
        } catch { NSAlert(error:error).runModal() }
    }

    private func installMenus() {
        let bar = NSMenu()
        NSApp.mainMenu = bar
        func section(_ title: String) -> NSMenu {
            let item = bar.addItem(withTitle: title, action: nil, keyEquivalent: "")
            let menu = NSMenu(title: title)
            item.submenu = menu
            return menu
        }
        func action(_ menu: NSMenu, _ title: String, _ key: String, _ command: String, shift: Bool = false) {
            let item = menu.addItem(withTitle: title, action: #selector(dispatchCommand(_:)), keyEquivalent: key)
            item.keyEquivalentModifierMask = shift ? [.command, .shift] : [.command]
            item.representedObject = command
            item.target = self
        }
        let appMenu = section("纸绘")
        appMenu.addItem(withTitle: "关于纸绘", action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "隐藏纸绘", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        appMenu.addItem(withTitle: "隐藏其他应用", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h").keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "显示全部", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "退出纸绘", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = section("文件")
        action(file, "新建", "n", "new")
        action(file, "打开…", "o", "open")
        action(file, "保存工程…", "s", "save")
        action(file, "导出…", "e", "export")
        file.addItem(.separator())
        file.addItem(withTitle: "关闭", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let edit = section("编辑")
        action(edit, "撤销", "z", "undo")
        action(edit, "重做", "z", "redo", shift: true)
        edit.addItem(.separator())
        for (title, key, command) in [("剪切", "x", "cut:"), ("拷贝", "c", "copy:"), ("粘贴", "v", "paste:"), ("全选", "a", "selectAll:")] {
            edit.addItem(withTitle: title, action: Selector(command), keyEquivalent: key)
        }
        let windows = section("窗口")
        windows.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        windows.addItem(withTitle: "缩放", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        windows.addItem(withTitle: "切换全屏", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.command, .control]
        NSApp.windowsMenu = windows
    }

    @objc private func dispatchCommand(_ sender: NSMenuItem) {
        guard let name = sender.representedObject as? String else { return }
        web.evaluateJavaScript("""
            (() => {
                const command = '\(name)';
                const active = document.activeElement;
                if ((command === 'undo' || command === 'redo') && (active?.matches('input,textarea') || active?.isContentEditable)) {
                    document.execCommand(command);
                } else {
                    window.command?.(command);
                }
            })()
            """)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = navigationAction.request.url
        let allowed = url?.isFileURL == true && url?.standardizedFileURL.path == page.standardizedFileURL.path
        decisionHandler(allowed ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard frame.isMainFrame else { completionHandler(nil); return }
        webView.evaluateJavaScript("window.__paperAccept || ''") { value, _ in
            let panel = NSOpenPanel()
            panel.canChooseDirectories = false
            panel.canChooseFiles = true
            panel.allowsMultipleSelection = parameters.allowsMultipleSelection
            let accept = (value as? String ?? "").lowercased()
            let types: [UTType] = accept.split(separator: ",").compactMap { item in
                let ext = item.trimmingCharacters(in: .whitespacesAndNewlines)
                if ext == ".paper" { return self.projectType }
                if ext == "image/*" { return .image }
                if ext.hasPrefix(".") { return UTType(filenameExtension: String(ext.dropFirst())) }
                return UTType(mimeType: ext)
            }
            if !types.isEmpty { panel.allowedContentTypes = types }
            panel.beginSheetModal(for: self.window) { response in
                completionHandler(response == .OK ? panel.urls : nil)
            }
        }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "好")
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = message
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消").keyEquivalent = "\u{1b}"
        alert.beginSheetModal(for: window) { response in completionHandler(response == .alertFirstButtonReturn) }
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let alert = NSAlert()
        alert.messageText = prompt
        let input = NSTextField(frame: NSRect(x: 0, y: 0, width: 320, height: 26))
        input.stringValue = defaultText ?? ""
        alert.accessoryView = input
        alert.window.initialFirstResponder = input
        alert.addButton(withTitle: "确定")
        alert.addButton(withTitle: "取消").keyEquivalent = "\u{1b}"
        alert.beginSheetModal(for: window) { response in completionHandler(response == .alertFirstButtonReturn ? input.stringValue : nil) }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler reply: @escaping (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.webView?.url?.standardizedFileURL.path == page.standardizedFileURL.path,
              let body = message.body as? [String: Any], let action = body["action"] as? String, let data = body["data"] as? String else {
            reply(["ok": false, "error": "无法读取请求。"], nil)
            return
        }
        switch action {
        case "analyze":
            let mode = body["mode"] as? String ?? "auto"
            worker.async {
                let result = autoreleasepool { VisionService.run(data, mode: mode) }
                DispatchQueue.main.async { reply(result.dictionary, nil) }
            }
        case "fill":
            #if WITH_FILL
            guard let mask = body["mask"] as? String else { reply(["error": "请先选中需要填补的区域。"], nil); return }
            worker.async {
                do {
                    let result = try autoreleasepool { try fillImage(data, mask) }
                    DispatchQueue.main.async { reply(["data": result], nil) }
                } catch {
                    let reason = error.localizedDescription
                    DispatchQueue.main.async { reply(["error": reason], nil) }
                }
            }
            #else
            reply(["error": "修复模型不可用。"], nil)
            #endif
        case "changed":
            window.isDocumentEdited = data == "yes"
            reply(["ok": true], nil)
        case "save":
            let name = (body["name"] as? String ?? "海报.png") as NSString
            let ext = name.pathExtension.lowercased()
            let types: [String: UTType] = ["pdf": .pdf, "png": .png, "paper": projectType, "jpg": .jpeg, "jpeg": .jpeg]
            guard let type = types[ext] else { reply(["ok": false, "error": "不支持的导出格式。"], nil); return }
            let panel = NSSavePanel()
            panel.allowedContentTypes = [type]
            panel.canCreateDirectories = true
            panel.isExtensionHidden = false
            panel.nameFieldStringValue = name.lastPathComponent
            panel.beginSheetModal(for: window) { response in
                guard response == .OK, let destination = panel.url else { reply(["ok": false], nil); return }
                self.worker.async {
                    do {
                        guard let bytes = VisionService.decode(data), !bytes.isEmpty else {
                            DispatchQueue.main.async { reply(["ok": false, "error": "导出数据无效。"], nil) }
                            return
                        }
                        try bytes.write(to: destination, options: .atomic)
                        DispatchQueue.main.async { reply(["ok": true], nil) }
                    } catch {
                        let reason = error.localizedDescription
                        DispatchQueue.main.async { reply(["ok": false, "error": reason], nil) }
                    }
                }
            }
        default:
            reply(["ok": false, "error": "无法识别请求。"], nil)
        }
    }
}
