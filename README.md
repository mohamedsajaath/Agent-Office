# Agent Office

A Mac app that shows your running projects and AI agents as people in an office, in the style of sajaath.com.

- Each project is a room. A server rack with a port number means a dev server is running there.
  Click the rack or the port to open it in your browser.
- An agent at a desk is working. The screen and label show what it is doing.
- An agent in the lounge is on a break. An agent at your desk needs you.
- T-shirts show the team, taken from the agent's type: leads (main sessions) lime, developers blue, QA yellow, creative pink,
  security red, research purple, other helpers teal, Codex white. To change them, edit `TEAMS` and `teamOf` in `Resources/sprites.js`.

## Walking around

Arrow keys or WASD walk, Shift runs, and a click walks to that spot. E sits, gets a drink, plays, or shows what a nearby agent is doing.
Doors lead to a meeting room (left), a game room (right) and the street (front). The street leads to a café, a gym and a park.
Each place loads when somebody first goes there. Agents on a break sometimes go to one, and come back when they have work.
"My desk" takes you back. Places are in `Resources/places.js`, walking in `Resources/walk.js`.

## Usage

Plan limits come from the copy Claude Code saves in `~/.claude.json`. They update when Claude Code updates them.
Tokens today counts new text sent and written since midnight. It leaves out text re-read from the cache, and Codex.

## Temperature

The Mac figure is the average of the chip's own sensors. The word beside it (Normal, Warm, Hot) is macOS's own verdict.
macOS has no official call for sensor readings, so a future update could stop them. The word would still work.
The office glows red with a "Mac is hot" sign at 90°C, or when macOS reports overheating. It clears below 85°C.
To change this, edit `hotOn` and `hotOff` at the top of `Resources/office.js`.

It reads `~/.claude`, `~/.claude.json`, `~/.codex` and the list of local servers every few seconds. It changes nothing and sends nothing anywhere.

Build with `./build.sh` (needs Apple's Command Line Tools). The app is written to `build/Agent Office.app`.
Make an installer with `./make-dmg.sh`.
Check walking routes with `node Tests/layout.test.js`.
Preview with sample data: `"build/Agent Office.app/Contents/MacOS/AgentOffice" --fixture Tests/busy.json`
