import AppKit
import Foundation

// Renders RunOut's app icon family: a container three-quarters drained, with a
// drop falling into it. Colour comes from the app's own theme tokens; geometry is
// authored once in 1024-space and scaled, so every variant is the same drawing.
//
//   swift render_icons.swift <out-dir>

func hex(_ s: String) -> NSColor {
    let v = UInt64(s.replacingOccurrences(of: "#", with: ""), radix: 16) ?? 0
    return NSColor(srgbRed: CGFloat((v >> 16) & 0xFF) / 255,
                   green: CGFloat((v >> 8) & 0xFF) / 255,
                   blue: CGFloat(v & 0xFF) / 255,
                   alpha: 1)
}

let ink = hex("1B1F24")     // neutral800 — the app's own background
let paper = hex("FFFFFF")   // neutral100 — the container outline
let low = hex("D98A12")     // runwayLow500 — the "running low" signal

/// Draws the mark at `scale` of the canvas. Android's adaptive layer masks
/// everything outside a centred circle whose radius is 66/108 of the layer, so the
/// foreground variant passes a smaller scale to keep the container's corners out of
/// the clipped ring.
func drawMark(_ c: CGFloat, scale: CGFloat) {
    let cx = c / 2, cy = c / 2
    let u = c / 1024 * scale

    let w = 452 * u, h = 576 * u
    let radius = 108 * u
    let stroke = 58 * u
    let rect = CGRect(x: cx - w / 2, y: cy - h / 2, width: w, height: h)
    let inner = rect.insetBy(dx: stroke / 2, dy: stroke / 2)

    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(roundedRect: inner, xRadius: radius, yRadius: radius).addClip()
    low.setFill()
    CGRect(x: inner.minX, y: inner.minY,
           width: inner.width, height: inner.height * 0.34).fill()
    NSGraphicsContext.restoreGraphicsState()

    // Teardrop, point up: a disc with a triangle standing on it, filled the same
    // colour so they union into one shape. The triangle's base corners sit on the
    // disc's 45-degree points, which is what keeps the join clean at 48 px.
    let r = 78 * u
    let dropCy = cy + 56 * u
    let shoulder = 0.707 * r
    paper.setFill()
    NSBezierPath(ovalIn: CGRect(x: cx - r, y: dropCy - r, width: 2 * r, height: 2 * r)).fill()
    let tip = NSBezierPath()
    tip.move(to: NSPoint(x: cx, y: dropCy + 2.05 * r))
    tip.line(to: NSPoint(x: cx - shoulder, y: dropCy + shoulder))
    tip.line(to: NSPoint(x: cx + shoulder, y: dropCy + shoulder))
    tip.close()
    tip.fill()

    paper.setStroke()
    let path = NSBezierPath(roundedRect: rect, xRadius: radius, yRadius: radius)
    path.lineWidth = stroke
    path.lineJoinStyle = .round
    path.stroke()
}

func writePNG(size: Int, background: NSColor, scale: CGFloat, to path: String) {
    let image = NSImage(size: NSSize(width: size, height: size))
    image.lockFocus()
    background.setFill()
    NSRect(x: 0, y: 0, width: size, height: size).fill()
    drawMark(CGFloat(size), scale: scale)
    image.unlockFocus()

    guard let tiff = image.tiffRepresentation,
          let rep = NSBitmapImageRep(data: tiff),
          let data = rep.representation(using: .png, properties: [:]) else {
        FileHandle.standardError.write("render failed: \(path)\n".data(using: .utf8)!)
        exit(1)
    }
    try! data.write(to: URL(fileURLWithPath: path))
    print("wrote \(path)")
}

let out = CommandLine.arguments[1]
let transparent = NSColor.clear

writePNG(size: 1024, background: ink, scale: 1, to: "\(out)/app-icon-all.png")
writePNG(size: 1024, background: ink, scale: 1, to: "\(out)/app-icon-ios.png")
writePNG(size: 1024, background: ink, scale: 1, to: "\(out)/app-icon-android-legacy.png")
writePNG(size: 1024, background: transparent, scale: 0.90,
         to: "\(out)/app-icon-android-adaptive-foreground.png")
writePNG(size: 48, background: ink, scale: 1, to: "\(out)/app-icon-web-favicon.png")
// Android's adaptive background is flat colour; the mark lives in the foreground.
writePNG(size: 1024, background: ink, scale: 1,
         to: "\(out)/app-icon-android-adaptive-background.png")
