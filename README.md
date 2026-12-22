# Great Thief Adventure

A cartoony open-city crime game that runs in the browser, set in the sunny coastal city of
**Palmera Bay**. Steal cars, take jobs that come in as phone texts, rob banks, dodge the
police, shop for cars and clothes, and walk into the Pixel Palace arcade to play its cabinets and the Power Punch machine, walk into either bank and crack the vault at the back, all on a
day and night cycle. East of the city, Palmera Bay Airport has a glass terminal under a wave roof with jet bridges and two Palmera Air airliners, a control tower, a hangar, a fire station, a fuel farm, a car park, a lit runway and a C-17 cargo plane parked on its landing gear (the wheels tuck up once you climb away).
Walk off the beach or the sea wall to swim, but don't go out too far: sharks hunt in the deep water.
Keep yourself fed, watered and rested: an empty nourishment (food and drink) or energy bar eats away your health. Sleep only in a place you own: a room at the Sea Breeze Motel ($2,500), the Beach Condo or the Hilltop Villa. Get run over, blown up or bitten and you may break a leg, bleed or be concussed until a doctor at Mercy General treats you, and hospital bills are steep. The Velvet Lounge pours beer, wine, margaritas and whiskey: every drink blurs your view a bit more, a few make your steps and steering wander (drive like that past a patrol and you're pulled over for a DUI), and too many and you pass out and wake up outside the bar the next morning.
Swimming, driving, arcade games and finished jobs earn XP, and every new level pays a $5,000 bonus (and the first time you play each day you get $100 and a thank-you); reach level 3 and Marisol texts you a new mission, Deep Dive. Level 4 unlocks $2,000 jobs (fragile wine carried by hand, long hauls, a Ghost RS order, a bag of hot cash) and level 6 the $4,000 ones: a 4-star getaway, a race car with a tracker and a four-drop diamond run. Half the jobs are done on foot (marked 🚶 on the text): get in any vehicle and you have 5 seconds to get out before the job's off.
Each wanted star sends one police car after you (two stars, two cars; five stars, five cars and the helicopter). Crimes have witnesses: someone who sees it calls it in, and the police search the area around the last place you were seen, so slip out of the search zone (or take a witness down before they reach a phone). Whatever you pull off ends up on **BayBuzz**, the city's social feed, and a viral post brings more heat. BayBuzz is a proper app: For you and Following tabs, profiles you can follow, likes, an activity list and pictures (people film you, the city posts its sunsets and tacos, and you can add a photo of your own screen). The rest of the city posts there too, and so can you (the + button): type a post or tap a suggestion that fits the moment, collect likes, replies and followers (1K likes is worth XP), but post while you're wanted and the cops will know where you are. After three jobs, Dex's planning board at his garage sets up a heist on Palmera National Bank: case it, buy a drill, hire a crew and stash a getaway car, then crack the main vault. Your partner Vee keeps separate cash, clothes and a spot in the city: press T to switch between the two of you. Weather rolls in too: cloudy days, rain that makes the roads slick, and thunderstorms that clear the beach. The streets are busier: café tables, food carts, joggers, sunbathers, and street events like muggings and police chases you can step into for a reward. Fights got deeper: a weapon wheel, lock-on aim, cover against walls and fists. Dex's Garage resprays your car, fits rims and tints the windows, and crashes show (broken glass, dead lights, a bumper hanging off). Two Gas & Go stations sell snacks, and clerks there or at a Quick Stop might hand over the cash, hit the alarm, or pull a shotgun.
Play the story too: seven chapters about Victor Crane, the crooked businessman buying up Palmera Bay, and Sergeant Hollis, the cop on his payroll. Each chapter starts at a gold marker, and later ones unlock as you level up. Reach 15,000 XP and something blows up far out at sea: a secret mission.

Plain JavaScript and [three.js](https://threejs.org) (r128, loaded from cdnjs). There is no
build step.

## Running it

The game loads its textures over HTTP, so serve the folder instead of opening `index.html`
from disk:

```bash
npm start        # then open http://localhost:8080
# or: PORT=3000 npm start
# or any static server, e.g. python3 -m http.server 8080
```

You need a browser with WebGL. A keyboard and mouse work best; touch screens get on-screen
buttons.

## Controls

| Key | Action |
| --- | --- |
| W A S D | Move and drive |
| Mouse | Click the game, then look around |
| E | Tap: get in cars · Hold: shop, rob |
| Y / N | Accept or decline job texts |
| Shift | Sprint, or nitro in a car |
| Space | Handbrake drift |
| Q | Draw or holster your gun |
| 1-9, 0 / X | Pick a gun / cycle to the next one |
| Hold click | Fire on foot (Space works too). Hold right click (L2 on a controller) to aim: the crosshair appears, and turns red when you're locked onto a target. With no gun out it throws a punch |
| Right mouse | Hold to lock on to the nearest target |
| Hold Tab | Weapon wheel (time slows while it's open) · tap Tab for the next gun |
| V | Punch |
| C | Take cover against a wall (C again to leave it) |
| T | Switch to your partner Vee and back |
| B | BayBuzz, the city's social feed |
| K | Call a Sunny Cab: get in with E, pick where to go (fares shown), Space skips the ride, E gets out early |
| H | Horn |
| R | Change radio station |
| M | City map (click it to set a GPS waypoint) |
| P / Esc | Pause |

A PS5 controller (or any controller the browser maps the standard way) works too: left stick to move and steer, right stick to look, R2 for the gas in a car, to fire with a gun out and to sprint on foot, L2 brake, Cross jump (handbrake in a car), Square sprint or nitro, Triangle get in or out (hold to shop or rob), R1 handbrake (punch on foot), R3 cover, Circle draw or holster, L1 next gun (hold for the weapon wheel), L2 to lock on with a gun out, D-pad left to switch to Vee, L3 horn, D-pad up / down to take or turn down jobs, D-pad right for the radio, Create or the touchpad for the map, Options to pause. In menus the D-pad moves the highlight and Cross picks, and every prompt shows the controller button to press. It rumbles when you crash.

Progress saves automatically in the browser.

## Layout

| Path | What it holds |
| --- | --- |
| `index.html` | Page, HUD, title screen and styles |
| `js/core.js` | Shared helpers, input, audio and radio |
| `js/world.js` | City layout, districts, buildings, roads, palms and lamps, and the airport's layout east of the city |
| `js/airport.js` | How the airport looks: terminal, jet bridges, airliners, tower, hangar, fire station, fuel farm, radar, lights |
| `js/body.js` | Nourishment and sleep, drinking, injuries and hospital bills |
| `js/campaign.js` | The story: chapters, conversations and mission steps |
| `js/bank.js` | Inside the banks: the marble hall, teller counter and the vault door |
| `js/game.js` | Main loop, player, police, jobs, phone, XP and levels, map and saving |
| `js/pad.js` | Game controller support (PS5 DualSense and other standard controllers) |
| `js/vehicles.js`, `js/actors.js` | Cars and driving, traffic, pedestrians and police |
| `js/shops.js`, `js/arcade.js`, `js/palace.js`, `js/boutique.js`, `js/bar.js`, `js/barmodel.js`, `js/showroom.js` | Shops with checkout, the arcade games (and pool), the walk-in Pixel Palace with Power Punch, the walk-in Velvet Lounge bar (drinks, pool, XP for hanging out), the walk-in Threads clothing store with its fitting-room mirror, and the Sunset Motors showroom |
| `js/crime.js`, `js/weapons.js`, `js/gps.js`, `js/time.js` | Robberies, the guns and crosshair, GPS routes, day and night |
| `js/sea.js` | The open sea and its sharks |
| `js/cab.js` | Sunny Cab: call a taxi, pick a destination, ride there on the streets with the meter running |
| `js/feed.js`, `js/heist.js`, `js/partner.js` | BayBuzz (the social feed), the bank heist and its planning board, and Vee, the partner you can switch to |
| `js/weather.js`, `js/life.js` | Weather (rain, storms, wet roads), and the busy streets: café tables, food carts, joggers, beachgoers and street events |
| `js/combat.js`, `js/custom.js`, `js/holdup.js` | Weapon wheel, lock-on, cover and fists; car paint, rims, tints and visible damage; the Gas & Go stations and clerks who fight back |
| `js/beach.js` | The beach: sand, foam, umbrellas, towels, loungers, lifeguard towers, volleyball court, boardwalks |
| `js/isle.js`, `js/island.js`, `js/boats.js` | The secret mission's island far out at sea, Dex's boat and the boat leaving the island (the models load once the mission unlocks) |
| `js/citykit.js`, `js/bus.js`, `js/rusty.js`, `js/policecar.js`, `js/wharf.js`, `js/bren.js`, `js/palm.js`, `js/plane.js`, `js/hero.js`, `js/heroanims.js`, `js/sharks.js` | 3D model and animation data |
| `img/`, `models/` | Model textures, and the gun pack loaded as it is |

## Credits

3D models from Sketchfab, each under its own license:

- **PS1 Police Car** by zufari4 (CC BY 4.0)
- **Old Rusty Car** by Renafox (CC BY-NC 4.0)
- **CCity Building Set 1** by Neberkenezer (CC BY 4.0)
- **the wharf – Lake Sea** by adventurer (CC BY 4.0)
- **Low-Poly Bren Gun** by TastyTony (CC BY 4.0)
- **Guns Low poly** by Satendra Saraswat (CC BY 4.0), the guns at Bay Arms (`models/guns_low_poly.glb`)
- **C17 Plane Game-Ready** by HaVe (CC BY 4.0)
- **Stick figure base** (Mixamo-rigged, supplied for this game), the player and the people of the city, fitted to the game's skeleton
- **Great White Shark** by LostBoyz2078 (CC BY-NC 4.0)
- **PS1/Low Poly Great White Shark** by Jellypack (CC BY-NC 4.0)
- **Motorcycle low poly** by Thehakan (CC BY 4.0), the Dust Devil 250 at Sunset Motors
- **Low Poly Motorcycle 001** by tedpermana (CC BY 4.0), the Night Rider at Sunset Motors
- **Race Car Low Poly** by Francisco (sketchfab.com/Noc, CC BY 4.0), the Apex GP race car at Sunset Motors
- **Bar** by Vladyslav Holhanov (sketchfab.com/vladicom08, CC BY 4.0), the back bar, counter and stools in the Velvet Lounge
- **Low Poly Island** by EdwinRC (sketchfab.com/Edwin3D, CC BY 4.0), the island in the secret mission
- **Ship Low-poly** by GerberArt (sketchfab.com/GerberArt, CC BY 4.0), Dex's fishing boat
- **Fast Assault Boat (Low Poly)** by michael-dg (sketchfab.com/michael-dg, CC BY 4.0), the dark boat leaving the island

The bus and palm tree models were supplied for the project.
