import Foundation

struct Server: Codable { var port: Int; var cmd: String }

struct Project: Codable {
    var id: String      // folder path
    var name: String
    var path: String
    var servers: [Server] = []
    var today: Int?     // tokens since midnight
}

struct Agent: Codable {
    var id: String
    var parent: String?
    var project: String
    var name: String
    var kind: String    // lead | sub
    var tool: String    // Claude | Codex
    var type: String    // subagent type, or ""
    var status: String  // working | waiting | idle
    var act: String     // edit | run | read | web | delegate | think | tool | ask | rest
    var text: String
    var since: Double   // ms since 1970
    var app: String
    var today: Int?     // tokens since midnight, with helpers for a lead
    var context: Int?   // tokens the agent is holding in memory now
}

struct Snapshot: Codable {
    var projects: [Project]
    var agents: [Agent]
    var usage: Usage?
    var heat: Heat?
}
