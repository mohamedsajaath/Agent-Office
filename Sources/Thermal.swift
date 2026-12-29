import Foundation

// Apple has no public call for temperatures. These IOKit functions are what most Mac
// temperature apps use. They only read, and they need no admin rights.
@_silgen_name("IOHIDEventSystemClientCreate") private func hidCreate(_ a: CFAllocator?) -> Unmanaged<CFTypeRef>?
@_silgen_name("IOHIDEventSystemClientSetMatching") private func hidMatch(_ c: CFTypeRef, _ m: CFDictionary) -> Int32
@_silgen_name("IOHIDEventSystemClientCopyServices") private func hidServices(_ c: CFTypeRef) -> Unmanaged<CFArray>?
@_silgen_name("IOHIDServiceClientCopyProperty") private func hidProperty(_ s: CFTypeRef, _ k: CFString) -> Unmanaged<CFTypeRef>?
@_silgen_name("IOHIDServiceClientCopyEvent") private func hidEvent(_ s: CFTypeRef, _ type: Int64, _ o: Int32, _ t: Int64) -> Unmanaged<CFTypeRef>?
@_silgen_name("IOHIDEventGetFloatValue") private func hidFloat(_ e: CFTypeRef, _ field: Int32) -> Double

final class Thermometer {
    private let client: CFTypeRef? = {
        guard let c = hidCreate(kCFAllocatorDefault)?.takeRetainedValue() else { return nil }
        _ = hidMatch(c, ["PrimaryUsagePage": 0xff00, "PrimaryUsage": 5] as CFDictionary) // temperature sensors
        return c
    }()

    func sensors() -> [(name: String, celsius: Double)] {
        guard let client, let list = hidServices(client)?.takeRetainedValue() as? [CFTypeRef] else { return [] }
        return list.compactMap { s in
            guard let n = hidProperty(s, "Product" as CFString)?.takeRetainedValue() as? String,
                  let e = hidEvent(s, 15, 0, 0)?.takeRetainedValue() else { return nil }
            let v = hidFloat(e, 15 << 16)
            return v > 5 && v < 130 ? (n, v) : nil
        }
    }
}

struct Heat: Codable {
    var chip: Double?      // average of the chip's own sensors, in Celsius
    var battery: Double?
    var level: Int         // macOS's own verdict: 0 normal, 1 warm, 2 hot, 3 very hot
}

extension Thermometer {
    func read() -> Heat {
        let all = sensors()
        func average(_ match: (String) -> Bool) -> Double? {
            let v = all.filter { match($0.name) }.map(\.celsius)
            return v.isEmpty ? nil : v.reduce(0, +) / Double(v.count)
        }
        // Names differ between chips: "PMU tdie1" on most, "pACC MTR Temp" and similar on some.
        let chip = average { $0.contains("tdie") } ?? average { $0.contains("ACC MTR") || $0.contains("SOC MTR") }
        return Heat(chip: chip, battery: average { $0.contains("battery") }, level: ProcessInfo.processInfo.thermalState.rawValue)
    }
}
