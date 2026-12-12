import AppKit
import CoreImage

enum QRCode {
    static func image(for content: String, size: CGFloat = 150) -> NSImage? {
        guard let filter = CIFilter(name: "CIQRCodeGenerator") else { return nil }
        filter.setValue(Data(content.utf8), forKey: "inputMessage")
        filter.setValue("M", forKey: "inputCorrectionLevel")
        guard let output = filter.outputImage, output.extent.width > 0 else { return nil }
        let scale = (size * 3) / output.extent.width
        let scaled = output
            .transformed(by: CGAffineTransform(scaleX: scale, y: scale))
            .samplingNearest()
        let representation = NSCIImageRep(ciImage: scaled)
        let image = NSImage(size: NSSize(width: size, height: size))
        image.addRepresentation(representation)
        return image
    }
}
