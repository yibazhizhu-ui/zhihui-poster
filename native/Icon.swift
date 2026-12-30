import AppKit

func render(_ px: Int, output: URL) throws {
    let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!
    let gc = CGContext(data: nil, width: px, height: px, bitsPerComponent: 8, bytesPerRow: 0, space: colorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
    gc.scaleBy(x: CGFloat(px)/1024, y: CGFloat(px)/1024)
    func rgb(_ hex: Int, _ a: CGFloat = 1) -> CGColor {
        CGColor(colorSpace: colorSpace, components: [CGFloat(hex>>16)/255, CGFloat((hex>>8)&255)/255, CGFloat(hex&255)/255, a])!
    }
    func gradient(_ top: Int, _ bottom: Int, from: CGPoint, to: CGPoint) {
        let g = CGGradient(colorsSpace: colorSpace, colors: [rgb(top),rgb(bottom)] as CFArray, locations: [0,1])!
        gc.drawLinearGradient(g, start: from, end: to, options: [.drawsAfterEndLocation,.drawsBeforeStartLocation])
    }
    let body = CGPath(roundedRect: CGRect(x: 100, y: 100, width: 824, height: 824), cornerWidth: 185, cornerHeight: 185, transform: nil)
    gc.saveGState()
    gc.setShadow(offset: CGSize(width: 0, height: -13), blur: 22, color: rgb(0x14063f,0.33))
    gc.addPath(body)
    gc.setFillColor(rgb(0x7029d8))
    gc.fillPath()
    gc.restoreGState()
    gc.addPath(body)
    gc.clip()
    gradient(0xa883ff, 0x4823db, from: CGPoint(x:340,y:910), to: CGPoint(x:690,y:80))
    gc.addPath(body)
    gc.setLineWidth(10)
    gc.setStrokeColor(rgb(0xffffff,0.22))
    gc.strokePath()
    // A continuous sheet folded in the shape of a P.
    let p = CGMutablePath()
    p.move(to:CGPoint(x:306,y:227))
    p.addLine(to:CGPoint(x:306,y:718))
    p.addQuadCurve(to:CGPoint(x:374,y:786),control:CGPoint(x:306,y:786))
    p.addLine(to:CGPoint(x:567,y:786))
    p.addCurve(to:CGPoint(x:566,y:381),control1:CGPoint(x:851,y:786),control2:CGPoint(x:851,y:381))
    p.addLine(to:CGPoint(x:458,y:381))
    p.addLine(to:CGPoint(x:306,y:227))
    p.closeSubpath()
    p.move(to:CGPoint(x:458,y:641))
    p.addLine(to:CGPoint(x:458,y:524))
    p.addLine(to:CGPoint(x:560,y:524))
    p.addCurve(to:CGPoint(x:560,y:641),control1:CGPoint(x:647,y:524),control2:CGPoint(x:647,y:641))
    p.closeSubpath()
    gc.saveGState()
    gc.setShadow(offset:CGSize(width:0,height:-20),blur:32,color:rgb(0x250b78,0.45))
    gc.addPath(p)
    gc.setFillColor(rgb(0xffffff))
    gc.drawPath(using:.eoFill)
    gc.restoreGState()
    gc.addPath(p)
    gc.clip(using:.evenOdd)
    gradient(0xffffff,0xe9ebff,from:CGPoint(x:448,y:790),to:CGPoint(x:689,y:381))
    gc.move(to:CGPoint(x:306,y:227))
    gc.addLine(to:CGPoint(x:306,y:532))
    gc.addLine(to:CGPoint(x:458,y:381))
    gc.closePath()
    gc.clip()
    gradient(0xb1a5ff,0xe8e0ff,from:CGPoint(x:432,y:425),to:CGPoint(x:306,y:244))
    let rep = NSBitmapImageRep(cgImage:gc.makeImage()!)
    try rep.representation(using:.png,properties:[:])!.write(to:output)
}
let directory = URL(fileURLWithPath: CommandLine.arguments[1])
for size in [16,32,128,256,512] {
    for scale in 1...2 {
        let name = "icon_\(size)x\(size)" + (scale == 2 ? "@2x" : "") + ".png"
        try render(size * scale, output: directory.appendingPathComponent(name))
    }
}
