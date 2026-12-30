# The world of Agent Office: plan

Status: all seven parts are built, in version 2.6. Left out: bail, the second police car, people walking to homes beyond the main street (they still come and go at the four houses by the office), a fire engine that drives (it appears at the fire), and the town is kept in `save.json`, not a file of its own. The limit is 12 new homes and 120 people; the city already had about 106 buildings.

## Rules for all of it

- No AI and no internet. Everything is game rules in the app. If something later needs AI, only the smallest Claude model, rarely, behind a switch.
- Light on the Mac. Only people near the window are drawn and moved every frame; the rest of the town is worked out once a minute. Nothing runs while the window is hidden.
- The town is saved in its own small file (`town.json`, beside `save.json`). Time also passes while the app is closed, and is caught up when it opens.
- Nothing in the town changes real files or real agents, with one exception that is a switch and off at first: "Jail really pauses the agent".

## 1. Police station and jail

- A new building on the main street that you can walk into: front desk with an officer, a holding room, three cells, a car park with two police cars.
- At the front desk (E) a list opens with every agent in the office. Pick one, pick a reason (broke the build, too slow, used too many tokens, ignored me, other), press Complain.
- A police car drives out with its lights on, stops at the office door, two officers walk in, handcuff the agent, walk it to the car and drive back. The agent is then in a cell.
- The list in the station shows who is in jail, why and for how long. Release (free), or bail paid in office coins. A sentence ends by itself (10 minutes at first).
- A jailed agent keeps doing its real work. With the switch on, jailing really pauses that Claude session and release resumes it.
- Prison visits: talk to a jailed agent through the bars; it says what it was doing.

## 2. Townspeople

- About 40 people at the start, each with a name, age, look, home and job (postman, shopkeeper, builder, police officer, dog walker, street musician, child).
- A day: leave home, walk to work or the park, go home at night. They use the pavements and crossings and wait for cars.
- Life: at most 10 real days. Child for 2 days, adult from day 2, old from day 8. Adults who meet often may marry (a small wedding in the park), a couple may have up to 3 children.
- When somebody dies there is a short funeral and a headstone with their name and dates.
- Click a person to see name, age, job, family.

## 3. Cemetery

- Beside the park, walkable. One headstone per person, newest in front; older ones fade into a memorial wall so it never grows without end.

## 4. Builders and a growing city

- New families need homes. Builders fence off an empty lot, scaffolding goes up, and the building is finished after about two hours.
- The city grows outwards lot by lot, to a fixed limit (about 60 buildings and 120 people), so memory stays low.

## 5. Protests

- People gather at the office door with signs when something real is wrong: plan above 90%, Mac too hot, an agent waiting for you for more than 15 minutes, or somebody jailed for long.
- It ends when the cause is gone, or when you walk out and talk to them. Police stand by.

## 6. Disasters you start

- A Disasters menu: storm, flood, earthquake, fire. Buildings get damaged, people run for cover, fire engine and builders repair over the next minutes. Nobody dies unless you switch "Disasters can kill" on.
- Game only: nothing on the Mac is touched.

## 7. People count

- A board outside the office and a line in the side list: people now, born today, died today, weddings, buildings.

## Order of work

1. Police station, jail, complaints, arrests. Installer.
2. Townspeople walking with daily routines, people count. Installer.
3. Marriage, children, ageing, cemetery and funerals.
4. Builders and the growing city.
5. Protests and disasters. Installer.

## App size

The app is 184 MB and the installer 128 MB. All but about 3 MB is the natural voices (voice model 109 MB, voice data 27 MB, engine 34 MB, dictionaries 12 MB).
- Keep the voices: stronger compression and dropping voice data the app never uses. Estimate, not measured end to end: installer about 100 to 110 MB.
- Without the natural voices (macOS voices instead): about 3 MB.
