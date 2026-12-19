# Game UI Editor

A procedural UI editor for games. You build buttons, panels, bars, slots and whole HUDs from shapes and
stackable effects, then export them as sprites, a UI kit, an atlas or SVG.

Plain HTML, CSS and JavaScript. No build step, no dependencies.

## Run it

Open `index.html` in a browser, or serve the folder with any static server. It works offline: the fonts are
bundled in `fonts/`.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page structure: toolbar, presets, artboard, layers, inspector, export dialog |
| `style.css` | Editor chrome, light and dark |
| `render.js` | Node model, shape geometry, canvas renderer, SVG writer. No editor state |
| `presets.js` | 21 themes, 29 element builders, 3 screens, the starter scene |
| `app.js` | Editor: selection, transform, snapping, layouts, anchors, panels, export |
| `fonts/` | The 10 label and interface fonts as `woff2`, every subset Google Fonts serves, declared in `fonts.css`. SIL Open Font License, in `OFL.txt` |

## Editor

| Tool | How it works |
| --- | --- |
| Transform | Drag to move, 8 handles to resize, round handle to rotate, or type X / Y / W / H / rotation |
| Snap | To edges and centers of other layers and the artboard, with guides. Optional grid of any size. Hold Alt to ignore |
| Align | 6 align and 2 distribute buttons. One layer aligns to its parent, several align to each other |
| Layouts | Any layer can lay out its children as a row, column or grid, with gap, padding, alignment and fit-to-content. Drag a child to re-order it |
| Anchors | Each layer pins to a corner, edge or center of its parent, or stretches or scales with it. Applied when the parent or the artboard is resized |
| Layers | Tree with drag-and-drop re-parenting, rename, hide and lock |
| History | Undo and redo, autosave to the browser, project files as `.json` |

Any layer can hold children. Grouping wraps the selection in an empty parent.

## Styling features

- **Shapes**: rectangle (round, chamfer or notch corners, per corner), ellipse, polygon, star, ring / arc / pie,
  19 preset shapes (arrow, chevron, banner, shield, bubble, bolt, heart, gem, sword, potion and more), text
- **Gradient**: linear, radial and conic, any number of stops with alpha, on fills and on outlines
- **Outline**: inside, center or outside, solid, gradient or image, optionally dashed (dash length and gap)
- **Glow** and **inner glow**, **shadow** and **inner shadow**
- **Blur**: blurs a layer together with its children
- **Pattern**: stripes, dots, checker, grid, diamonds, plus, zigzag, waves, bricks, triangles
- **Clipping**: clip children to the parent shape
- **Blend modes**: 17, per layer and per pattern
- **Masking**: mark a layer as a mask and it cuts its siblings, normal or inverted
- **Bevel**: soft or hard, with light angle and highlight / shade colours
- **Noise**: mono or colour grain with a seed, so exports are repeatable
- **Dither**: ordered Bayer 2, 4 or 8, any pixel size and level count, optional 1-bit alpha
- **Custom images**: add from a file, drop onto the artboard or paste. An image is a fill, so it works in any shape

## Presets

21 themes (Fantasy gold, Sci-fi neon, Pixel retro, Glass, Candy, Gunmetal, Parchment, Flat minimal, Cyberpunk,
Comic, Synthwave, Molten, Deep sea, Holo, Terminal, Tactical, Notebook, Arcane, Cozy farm, Blueprint, Toy bricks)
× 29 elements = 609 ready-made elements, plus 5 style presets per theme that restyle whatever is selected.

**Screens** are whole 1280×720 layouts in the chosen theme: Shop, RPG HUD and Shooter HUD. A screen replaces the
artboard (Undo brings the old one back), and its layers are anchored, so it follows a resized artboard.

Item rarities (common, uncommon, rare, epic, legendary) keep the same colours in every theme. They are in `RARITY`.

**Build the whole kit** lays out every element of a theme on a fresh artboard.

To add a theme, copy an entry in `THEMES` in `presets.js` and change its style fragments. To add an element, add
a builder to `kit()` and a row to `ELEMENTS`. To add a screen, add a builder to `screenDoc()` and a row to `SCREENS`.
Every theme picks them up.

## Export

| Mode | Result |
| --- | --- |
| Single | The whole artboard as one image |
| Selection | The selected layers, trimmed, as one image |
| UI kit | `ui-kit.zip`: one file per top-level layer, trimmed with its effects, plus `kit.json` (name, file, position, size, anchors) |
| Sprite atlas | `ui-atlas.zip`: one packed sheet plus `atlas.json` (`frames[name].frame = {x, y, w, h}`) |

Types: **PNG**, **WebP**, **SVG**. Raster exports render at 1×, 2×, 3× or 4×. The artboard background is left
out unless you tick the box. Hidden layers are skipped.

### What SVG cannot carry

- Dither is raster-only and is left out.
- Conic gradients become linear ones.
- Bevel and noise are rebuilt with SVG filters, so they are close but not pixel-identical.
- Text stays text and names its font. Install the font or convert to outlines before handing the file on.

## Shortcuts

| Keys | Action |
| --- | --- |
| Space + drag, middle-button drag | Pan |
| Ctrl + wheel, Ctrl + 0, Ctrl + 1 | Zoom, fit, 100% |
| Shift while dragging | Lock the axis, keep proportions, rotate in 15° steps |
| Alt while dragging | Ignore snapping |
| Double-click, Ctrl + click | Step inside a group, pick the deepest layer |
| Ctrl + G, Ctrl + Shift + G | Group, ungroup |
| Ctrl + D, Ctrl + C / X / V | Duplicate, copy / cut / paste (paste also takes an image) |
| [ and ], with Shift | Backward / forward, to back / to front |
| Arrows, with Shift | Nudge 1 px, 10 px |
| R, O, T | Add a rectangle, ellipse, text |
| Ctrl + Z, Ctrl + Shift + Z | Undo, redo |

## How rendering works

A document is a tree of plain JSON nodes. `renderSelf()` in `render.js` draws one node in this order:
fill → pattern → noise → inner shadow and glow → outline → bevel → glow and shadow → dither.
`renderNode()` adds children, clipping, masks and layer blur, and caches the result per node, so moving a layer
never re-renders it. The editor view and every export call the same code at a different scale.

Shapes are SVG path strings, used by both the canvas (`Path2D`) and the SVG writer.

## Known limits

- Resize handles work on one layer at a time. Group several layers to scale them together.
- "Scale" anchors resize a text box but not its font size.
- Anchors and layouts assume unrotated children.
- No pen tool; shapes are parametric.
- Built for mouse and keyboard. Touch can select and drag, but there is no pinch zoom; use the zoom buttons.
- A browser that cannot encode WebP from a canvas (some Safari versions) writes PNG data into the `.webp` file.
