# The Cartographer's Lantern

A maze game for the make.fun "best maze game" bounty. Five sunken vaults,
one lantern, and a map that only exists where you have walked.

- Move with WASD / arrow keys, or click a mapped tile to walk there.
- The map (top right) fills in as you explore; the EXIT is always marked,
  the route is not. Every run is timed and step-counted against par.
- Tools are limited per vault: compass pulses (C) light brass dots toward
  the goal, lantern flares (F) ink a wide circle of map, chalk (X or
  right-click) marks junctions on both views.
- Wrong turns cost: thorn snares in dead ends add +5s, shades add +10s and
  send you back to the last junction. Sun shards (+150) hide off-route;
  from Vault III the exit is chained until you find the brass key.
- Vaults grow larger, darker and less braided; after Vault V, endless
  vaults continue. Sound is synthesised WebAudio (M to mute).

Run locally: `node serve.ts`, then open http://localhost:8080
Hand in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
