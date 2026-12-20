# SKYLANCER: Aether Run v2

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/bgdnkor/extra-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/bgdnkor/extra-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

An original offline HTML5 Canvas 2.5D flight combat & landing simulation built for the [make.fun Best Flight Game bounty](https://make.fun/bounty/best-flight-game-20261219-1200).

### Features
- **3 Distinct Biomes**: **Sunspire Canyon** (golden-hour terraced mesas, natural rock arches, waterfalls), **Tempest Archipelago** (storm night, rain, lightning, island lighthouses, anti-air flak, and the multi-turret **Aether Dreadnought** boss), and **Caldera Front** (volcanic magma channels, updraft thermals, carrier/cliff ILS approach with PAPI lights).
- **4 Playable Airframes + 9 Hangar Refits**: Choose between **VX-9 Skylancer**, **Kestrel-4**, **Albatross**, and **Wraith-X**, and equip upgrades across Airframe, Engines, Avionics, and Weapons.
- **Chase & Cockpit Views (`[C]`)**: Full diegetic holographic cockpit HUD with pitch ladder, flight path marker, ILS localizer & glideslope diamonds, `GEAR`, `FLAPS`, `WIND`, `AOA`, `G-FORCE`, and touchdown `FPM` rating.
- **100% Procedural & Offline**: Custom 3D-to-2D Canvas 2D projection and pure WebAudio oscillator SFX.

## Controls

| Input | Action |
| --- | --- |
| `W` / `ArrowUp`, `S` / `ArrowDown` | Pitch up (climb) / Pitch down (dive) |
| `A` / `ArrowLeft`, `D` / `ArrowRight` | Roll & bank turn (or select airframe in Hangar) |
| `Shift` | Afterburner boost |
| `Space` / Left Click | Fire rotary cannons |
| `F` / Right Click | Launch homing missile at locked target |
| `C` | Toggle Chase View / Cockpit View |
| `G` | Toggle Landing Gear (`UP` / `DOWN`) |
| `V` | Cycle Flaps (`UP` / `TAKEOFF` / `FULL`) |
| `B` | Cycle Biome / Region in Hangar |
| `P` / `Escape` | Pause / resume sortie |
| `M` | Mute / unmute WebAudio |
| `R` / `T` / `Enter` | Restart / Return to Hangar / Launch Sortie |

## Run it

```bash
node serve.ts
```

Then open the local URL printed in your terminal (default `http://127.0.0.1:8000`).
