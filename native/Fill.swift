import Foundation
import CoreML
import CoreImage
import ImageIO
import UniformTypeIdentifiers

private enum PaperRepair {
    static func error(_ s: String) -> NSError { NSError(domain:"PaperRepair",code:1,userInfo:[NSLocalizedDescriptionKey:s]) }
    static let model: Result<MLModel, Error> = Result {
        guard let file=Bundle.main.url(forResource:"LaMa",withExtension:"mlmodelc") else { throw error("缺少本地补图模型") }
        let config=MLModelConfiguration()
        config.computeUnits = .cpuAndGPU
        return try MLModel(contentsOf:file,configuration:config)
    }
    static let context=CIContext(options:[.cacheIntermediates:false])
    static func feature(_ url:String,mask:Bool) throws -> MLFeatureValue {
        guard let body=url.split(separator:",",maxSplits:1).last,
              let raw=Data(base64Encoded:String(body)),
              let source=CGImageSourceCreateWithData(raw as CFData,nil),
              let im=CGImageSourceCreateImageAtIndex(source,0,nil),im.width==800,im.height==800 else { throw error("需要 800 像素的方形图像") }
        return try MLFeatureValue(cgImage:im,pixelsWide:800,pixelsHigh:800,pixelFormatType:mask ? kCVPixelFormatType_OneComponent8:kCVPixelFormatType_32BGRA,options:[:])
    }
}
func fillImage(_ data:String,_ mask:String) throws -> String {
    let model=try PaperRepair.model.get()
    let input=try MLDictionaryFeatureProvider(dictionary:["image":PaperRepair.feature(data,mask:false),"mask":PaperRepair.feature(mask,mask:true)])
    let prediction=try model.prediction(from:input)
    guard let buffer=prediction.featureValue(for:"output")?.imageBufferValue else {throw PaperRepair.error("未返回补图")}
    let image=CIImage(cvPixelBuffer:buffer)
    guard let png=PaperRepair.context.pngRepresentation(of:image,format:.RGBA8,colorSpace:CGColorSpace(name:CGColorSpace.sRGB)!) else {throw PaperRepair.error("补图无法编码")}
    return "data:image/png;base64,"+png.base64EncodedString()
}
