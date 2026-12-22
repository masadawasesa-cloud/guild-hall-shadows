// Guild Hall Shadows — entry contract.
// One hall, three locks (silver, iron, the bar), ~16 steps, dawn timer.
// The painting (game/hall.jpg) is the room; game/bundle.js is the living
// layer: labelled hotspots, puzzle panels, satchel inventory, hall log.
// Chain: ledger -> clock 11:47 -> silver key; banners -> safe dials
// lion/dragon/griffin -> iron key; goblet -> small key -> drawer -> crank;
// poker -> barrel -> oil; oil + crank x3 lifts the bar; push the door.
export const GAME = { title: 'Guild Hall Shadows', locks: 3, dawnSeconds: 480 } as const;
