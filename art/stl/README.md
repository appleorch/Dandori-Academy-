# Printable models

Everything modelled for the game, as STL files ready for a slicer: one watertight solid per
file, in millimetres, standing on the build plate (lowest point at z = 0) and centred.

| Folder         | Models                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `creatures/`   | skitter, mossback, spitter, ramhorn, mound, gravelmaw, bellwether, snuffer, moth, grub, shellback, slug, newt, hedgehog, mimic, waspnest, sparkwasp, lanternroot, rootknot                                                                                                                                                                                                                                                                                                                                                                     |
| `bosses/`      | galewing, mirelord, hollowwarden                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `sproutlings/` | warden (the player, hat and all), emberling-hero (the first full Emberling, with its basket), emberling, dewling, stoneling, sparkling, thornling                                                                                                                                                                                                                                                                                                                                                                                              |
| `scenery/`     | tree-round, tree-pine, tree-fruit, bush-berry, mushrooms, lamp, log, rock, ruin-wall                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `home/`        | great-clock (the case with its face and pendulum), ship (thin sail: print at 100 mm or more)                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `field/`       | kiln, beacon, telescope, spark-coil, glowcap, emberpod, sapdrop, span-log                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `relics/`      | relic-watch, relic-acorn, relic-teacup, relic-gear, relic-bell, relic-key, relic-musicbox, relic-orrery, relic-lantern, relic-crystal, relic-compass, relic-thimble (the Relics of Harmony), and the shapes made for the rest of the cabinet: relic-ball, -coin, -heart, -lens, -spectacles, -tag, -pin, -scroll, -sextant, -pendulum, -dial, -globe, -pebble, -shears, -trowel, -whistle, -quill, -inkwell, -teapot, -tin, -boat, -spring, -candle, -fork, -hand, -ring, -crown, -spool, -book, -star, -horn, -hammer, -weight, -wheel, -vane |
| `props/`       | flowerpot, watering-can, trowel, glove, croquet-hoop, button, teacup, acorn-cap, conker, spool, pocket-watch, thimble, coin, candle, book-stack, plant-label, lily-pad, gear                                                                                                                                                                                                                                                                                                                                                                   |

![Creatures](preview-creatures.jpg)
![More creatures](preview-creatures-2.jpg)
![Bosses and the Warden](preview-bosses.jpg)
![Sproutlings](preview-sproutlings.jpg)
![Props](preview-props.jpg)
![Scenery](preview-scenery.jpg)
![Relics](preview-relics.jpg)
![Field](preview-field.jpg)
![The home base](preview-home.jpg)

## Printing

- **Sizes.** Sproutlings are 45 mm tall, creatures 50 to 75 mm long and the home base's trees about 70 mm
  tall. Scale them in the
  slicer as you like. At these sizes the thinnest parts (feelers, crown points, fronds, the
  hoop, the watering can's spout) are about 1 mm: scale up to 150% or so if your printer
  struggles with them.
- **Supports.** The Sproutlings' arms, the creatures' heads and jaws, the teacup's handle and
  the watering can's spout overhang: print with tree supports. The flat props (coin, button,
  pocket watch, lily pad, plant label, gear, trowel) lie on their broadest face and need none.
- **Resin printers** do the small details best. On an FDM printer use a 0.2 mm nozzle or fine
  layers (0.08 to 0.12 mm) for the Sproutlings' faces.
- **Colour.** STL has no colour: paint them after (the game's colours are in the in-game
  pictures under `docs-design/art/`), or use your slicer's painting tool on a multi-colour
  printer.

## Making them again

The files are made by `art/scripts/stl.py` from the same scripts as the game's models, so a
change to a model reaches its STL by running it again:

```sh
python art/scripts/stl.py              # every model
python art/scripts/stl.py skitter      # just the ones whose names contain "skitter"
```

It puts each creature and Sproutling together in its standing pose (the game draws them as
separate moving parts), with eyes as bumps, then fuses everything into one solid by a voxel
remesh (thin parts are inflated a hair first so they survive), drops any loose crumbs, trims
each file to 20,000 triangles (about 1 MB), lays flat things on their broadest face and stands
the result on the plate. New models are added to `MODELS` in that script.
