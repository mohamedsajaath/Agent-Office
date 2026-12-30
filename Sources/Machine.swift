import Foundation
import Darwin
import IOKit.ps

/// How busy this Mac is. Only public system calls, and all of them only read.
struct Machine: Codable {
    var cpu: Double?       // percent of the whole chip
    var memUsed: Double?   // GB
    var memTotal: Double
    var memLevel: Int      // 0 fine, 1 getting full, 2 full (macOS's own memory pressure)
    var diskFree: Double?  // GB
    var diskTotal: Double?
    var battery: Int?      // percent
    var charging: Bool?
    var top: String?       // the app using the most processor right now
    var topCpu: Double?    // percent of one core
}

final class MachineReader {
    private var ticks: (busy: Double, all: Double)?
    private var disk: (at: Date, free: Double?, total: Double?) = (.distantPast, nil, nil)
    private var top: (at: Date, name: String?, cpu: Double?) = (.distantPast, nil, nil)

    func read() -> Machine {
        var m = Machine(memTotal: Double(ProcessInfo.processInfo.physicalMemory) / 1_073_741_824, memLevel: 0)
        var load = host_cpu_load_info(), n = mach_msg_type_number_t(MemoryLayout<host_cpu_load_info>.size / 4)
        let host = mach_host_self(); defer { mach_port_deallocate(mach_task_self_, host) }
        if withUnsafeMutablePointer(to: &load, { $0.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { host_statistics(host, HOST_CPU_LOAD_INFO, $0, &n) } }) == KERN_SUCCESS {
            let t = load.cpu_ticks, busy = Double(t.0) + Double(t.1) + Double(t.3), all = busy + Double(t.2)
            if let old = ticks, all > old.all { m.cpu = max(0, min(100, (busy - old.busy) / (all - old.all) * 100)) }
            ticks = (busy, all)
        }
        var vm = vm_statistics64(), k = mach_msg_type_number_t(MemoryLayout<vm_statistics64>.size / 4)
        if withUnsafeMutablePointer(to: &vm, { $0.withMemoryRebound(to: integer_t.self, capacity: Int(k)) { host_statistics64(host, HOST_VM_INFO64, $0, &k) } }) == KERN_SUCCESS {
            // The same sum as "Memory Used" in Activity Monitor: apps, wired and compressed
            let pages = Double(vm.internal_page_count) - Double(vm.purgeable_count) + Double(vm.wire_count) + Double(vm.compressor_page_count)
            m.memUsed = pages * Double(vm_kernel_page_size) / 1_073_741_824
        }
        var level: Int32 = 0, size = MemoryLayout<Int32>.size
        if sysctlbyname("kern.memorystatus_vm_pressure_level", &level, &size, nil, 0) == 0 { m.memLevel = level >= 4 ? 2 : level >= 2 ? 1 : 0 }
        if -disk.at.timeIntervalSinceNow > 60 {
            let v = try? URL(fileURLWithPath: "/System/Volumes/Data").resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey, .volumeTotalCapacityKey])
            disk = (Date(), v?.volumeAvailableCapacityForImportantUsage.map { Double($0) / 1e9 }, v?.volumeTotalCapacity.map { Double($0) / 1e9 })
        }
        (m.diskFree, m.diskTotal) = (disk.free, disk.total)
        if let info = IOPSCopyPowerSourcesInfo()?.takeRetainedValue(), let list = IOPSCopyPowerSourcesList(info)?.takeRetainedValue() as? [CFTypeRef] {
            for s in list {
                guard let d = IOPSGetPowerSourceDescription(info, s)?.takeUnretainedValue() as? [String: Any], d[kIOPSTypeKey] as? String == kIOPSInternalBatteryType else { continue }
                m.battery = d[kIOPSCurrentCapacityKey] as? Int; m.charging = d[kIOPSPowerSourceStateKey] as? String == kIOPSACPowerValue
            }
        }
        if -top.at.timeIntervalSinceNow > 10 {
            top = (Date(), nil, nil)
            if let line = Shell.read("/bin/ps", ["-Aceo", "pcpu=,comm=", "-r"])?.split(separator: "\n").first {
                let p = line.trimmingCharacters(in: .whitespaces).split(separator: " ", maxSplits: 1)
                if p.count == 2, let c = Double(p[0].replacingOccurrences(of: ",", with: ".")) { top.name = String(p[1]).trimmingCharacters(in: .whitespaces); top.cpu = c }
            }
        }
        (m.top, m.topCpu) = (top.name, top.cpu)
        return m
    }
}

enum Shell {
    static func read(_ tool: String, _ args: [String]) -> String? {
        let p = Process(), out = Pipe(); p.executableURL = URL(fileURLWithPath: tool); p.arguments = args; p.standardOutput = out; p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { return nil }
        let d = out.fileHandleForReading.readDataToEndOfFile(); p.waitUntilExit(); return String(decoding: d, as: UTF8.self)
    }
}
