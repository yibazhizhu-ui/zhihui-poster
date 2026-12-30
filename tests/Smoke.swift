import AppKit
import WebKit
import PDFKit

func stop(_ reason: String) -> Never {
    FileHandle.standardError.write(Data((reason + "\n").utf8))
    exit(1)
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let page = URL(fileURLWithPath: CommandLine.arguments[1]).standardizedFileURL
let script = try String(contentsOfFile: CommandLine.arguments[2], encoding: .utf8)
final class Runner: NSObject, WKNavigationDelegate {
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.callAsyncJavaScript(script, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .failure(let e):
                stop("编辑器测试未通过 " + String(describing: (e as NSError).userInfo))
            case .success(let value):
                guard let encoded = value as? String, let data = Data(base64Encoded: encoded),
                      let pdf = PDFDocument(data: data), pdf.pageCount == 1,
                      let size = pdf.page(at: 0)?.bounds(for: .mediaBox).size,
                      abs(size.width - 595.28) < 0.1, abs(size.height - 841.89) < 0.1
                else { stop("A4 PDF 页面校验未通过") }
                print("通过　文字编辑、撤销、形状补全、元素分离、A4 PDF 和应用签名")
                exit(0)
            }
        }
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        stop(error.localizedDescription)
    }
}
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1280, height: 800), configuration: config)
let runner = Runner()
view.navigationDelegate = runner
view.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 45) { stop("编辑器测试超时") }
app.run()
