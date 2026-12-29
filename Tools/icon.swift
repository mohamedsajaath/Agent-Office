import Cocoa
// App icon: Drip, the mascot from sajaath.com, on the site's dark grid.
let n = 1024.0
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: 1024, pixelsHigh: 1024, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
let gc = NSGraphicsContext(bitmapImageRep: rep)!; NSGraphicsContext.current = gc
func c(_ h: UInt32, _ a: Double = 1) -> NSColor { NSColor(red: Double(h >> 16 & 255) / 255, green: Double(h >> 8 & 255) / 255, blue: Double(h & 255) / 255, alpha: a) }
NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 185, yRadius: 185).addClip()
c(0x0d0d0c).setFill(); NSRect(x: 0, y: 0, width: n, height: n).fill()
c(0xf3f0e8, 0.08).setFill()
for i in stride(from: 100.0, to: 924.0, by: 103) { NSRect(x: i, y: 0, width: 3, height: n).fill(using: .sourceOver); NSRect(x: 0, y: i, width: n, height: 3).fill(using: .sourceOver) }
NSGradient(colors: [c(0xc1ff72, 0.34), c(0xc1ff72, 0)])!.draw(fromCenter: NSPoint(x: 512, y: 450), radius: 0, toCenter: NSPoint(x: 512, y: 450), radius: 430, options: [])
let drop = NSBezierPath()
drop.move(to: NSPoint(x: 512, y: 850))
drop.curve(to: NSPoint(x: 752, y: 420), controlPoint1: NSPoint(x: 560, y: 720), controlPoint2: NSPoint(x: 752, y: 600))
drop.curve(to: NSPoint(x: 512, y: 196), controlPoint1: NSPoint(x: 752, y: 280), controlPoint2: NSPoint(x: 650, y: 196))
drop.curve(to: NSPoint(x: 272, y: 420), controlPoint1: NSPoint(x: 374, y: 196), controlPoint2: NSPoint(x: 272, y: 280))
drop.curve(to: NSPoint(x: 512, y: 850), controlPoint1: NSPoint(x: 272, y: 600), controlPoint2: NSPoint(x: 464, y: 720))
gc.saveGraphicsState(); drop.addClip()
NSGradient(colors: [c(0xf3ffdf), c(0xd5ff9c), c(0xc1ff72), c(0x86cf3d), c(0x5c9a22)], atLocations: [0, 0.26, 0.56, 0.84, 1], colorSpace: .deviceRGB)!
    .draw(fromCenter: NSPoint(x: 440, y: 620), radius: 0, toCenter: NSPoint(x: 480, y: 500), radius: 440, options: [.drawsAfterEndingLocation])
gc.restoreGraphicsState()
c(0x121310).setFill(); NSBezierPath(roundedRect: NSRect(x: 342, y: 320, width: 340, height: 220), xRadius: 110, yRadius: 110).fill()
c(0xd5ff9c).setFill(); for x in [428.0, 556.0] { NSBezierPath(roundedRect: NSRect(x: x, y: 392, width: 40, height: 76), xRadius: 20, yRadius: 20).fill() }
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
