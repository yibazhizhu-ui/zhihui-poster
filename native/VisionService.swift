import Foundation
import Vision
import ImageIO
import UniformTypeIdentifiers

struct TextBox: Sendable {
    var text: String
    var x, y, w, h, confidence: Double
    var dictionary: [String: Any] { ["text": text, "x": x, "y": y, "w": w, "h": h, "confidence": confidence] }
}
struct LayerAnalysis: Sendable {
    var masks: [String] = []
    var texts: [TextBox] = []
    var error: String?
    var dictionary: [String: Any] {
        var result: [String: Any] = ["masks": masks, "texts": texts.map(\.dictionary)]
        if let error { result["error"] = error }
        return result
    }
}
enum VisionService {
    static func decode(_ url: String) -> Data? {
        guard url.hasPrefix("data:"), let comma = url.firstIndex(of: ",") else { return nil }
        let content = url[url.index(after: comma)...]
        if url[..<comma].lowercased().contains(";base64") { return Data(base64Encoded: String(content)) }
        return content.removingPercentEncoding?.data(using: .utf8)
    }

    static func run(_ url: String, mode: String) -> LayerAnalysis {
        guard let data = decode(url),
              let source = CGImageSourceCreateWithData(data as CFData, nil),
              let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
            return LayerAnalysis(error: "图片解码失败，请尝试 PNG 或 JPG 文件。")
        }
        guard ["text","subject","auto"].contains(mode) else { return LayerAnalysis(error: "请选择有效的识别方式。") }
        guard image.width * image.height <= 48_000_000 else { return LayerAnalysis(error: "请先将图片缩小到 4800 万像素以内。") }
        var output = LayerAnalysis()
        var errors: [String] = []
        let handler = VNImageRequestHandler(cgImage: image, orientation: .up)
        if mode != "subject" {
            let ocr = VNRecognizeTextRequest()
            ocr.recognitionLevel = .accurate
            ocr.recognitionLanguages = ["zh-Hans", "en-US", "zh-Hant"]
            ocr.usesLanguageCorrection = true
            do {
                try handler.perform([ocr])
                for item in (ocr.results ?? []).prefix(80) {
                    guard let candidate = item.topCandidates(1).first, !candidate.string.isEmpty else { continue }
                    let rect = item.boundingBox.intersection(CGRect(x: 0, y: 0, width: 1, height: 1))
                    guard !rect.isNull, !rect.isEmpty else { continue }
                    output.texts.append(TextBox(text: candidate.string, x: rect.minX, y: 1 - rect.maxY, w: rect.width, h: rect.height, confidence: Double(candidate.confidence)))
                }
            } catch { errors.append("文字识别失败，请换一张清晰的图片。") }
        }
        if mode != "text" {
            let request = VNGenerateForegroundInstanceMaskRequest()
            do {
                try handler.perform([request])
                if let observation = request.results?.first {
                    for id in observation.allInstances.prefix(6) {
                        let png: String? = try autoreleasepool {
                            let buffer = try observation.generateScaledMaskForImage(forInstances: IndexSet(integer: id), from: handler)
                            return encodeMask(buffer)
                        }
                        if let png { output.masks.append(png) }
                    }
                }
            } catch { errors.append("未能分割主体，请尝试背景较简单的图片。") }
        }
        if !errors.isEmpty && output.masks.isEmpty && output.texts.isEmpty {
            output.error = errors.joined(separator: " ")
        }
        return output
    }

    // Preserve soft edges as linear coverage; color conversion would brighten partial alpha.
    private static func encodeMask(_ buffer: CVPixelBuffer) -> String? {
        let width = CVPixelBufferGetWidth(buffer), height = CVPixelBufferGetHeight(buffer)
        let stride = CVPixelBufferGetBytesPerRow(buffer)
        guard CVPixelBufferLockBaseAddress(buffer, .readOnly) == kCVReturnSuccess else { return nil }
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        guard let address = CVPixelBufferGetBaseAddress(buffer) else { return nil }
        let format = CVPixelBufferGetPixelFormatType(buffer)
        var bytes = Data(count: width * height)
        bytes.withUnsafeMutableBytes { raw in
            let pixels = raw.bindMemory(to: UInt8.self)
            for y in 0..<height {
                let row = address.advanced(by: y * stride)
                if format == kCVPixelFormatType_OneComponent32Float {
                    let mask = row.assumingMemoryBound(to: Float.self)
                    for x in 0..<width { pixels[y * width + x] = UInt8((255 * max(0, min(1, mask[x]))).rounded()) }
                } else if format == kCVPixelFormatType_OneComponent8 {
                    memcpy(raw.baseAddress!.advanced(by: width * y), row, width)
                }
            }
        }
        guard [kCVPixelFormatType_OneComponent32Float, kCVPixelFormatType_OneComponent8].contains(format),
              let provider = CGDataProvider(data: bytes as CFData),
              let img = CGImage(width: width, height: height, bitsPerComponent: 8, bitsPerPixel: 8, bytesPerRow: width, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: [], provider: provider, decode: nil, shouldInterpolate: false, intent: .defaultIntent) else { return nil }
        let png = NSMutableData()
        guard let dest = CGImageDestinationCreateWithData(png, UTType.png.identifier as CFString, 1, nil) else { return nil }
        CGImageDestinationAddImage(dest, img, nil)
        guard CGImageDestinationFinalize(dest) else { return nil }
        return "data:image/png;base64," + png.base64EncodedString()
    }
}
