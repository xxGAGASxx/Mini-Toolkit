# 3D-Prop-Generator

Procedural stylized game props in the browser. No textures: every detail is mesh.
No dependencies, no build step, no network access.

## Run

Open `index.html` in a browser with WebGL 2 (current Chrome, Edge, Firefox or Safari).
It works straight from disk. To host it, copy the folder to any static server.

## Files

| File | What it does |
| --- | --- |
| `index.html`, `css/style.css` | Page and styling |
| `js/mesh.js` | Geometry kernel: beveled box, lathe, extrude, sweep, convex hull, hidden-face removal, deformers, face-weighted normals, vertex colors, collision hull |
| `js/props-common.js` | Prop registry and shared shapes (stripes, symbols, planks of a disc) |
| `js/props-*.js` | The prop generators. A prop's `cat` decides its library section; the sections are listed in `PS.cats` in `props-common.js` |
| `js/props-buildings.js` | The first buildings, and the doors, windows, ladders and lattices that `props-power.js` and `props-military.js` share (`PS.building`) |
| `js/nature-kit.js` | Pieces the Nature props are built from: weathered stone, bark, moss, leaves, blades (`PS.nature`) |
| `js/props-grounds.js` | Modular ground blocks, a surface on soil on rock, concrete or metal on bricks, or stone on soil, and the layered walls and paving they share; and the block of solid rock, packed with Voronoi cells |
| `js/props-locations.js` | Places to walk through: the tunnel, whose bricks, plaster, plates and ribs are laid out flat and then put on its curved wall. It shares these pieces with the sewer (`PS.place`) |
| `js/props-sewer.js` | The sewer: straight pieces, bends and junction chambers with a channel and walkways |
| `js/props-stairs.js` | The stairs and the catwalk platform, which share their steps and railings |
| `js/props-cage.js` | The metal cage: a welded frame with bars or wire, as a holding cell, storage cage, animal cage or roll cage, and a round hanging cage |
| `js/props-railway.js` | The railway: rails, sleepers and gravel laid along straight or curved lines, a switch and a crossing |
| `js/facade-kit.js` | Pieces of weathered buildings: walls with real openings in brick, plaster or corrugated sheet, sheet roofs, worn concrete, windows, boards, doors, dirt and rust (`PS.facade`) |
| `js/props-panelfence.js` | The concrete panel fence: precast panels in heavy blocks, laid from node to node, with barbed wire |
| `js/props-rockwall.js` | The rock wall: weathered layers, stacked stones or a dark cliff, unrolled flat and then bent round the outline of the wall |
| `js/props-woodcolumn.js` | The wooden column: squared logs with cracks, knots and notches, as a plain or banded post, a T, a corner or twin posts |
| `js/props-workshops.js` | The weathered buildings: garage row, loading shed, boarded-up building, workshop garage, corner workshop, factory hall, brick depot and block workshop |
| `js/vehicle-kit.js` | Pieces the Vehicles props are built from: body shell with wheel arches, windows and lettering that follow the body, wheels, lamps, truck frame (`PS.vehicle`) |
| `js/export-glb.js` | glTF 2.0 binary writer |
| `js/export-fbx.js` | FBX 7.4 binary writer |
| `js/zip.js` | Zip writer for multi-file exports |
| `js/viewer.js` | WebGL 2 preview |
| `js/app.js` | Interface and state |
| `fonts/rubik.woff2` | Rubik typeface, SIL Open Font License (`fonts/OFL.txt`) |

## Conventions

- Meters, Y up, front faces +Z. FBX is written in centimeters with unit scale 1.
- The same seed and settings always give the same mesh.
- Vertex colors are linear in GLB. In FBX they follow the "Color values for" setting,
  because programs read plain FBX color numbers differently.
- Moving parts (lids, doors, valve wheels) can be exported as child objects with
  their pivot on the hinge. A part can hang on another one, as the wheel of a bunker door does:
  pass `true` as the last argument of `b.moving()` inside the parent.
- The collision hull is one convex mesh named `UCX_<name>_00`.

## Add a prop

Call `PS.prop()` in any `js/props-*.js` file. The interface, thumbnail and exporters pick it up.

```js
PS.prop({
  id: 'stool', name: 'Stool', cat: 'Furniture',
  params: [PS.R('h', 'Height', 0.3, 0.9, 0.05, 0.5, 'm'), PS.R('legs', 'Legs', 3, 6, 1, 4)],
  colors: { wood: ['Wood', '#c98a4b', 0.85], woodDark: ['Grain', '#5b3418', 0.95] }, // label, color, roughness, metalness, glow
  make(b, p) {
    b.cyl(0.2, 0.05, b.seg(16), { at: [0, p.h, 0], mat: 'wood' });
    for (let i = 0; i < p.legs; i++) b.group([0, 0, 0], [0, i * 360 / p.legs, 0], () =>
      b.box(0.05, p.h, 0.05, { at: [0, p.h / 2, 0.14], rot: [-6, 0, 0], mat: 'wood' }));
  }
});
```

