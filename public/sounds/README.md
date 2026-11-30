# Drop-In Sound Effects (`/public/sounds/`)

Drop `.mp3`, `.ogg`, or `.wav` files into the folders below and either list their paths in `public/sounds/manifest.json` (`"customFiles": ["/sounds/combat/cannon_fire.mp3"]`) or set `"probeAll": true` to automatically override the built-in Web Audio procedural sound effects. No code edits are needed!

| Folder | Filename (`.mp3` / `.ogg` / `.wav`) | Used For |
| --- | --- | --- |
| `ocean/` | `ocean_waves.*` | Seamless looping ocean waves & sea breeze |
| `ocean/` | `water_splash.*` | Cannonball water splash |
| `ship/` | `ship_wake.*` | Speed-reactive bow wake loop while sailing |
| `ship/` | `ship_creak.*` | Periodic wooden hull & rigging creaks |
| `ship/` | `sail_billow.*` | Raising / lowering sails |
| `ship/` | `anchor_splash.*` | Dropping anchor, docking, boarding, tavern doors |
| `combat/` | `cannon_fire.*` | Broadside cannon blast |
| `combat/` | `wood_splinter.*` | Cannonball hull impact & ship sinking |
| `combat/` | `cutlass_slash.*` | Sword swing |
| `combat/` | `cutlass_hit.*` | Sword / pistol hit on enemy |
| `combat/` | `pistol_shot.*` | Flintlock pistol shot |
| `voices/` | `death_1.*`, `death_2.*`, `death_3.*` | Enemy / crew death cries (randomized) |
| `voices/` | `hurt_grunt.*` | Player hurt grunt |
| `ui/` | `loot_chime.*` | Looting chests, barrels, or port purchases |
