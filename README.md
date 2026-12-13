# FoundryVTT Blades in the Dark character and crew sheets

<p align="center">
<img alt="GitHub release (latest by date)" src="https://img.shields.io/github/v/release/Achoobert/foundryvtt_blades68"> <img alt="GitHub last commit" src="https://img.shields.io/github/last-commit/Achoobert/foundryvtt_blades68"> <img alt="GitHub All Releases" src="https://img.shields.io/github/downloads/Achoobert/foundryvtt_blades68/total" /> <img alt="GitHub Release Date" src="https://img.shields.io/github/release-date/Achoobert/foundryvtt_blades68?label=latest%20release" />
</p>
<p align="center">
<img alt="GitHub" src="https://img.shields.io/github/license/Achoobert/foundryvtt_blades68"> <a href="https://github.com/Achoobert/foundryvtt_blades68/issues"><img alt="GitHub issues" src="https://img.shields.io/github/issues/Achoobert/foundryvtt_blades68"></a> <a href="https://github.com/Achoobert/foundryvtt_blades68/network"><img alt="GitHub forks" src="https://img.shields.io/github/forks/Achoobert/foundryvtt_blades68"></a> <a href="https://github.com/Achoobert/foundryvtt_blades68/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/Achoobert/foundryvtt_blades68"></a>
</p>

<https://foundryvtt.com/packages/blades68>

```console
https://github.com/achoobert/foundryvtt_blades68/releases/latest/download/system.json
```

🚧 🚧 🚧 🚧
WARNING this is a UNOFFICIAL work in progress.
My goal is to provide nice player-facing sheets and rolls NOT to perfectly model everything in the rulebook!
I seriously doubt this can be merged back into the base blades system at this point, and I'm going to be too busy running games to try anytime soon. Thus even though I'm keeping it close to the base Blades system this will be a seperate fork for the time being.

If this game system helped you, I may have some games open if you want to play some blades68!
<https://startplaying.games/gm/schubert>
🚧 🚧 🚧

If you like our work - use the system, use it all, and may the shadows cover your way.
If you have questions, please ask them on the #forged-in-the-dark channel of the [FoundryVTT Discord](https://discord.gg/foundryvtt)

## Usage

`"Item" - all classes, crew types, upgrades, items, abilities, upgrades, etc.`

- All bars can be adjusted by clicking on the box that you want to check. Clicking or right-clicking a checked box will uncheck it.
- To add items you can click a corresponding link or drag items from compendium/game to the sheet.
- To enable Deep Cuts options, use the settings menu.

- To see the description of Class, Vice, Background, etc you can just click added item and see all the info in the popup.
- To add Custom abilities just add a new "Foundry Item" of the corresponding type and fill all the necessary info. Then drag it to the sheet or add via button on a sheet.

I left in the old Blades classes: since 68 is MEANT to be able to cross-play with old playbooks.

### Random NPC (Shattered Isles Names Macro compendium)

Click **Random NPC** → new NPC. Random culture, random gender, random name. Trait, interest, goal, look, method → actor notes.

- Actor → **Random Basic NPC** folder. No folder? Made.
- Token linked. Token dropped middle of view.
- **Actor Namer**, no token selected → same thing, its own culture + gender.
- **Actor Namer**, tokens selected → rename them. Same as before.
- Script own: `game.blades.names` (`applyRandomName`, `createRandomNpc`, `createBasicNpc`).
- Rulebook imported? Random NPC → '68 names. Every new NPC → '68 look, style, profession, trait, interest.

### Import Blades '68 Rulebook (Blades '68 Macros compendium)

Own books → pick PDFs → content in world. Nothing from books ships with system. PDFs read in browser.

- Rulebook PDF (`blades68_v1.0.1_digital.pdf`) → People roll tables (names, family names, hull designations, looks, styles, professions, traits, interests) → **Blades '68 People** RollTable folder.
- BLUE Files PDF (`b68_BLUEfiles_v1.2_digital.pdf`) → 7 "Freedom on Their Terms" factions + logo art → **The BLUE Files Factions** Item folder. Art → `blades68/factions/`.
- Either PDF optional. Run again → same tables/items refreshed, no dupes.

## Compendium sources

Compendium data lives as lossless YAML under `yml_source/` (mirrors the Foundry sidebar folders). Generated `packs/*.db` files are build artifacts — not tracked in git.

```console
npm run packs:build
```

Local `npm run watch` / `npm run dev` rebuild packs from YAML before syncing into Foundry. Release workflows build packs before zipping.

## Screenshots

### Character Sheet

![alt screen][character_sheet]

### Crew Sheet