For a wall or fence, add `...PS.PLAN` to `params` and build it through `PS.run()` (see
`js/props-walls.js`) to get the straight, corner and arc layouts.

The Grounds props are pieces of a set. Pick a Piece (whole block, end, middle, edge, corner or center): its finished
sides show the layers, its joined sides are cut flat. Pieces fit when their width, layer, relief, detail and brick settings
agree; the seed and the length may differ. The base pivot is the middle of the piece, not of the grass that hangs over it,
so they snap to a grid. Back sides are front pieces turned by 180°.

Rock ground pieces fit when their width, height, slab size, rock size, crack width, relief, rim, underside, dust and detail agree. The rocks
along a joined side are the same in every variation, so a rock that lies across the border goes on in the next piece. Very large
pieces get larger slabs and rocks to keep the face count down; join pieces of similar size there.

Tunnels with the same section, ground and wall thickness fit each other end to end along Z, whatever their seed and length.
Set Rib places to "Away from the ends" for ribs that keep their spacing from one piece to the next.

Sewer pieces join in the same way when their shape, width, height, walls, ground, walkways, channel and water agree. Bends turn
along their length; the openings of a chamber have the section of the other pieces. The base pivot is the middle of the path, or
of the chamber. "Cut open" takes off one side, or the ceiling of a chamber; switch it off for pieces to walk through.

Catwalk platforms join end to end when their width, deck height and railing agree. Switch off "Railing across the ends" to open
the ends without a way up; nothing sticks out of an open end. The base pivot is the middle of the main walkway, so pieces snap
to a grid.

The concrete panel fence is laid from node to node, so its corners, arcs and rings are made of flat panels; an arc of 360° with four
panels is a square yard. Pieces join end to end when their panel, block and wire settings agree: set Ends to "One open, to join" for
each piece but the last. The base pivot is the middle of the line of the panels; the arms with the wire lean out over it.

Rock walls are rough all round, or cut flat at the ends that join (Ends). Pieces join when their type, height, thickness, stone size,
relief, wider base, uneven top, cracks, dust and detail agree; the seed and the layout may differ. The stones along a joint are the
same in every variation, so a stone that lies across it goes on in the next piece. Large stone walls get larger stones to keep the
face count down, so join stone pieces of similar length there. The base pivot is the middle of the center line.

The types of the wooden column are starting points: bands, collar, clamps, braces and a second beam can be switched on or off for each.
The base pivot of the corner type is the middle of its post; that of the others is the middle of the prop.

The types of the metal cage are starting points too: walls, front, roof, floor and base of the four square types can be mixed freely. An opening
that nearly reaches a post or the top rail goes all the way, and very close bars or wires on a large cage are moved apart to keep the face
count down. Doors can be exported as separate objects with their pivot on the hinge. The base pivot is the middle of the cage, also when a door stands open.

Railway pieces join end to end when their gauge, rails, sleepers and bed agree. The far end of a switch fits a straight piece with
two tracks and the same track spacing. The base pivot is the middle of the main track. A switch or crossing that is too short for
its tracks is built longer than the Length setting.

The gates of the garage row, corner workshop, factory hall and block workshop swing open on their hinges and have a room behind them; they can be
exported as separate objects. All other doors and windows are shut. The rolling doors of the brick depot can be raised and show a plain room each. These buildings have no floor plan inside, so they are
for walking past, not into; only the loading shed shows its hall when the rolling door is up.

A select can bring its own defaults, as the species of a tree does. List them in `looks`; settings the
user has not touched follow the choice:

```js
looks: { type: { birch: { colors: { bark: '#c4beb3' }, params: { h: 8 } } } }
```

When the types use different colors, `shows: (slot, p) => ...` hides the ones the picked type does not have.

Raise `rev` when a prop is redesigned, so that settings saved for the old version are dropped.

Any part can take `shade`, a brightness per vertex (a list, or a function of the position) for hollows and
worn edges, and `nrm`, a normal per vertex, which foliage uses to be lit as one volume.

`b.detail` is 0, 1 or 2; `b.wonk` (crookedness) and `b.wear` (chips and dents) run from 0 to 1 and
are set in the prop's `style`; `b.chips` is false when chips are switched off. Draw
cracks with `b.crack()` so the Cracks switch can hide them. `b.fork()` gives a random stream.
