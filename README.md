# Guard Toss

A mobile-first browser game about being in a marching band's color guard. Build your
guard member, pick your equipment, then work the field: dodge the band, toss high,
and nail the catch.

<video src="https://github.com/user-attachments/assets/953769b5-f8f4-4c04-9a39-f4cf8f4d5d56">

## About

The color guard is the most important part of marching band. Throw your flag/rifle/sabre
and avoid the band members trying to get in your way like they own the field.

## Play

Play it at <https://dlawregiets.github.io/guardtoss/>.

Or run it locally. No build step or dependencies. Serve the folder with any static server:

```sh
python3 -m http.server 8000
# then open http://localhost:8000 (or http://<your-computer-ip>:8000 on your phone)
```

Opening `index.html` directly from the filesystem also works.

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Drag anywhere on the left side | WASD / arrow keys |
| Toss | Hold the right side, release to throw (longer = higher = more spins) | Hold Space / J |
| Catch | Tap when the shrinking ring meets your hands (gold = perfect) | Space / J |
| Pause | ❚❚ button | Esc / P |

Catching while you're walking is worth 1.5x (stacks with perfect and combo bonuses).
A toss travels at the pace you're walking, so keep moving steadily to stay under it.
You must be standing in the landing circle to catch, and grabbing before the catch
window opens costs 25 points per attempt. Bumping into band members
stuns you, costs 50 points and breaks your combo. If your equipment comes down on a
band member they get knocked over (-100 points, and they'll wear a band-aid for the
rest of the show). Drop it and you'll have to walk over to pick it up.

The band is about 100 members in eight sections. Each section marches its own part of
the field, morphing between drill formations (block, company front, column, arc,
circle, wedge, diagonal, hollow box) from set to set. See `js/band.js`.

## Music

Every show plays a shuffled setlist of synthesized pep band tunes in different styles: a
march (*Fight Song*), funk, samba, rock, swing and a halftime ballad, plus a mellow
warmup on the menus. Each song gets a drumline break, the marching bells come in on
the repeat, and the band marches in step with whatever tempo is playing. Songs are
written as scale degrees in `js/music.js`, so it's easy to add more. Music can be
turned off from the pause menu.

## Equipment

| | Spins/sec | Catch window | Points per spin |
| --- | --- | --- | --- |
| Flag | 1.25 | 0.20s | 100 |
| Swing flags | 1.6 | 0.17s | 125 |
| Rifle | 2.0 | 0.14s | 150 |
| Sabre | 2.5 | 0.11s | 180 |

Tune these in `js/config.js`.

## Code layout

- `js/config.js`: customization options, equipment stats, storage helpers
- `js/draw.js`: canvas drawing for people, instruments, equipment and the field
- `js/band.js`: band sections, drill formations, members falling down and getting back up
- `js/game.js`: simulation (player, toss physics, hits, scoring, camera) and rendering
- `js/input.js`: floating touch joystick, action zone and keyboard
- `js/audio.js`: WebAudio context and sound effects (no audio files)
- `js/music.js`: procedural pep band music: songbook, synth voices and step sequencer
- `js/ui.js`: menus, character creator and screen flow

## License

Copyright 2026 Doug Steigerwald

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).
