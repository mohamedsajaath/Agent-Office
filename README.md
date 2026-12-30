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
Click the laptop on your desk, or press C, for a browser inside the office. It opens on YouTube and takes any address; the window button shows one window
of this Mac live instead, chosen in macOS's own panel. It exists only while it is open. Drag its bar to move it, or make it small and keep walking.
Doors lead to a meeting room (left), a game room (right) and the street (front). The street leads to a café, a gym and a park.
It is all one map (`Resources/town.js`). Only the roof is separate. Agents on a break sometimes go to one, and come back when they have work.
"My desk" takes you back. Places are in `Resources/places.js`, walking in `Resources/walk.js`.

## Meetings

**Meeting** in the bar, M, or the big chair in the meeting room calls everyone, only the team leads, or one role. Each one says what it is
really doing. Real work carries on meanwhile. Sounds are off until you press **Sound**; every agent then has its own voice.

## Voices

Agents speak with Kokoro, a free voice model that runs on this Mac with no internet and no cost. `Contents/Helpers/AgentVoice` makes the speech with sherpa-onnx, takes about
200 to 470 MB while it runs, and ends after a quiet minute. When the Mac is hot (90°C) or out of memory, the voices of macOS take over. `./get-voices.sh` fetches the voice files
(165 MB, not in git); `build.sh` runs it when they are missing. Licences: `Voice/NOTICE.txt`.

## Projects

**Projects** (or the bookshelf in the lounge) shows every project folder on this Mac. Run one, start Claude in it, or open it.
Desktop, Documents and Downloads are not searched, so macOS does not have to ask. Shopify projects have no Run button, because their tool connects to a shop.

## Talking to sessions

Click a main Claude agent, then **Read and write prompts**. **Chats** in the bar lists the sessions you wrote to from here, and **Projects** can start a new one.
A chat is the session itself, so you can carry it on here, in the terminal or in the Claude app. Two programs must never write to one session at once: if it is
open elsewhere, the app asks first, waits until Claude is idle, closes it there and carries on here. **Use a copy** leaves the original alone.
Claude reads and answers; it changes files only with "May change files" on. It ends after 4 quiet minutes and opens again with your next prompt.

## HR

Agents can send you complaints, requests and ideas. HR sits behind the meeting room, passes each one on, and keeps them under **HR** in the bar.
They come from two places. With "Let every Claude session write to HR" on, new sessions get a small prompt (`~/.claude/rules/agent-office-hr.md`, removed when
you switch it off) and may end a reply with a line such as "HR request: …". **Ask everyone now** sends the end of each Claude conversation to the smallest
Claude model, which writes what that agent would tell you. The notes are kept in `hr.json` beside the save file.

## Police

The police station is at the east end of the main street; **Police** in the bar takes you to its front desk. Pick an agent, a complaint and a time, and a
police car drives to the office, two officers arrest the agent and bring it to a cell. It gets out when the time is up, or when you let it out at the desk or on its card.
Stand in front of a cell and press E to talk to a prisoner. Only the little person is locked up: the real work goes on, unless
"Jail really pauses the agent" is on. Six can be in jail at once. The code is in `Resources/police.js`; the plan for the rest of the town is in `WORLD.md`.

## Town

About 40 townspeople live in the town, 60 at most. Each one lives at most ten real days: a child for two, old from day eight. Adults marry (a small wedding in the park),
a couple has up to three children, and when somebody dies the family walks to the cemetery below the park, where a headstone is put up. Twelve stones stand there; older names
go onto the wall. Time also passes while the app is closed. **Town** in the bar, the line under the counts and a click on a person open the town's book: how many people,
born and died today, weddings, everybody with age, job and family, and the news. A board by the office door shows the people count.
It is all rules in `Resources/folk.js`: no AI and no internet. Only the dozen people out for a walk are moved and drawn. `node Tests/folk.test.js` lives through 60 days.

## Builders, protests and disasters

- **Builders** (`Resources/sites.js`): when the town is nearly full, builders fence off an empty lot and put up a home in about two real hours. Each home makes room for five more people, up to 12 homes and 120 people.
- **Protests** (`Resources/protest.js`): townspeople gather at the office door with signs when a plan limit is above 90%, the Mac is too hot, an agent has waited for you for more than 15 minutes, or somebody has been in jail for more than 20 minutes. It ends when the cause is gone, when you talk to them, or after 12 minutes.
- **Disasters** (`Resources/storm.js`): **Disasters** in the bar starts a storm, flood, earthquake or fire. Each lasts a minute, damages 3 to 8 buildings, and repair crews mend them in 5 to 15 minutes. Nobody dies unless "Disasters can kill" is switched on. It is a game only: nothing on the Mac is touched.