![alt screen][crew_sheet]
![alt screen][crew_abilities]
![alt screen][hull_special]

### NPCs and Factions

![alt screen][npc_sheet]
![alt screen][faction_relationships]

### Rolls

![alt screen][screenshot_roll_1]
![alt screen][screenshot_roll_2]
![alt screen][chat_cards_3]

### Clocks

![alt screen][industrial_clock]

### Pause Screen

![alt screen][pause_screen]

### Compendium

![alt screen][screenshot_compendium]

### PDF import

![alt screen][faction_image_import]

## Clocks

- To add clock go to Actors tab and create a new Actor of type "🕛 clock".
- To share it to other players just drag it to a scene.

## Supported Languages

- English
  (old translation of old content has not been removed, but is entirely untested)

## Troubleshooting

- If you can't find the drag-n-dropped item, refer to "All Items" tab on each sheet.

## Credits

- This work is based on Blades in the Dark (found at <http://www.bladesinthedark.com/>), product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license (<http://creativecommons.org/licenses/by/3.0/>).
- TODO attribute blades68
- TODO attribute trouble engine
- This game system for FoundryVTT was originally made and maintained by Megastruktur (<https://github.com/megastruktur/foundryvtt-blades-in-the-dark>_)
- Some assets were taken from here (thank you timdenee and joesinghaus): <https://github.com/joesinghaus/Blades-in-the-Dark>
- Some icons are from <https://game-icons.net/>, licensed under CC BY 3.0 (<https://creativecommons.org/licenses/by/3.0/>):
  - [Bowie knife](https://game-icons.net/1x1/skoll/bowie-knife.html) by Skoll (modified)
  - [Gold bar](https://game-icons.net/1x1/willdabeast/gold-bar.html) by Willdabeast
  - [Key](https://game-icons.net/1x1/sbed/key.html) by sbed
  - [Meat](https://game-icons.net/1x1/lorc/meat.html) by Lorc
  - [Money stack](https://game-icons.net/1x1/delapouite/money-stack.html) by Delapouite
  - [Pill](https://game-icons.net/1x1/lorc/pill.html) by Lorc

[character_sheet]: ./info_images/character_sheet.webp "character sheet"
[crew_sheet]: ./info_images/crew_sheet.webp "crew sheet"
[crew_abilities]: ./info_images/crew_abilities.webp "crew abilities"
[hull_special]: ./info_images/hull_special.webp "hull special abilities"
[npc_sheet]: ./info_images/npc_sheet.webp "NPC sheet"
[faction_relationships]: ./info_images/faction_relationships.webp "faction relationships"
[chat_cards_3]: ./info_images/chat_cards_3.webp "roll chat cards"
[pause_screen]: ./info_images/pause_screen.webp "pause screen"
[industrial_clock]: ./info_images/industrial_clocks.webp "industrial clocks from old dog games"
[screenshot_compendium]: ./info_images/screenshot_compendium.webp "screenshot_compendium"
[screenshot_roll_1]: ./info_images/screenshot_roll_1.webp "screenshot_roll_1"
[screenshot_roll_2]: ./info_images/screenshot_roll_2.webp "screenshot_roll_2"
[faction_image_import]: ./info_images/faction_image_import.webp "faction_image_import"

Get the runaways
<https://moth-lands.itch.io/runnaways>

text and icons imported from:
<https://github.com/Roll20/roll20-character-sheets/tree/master/Blades%2068>
under an MIT lisence

Industrial-Fantasy Clocks from Tim Denee
<https://www.olddog.games/Industrial-Fantasy-Clocks>

Credits and License
This work is based on Blades 68, product of Evil Hat, developed and authored by  Tim Denee
text and icons imported from: roll20-character-sheets where they are shared under an MIT lisence

Also contains work is based on Blades in the Dark, product of One Seven Design, developed and authored by John Harper, and licensed for our use under the Creative Commons Attribution 3.0 Unported license.
This game system is a modified fork of one originally made and maintained by Dez384: foundryvtt-blades-in-the-dark who forked it from Megastruktur: <https://github.com/megastruktur/foundryvtt-blades-in-the-dark>

Also uses character sheet styling from foundry-bitd-alternate-sheets

Dice popup styling from foundryvtt-fitdroller, with some design taken from the foundryvtt-scum-and-villainy system
Some assets were taken from here (thank you timdenee and joesinghaus): <https://github.com/joesinghaus/Blades-in-the-Dark>

Industrial-Fantasy Clocks from Tim Denee <https://www.olddog.games/Industrial-Fantasy-Clocks>
Get rules for the "Runaways" crew here: Runnaways