Tests: `node Tests/sites.test.js`, `node Tests/protest.test.js`, `node Tests/storm.test.js`.

## Pausing

**Pause** stops one agent or all of them where they are, the way Control-Z does in a terminal. It can also do that at a leave time or when the plan
reaches a chosen percentage, and carry on at a set time or when the limit resets. Claude only. The app must be open: quitting it wakes everyone it paused.

## Alerts and the menu bar

The menu bar item shows how many agents are running and the chip temperature. Its menu lists who needs you, turns each kind of
notification on or off, and can open the app at login. Notifications cover an agent that needs you, one that finished, and one that has gone quiet.
Closing the window leaves the app running in the menu bar. If a file from Claude or Codex can't be read, the list says so.

## Office life

- Agents who finish walk to one of the houses on the street, or take the taxi that stops outside.
- Outside is a city: side streets, junctions, curved roads and about 30 cars that give way to people and to each other. You can walk the main street, the park, the café and the gym; the rest of the city is there to look at.
- Buildings have roofs. A roof lifts when you walk in, or when you pick an agent who is inside.
- To save memory, only the ground near the window is kept, and it is let go when the window is closed.

- E talks to an agent, pets the cat or dog, gives away a coffee, plays table tennis and the Bug Squash machine.
- Finished work rings the bell, puts a trophy on the project's shelf and earns coins. Coins buy things in **My office**, including a rooftop.
- 12 rubber ducks are hidden around the places. They unlock hats.
- The light follows this Mac's clock. Rain is only a switch: real weather would need the internet, which the app doesn't use.

Coins, names, badges and choices are kept in `~/Library/Application Support/Agent Office/save.json`.

| File | What it holds |
| --- | --- |
| `Resources/office.js`, `world.js` | the core: data in, drawing, the building |
| `life.js`, `sprites.js` | arrivals, moods, pets, celebrations, heat, and how people look |
| `play.js`, `walk.js` | talking, games, ducks, coffee, your character |
| `sky.js`, `places.js` | daylight, special days, and the places |
| `save.js`, `book.js`, `office.html` | coins, badges, shop, settings |
| `chat.js`, `Sources/Chat.swift` | talking to sessions |
| `Voice/`, `Sources/Speaker.swift` | the voices |
| `panels.js`, `meet.js`, `sound.js`, `town.js` | dashboard, menus, library; meetings; sounds and voices; the land between places |
| `hr.js`, `Sources/HR.swift` | HR |
| `Sources/Schedule.swift`, `Pauser.swift` | when to pause, and pausing |
| `Sources/Chat.swift`, `Library.swift`, `ClaudeTool.swift`, `Machine.swift` | sessions, projects, limits, Mac figures |

## Usage

Plan limits come from the copy Claude Code saves in `~/.claude.json`. While agents work, the app asks Claude Code
for new ones every 5 minutes with its own `/usage` command, which uses none of the plan. Codex limits come from its session logs. ChatGPT keeps none on this Mac.
Tokens today counts new text sent and written since midnight. It leaves out text re-read from the cache, and Codex.

## Temperature

The Mac figure is the average of the chip's own sensors. The word beside it (Normal, Warm, Hot) is macOS's own verdict.
macOS has no official call for sensor readings, so a future update could stop them. The word would still work.
The office glows red with a "Mac is hot" sign at 90°C, or when macOS reports overheating. It clears below 85°C.
To change this, edit `hotOn` and `hotOff` at the top of `Resources/office.js`.

It reads `~/.claude`, `~/.claude.json`, `~/.codex` and the list of local servers every few seconds. It changes none of them itself and sends nothing anywhere.
Claude Code, started by the app for `/usage`, for HR and for your prompts, does go online and writes its own files. So does the browser on your desk, while it is open.

Build with `./build.sh` (needs Apple's Command Line Tools). The app is written to `build/Agent Office.app`.
Make an installer with `./make-dmg.sh`.
Run the checks with `for t in Tests/*.test.js; do node $t; done`. The Swift ones are in `Tests/alerts`, `Tests/pause` and `Tests/hr`, with the command on their first line.
Preview with sample data: `"build/Agent Office.app/Contents/MacOS/AgentOffice" --fixture Tests/busy.json`
