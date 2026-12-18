# Gradient Atlas

A browser tool for gradient-atlas texturing of low-poly models. It splits a mesh into face groups, gives each group a vertical gradient, generates a small atlas texture from the gradients in use, and writes UVs that map every group onto its atlas cell.

It covers the working pipeline plus a hand-managed atlas, radial and square gradients, steps and dithering, color adjustments, palette import, UV scale and offset, decals, an ambient occlusion map, undo/redo and project files.

## Run it

Open `index.html` in a browser. It runs straight from disk, with no server, no build step and no internet connection: three.js and the two fonts are in this folder.

## What it does

- **Import**: `.glb`, `.gltf` (with its `.bin`), `.fbx`, `.obj` (with an optional `.mtl`), or a saved project, by file picker or drag and drop. Source textures are dropped.
- **Grouping**: by source material, by object, by connected island, or by normal angle. Groups can be multi-selected and merged. After regrouping, each new group keeps the gradient most of its faces already had.
- **Atlas**: a grid of cells that you manage by hand. Gradients are added and removed only with the Add and Remove buttons; editing colors never creates, merges or deletes a cell. A gradient that groups still use cannot be removed. Removing one leaves its slot empty, so the other cells do not move. The grid (columns, rows), texture size, padding and blend space (OKLab, linear, sRGB) are settings. The only automatic step is seeding the atlas once on import, from the source material colors.
- **Clear and unpainted groups**: Clear removes every gradient in one step and keeps the grid and the texture settings. Every group is then unpainted: it shows a built-in black-to-white gradient along its own mapping, so directions can be set before any colors exist. That gradient is not a cell. It has no slot in the atlas and cannot be edited; the preview draws it from a per-vertex value instead of from the texture. Painting works as always: select groups, then click or add a gradient. On export, groups that are still unpainted keep that look: the black-to-white gradient is written into the first free slot of the exported texture only. With no free slot, export stops and says so.
- **Gradients**: each cell is linear (top to bottom), radial (center to edge, in circles) or square (center to edge, in concentric rectangles), with an optional middle stop. Editing a cell recolors every group painted with it. Clicking a cell selects it for editing and, when groups are selected, paints them with it.
- **Adjust colors**: Hue, Saturation and Brightness sliders that shift the selected gradients or the whole atlas. Shift-click gradients in the atlas to select several; selecting groups selects their gradients. The shift is computed on lightness, chroma and hue in OKLab, and a color that sRGB cannot show gives up chroma, never hue. While the sliders are off zero they describe one change from the colors they started from, and that change is one undo step; Apply keeps it, Reset takes it back, and any other edit closes it.
- **Palette import**: load a palette file (Lospec `.hex`, GIMP `.gpl`, JASC `.pal`, Adobe `.ase`, Paint.NET `.txt`, JSON, or any text containing hex or `rgb()` colors) or a reference image. From an image the tool extracts the dominant colors (4 to 24, by median cut), and a click on the image picks the color under the pointer. Tick the colors to keep, then add them to the atlas as gradients (a lighter top and a darker bottom around each color) or as flat colors. They go into the free slots; the grid is never enlarged for them.
- **Steps and dithering**: each gradient can be broken into 2 to 32 flat bands, and its colors can be mixed by a fixed 4×4 pattern or by random noise, with an amount slider. The noise is seeded per gradient, so it never changes between redraws or after reopening a project. The atlas Filter setting switches the preview and the exported GLB between smooth and pixel (nearest) sampling.
- **Mapping**: each group has an axis, a fit (the group, each connected part, or the whole model), a UV scale and a UV offset. Linear groups also have a reverse switch; radial and square groups have a second offset.
- **Decals**: transparent images (PNG, JPG, WebP, SVG) laid over the gradients, for lettering, logos and similar details. Add an image, then click the model to place it. Drag the selected decal to slide it over the surface, or use Move and click a new spot; Size, Turn, Opacity and Tint adjust it, and clicking a decal in the view selects it. A decal is separate from the atlas on purpose: it is projected onto the surface as its own thin geometry, and all decal images share one RGBA texture and one material. Tint and opacity are painted into that texture, so they need nothing from the engine's material; decals with the same image, tint and opacity share one place in it. A decal lands on the object it was placed on, or with "Across objects" on every object within its reach. Images larger than 1024 px are scaled down on import.
- **Ambient occlusion**: an optional bake into a separate greyscale texture. Because the atlas UVs overlap on purpose, the tool gives the model a second UV set for it: the surface is cut into nearly flat charts, each projected onto its own plane and packed at one texel density. Every covered texel casts rays over the hemisphere above its face, and nearby hits darken it. Strength is a material setting and changes instantly; reach, ray count, map size, the floor and "each object alone" (for parts that move) start a new bake, which runs in slices with a progress readout. Only the settings are saved in a project; the bake reruns when it is opened.
- **Axes in the scene**: a corner gizmo shows where X, Y and Z point, and clicking one of its ends looks along that axis. On the selected groups, an arrow runs from the bottom color to the top color of a linear gradient, and a circle marks the fit of a radial one, in the axis color (X red, Y green, Z blue). The Axes button hides both.
- **Undo and redo**: every edit, with Ctrl+Z and Ctrl+Shift+Z. Dragging a slider or a color counts as one step.
- **Projects**: Save project (Ctrl+S) writes one `.gradient-atlas.json` file that embeds the source model, the atlas and all groups. Open it like a model.
- **Export**: GLB with the atlas embedded, ASCII FBX 7.4 plus the atlas PNG, or the PNG alone. Decals are exported as a child mesh of the object they lie on, with a second, alpha-blended material and the decal texture (embedded in GLB, a PNG beside the FBX). With AO baked, the GLB carries the map as the material's occlusion texture on `TEXCOORD_1`, the FBX gets the AO UVs as its second UV layer with the AO PNG beside it, and the map can be saved on its own.

## How the UVs work

There is no unwrapping. A group painted with a **linear** cell gets U at the center column of the cell, and V from the vertex position along the group's axis, remapped into the cell's height. A group painted with a **radial** cell is projected flat along its axis; the bounding circle of the projection is fitted to the ellipse inscribed in the cell, where the radial gradient is drawn. A **square** cell uses the same flat projection, but fits the bounding rectangle of the projection to the cell itself, so the edge color lands exactly on the border of a flat panel.

A plain linear cell is the same across its width, which is why every vertex can sit on its center column. A dithered cell is not, so groups painted with one are also laid across the cell's width: each face uses whichever of the two remaining axes lies more in its plane. This costs extra vertices on export, and only dithered gradients pay it.

Scale and offset are applied in cell space, about the middle of the cell, and the result is clamped so a group can never reach into a neighboring cell. Cells keep a padding of a texel or more at their edges, filled with the end colors, so neighbors do not bleed under filtering or mipmaps.

Meshes are held non-indexed while editing, because neighboring groups need different UVs on shared vertices. Vertices are welded again on export.

## Source layout

Plain JavaScript, no build step. Every file in `js/` is a classic script (browsers refuse ES modules from `file://`), loaded in order by `index.html`. Each one adds a module to the global `GA` object (`GA.gradient`, `GA.project`, ...) and takes what it needs from modules loaded before it, at its top; `main.js` loads last and starts the tool. three.js is the global `THREE`. The data shapes are written as comments (`// interface Cell { ... }`).

| File | Role |
| --- | --- |
| `index.html` | The page; loads the scripts below in order |
| `css/style.css` | Styles |
| `js/gradient.js` | Color math and gradient evaluation |
| `js/history.js` | Undo and redo |
| `js/model.js` | Working model: non-indexed meshes, global face ids |
| `js/grouping.js` | Automatic face grouping |
| `js/sample.js` | Procedural sample truck |
| `js/ao.js` | Ambient occlusion: chart unwrap for the second UV set, BVH ray caster, map bake |
| `js/decals.js` | Decal images, decal texture packing (with tint and opacity), projected decal geometry |
| `js/palette.js` | Palette file readers, color extraction from images |
| `js/project.js` | State, atlas cells and drawing, UV projection, snapshots |
| `js/persist.js` | Project files |
| `js/loaders.js` | File import, glTF preprocessing |
| `js/viewport.js` | three.js preview, picking, selection overlay |
| `js/exporters.js` | GLB, FBX, PNG, zip, saving |
| `js/main.js` | UI wiring |
| `js/vendor/three-bundle.js` | three.js r170 with the loaders, exporter and helpers the tool uses, and fflate's zip writer (see `js/vendor/README.md`) |
| `fonts/` | Instrument Sans and Martian Mono (SIL Open Font License) |
| `licenses/` | three.js and fflate licenses (MIT) |

## Known limits

- FBX export writes static geometry and hierarchy only. Skinning and animation survive in GLB, not in FBX.
- The FBX writer has been round-tripped through three.js's FBX parser only. It has not been opened in Unity or Godot yet.
- Draco- and Meshopt-compressed glTF files are rejected with a message.
- Radial and square gradients live in texture space: in a narrow cell they have few texels across, so raise the atlas size or lower the column count if they look faceted.
- Dither grains are one texel each. Cells are usually much taller than wide, so on a linear gradient the grains come out stretched sideways; fewer columns or more rows make the cells squarer, and a larger atlas makes the grains finer.
- A flat gradient (both ends the same color) has nothing to dither.
- The pixel filter is written into the GLB. FBX has no such setting, so set point filtering on the texture in the engine.
- The AO unwrap favors simplicity: charts are flat projections split at 35°, packed on shelves. Curved surfaces become many small charts, and a model with very many separate surfaces needs a larger map.
- The second UV set adds vertices on export wherever a chart seam crosses welded vertices.
- FBX has no standard slot for an AO texture, so the FBX only carries the UVs; assign the AO PNG to the material's occlusion slot (on UV2) in the engine.
- Surfaces that sit inside other geometry bake black. That is correct for hidden faces, and reads as a contact shadow along the edge where they emerge.
- A model with decals has two materials, so it draws in two calls instead of one.
- Each piece of a decal follows the object it lies on, and decals do not deform with a skinned mesh. "Across objects" projects onto everything within reach, wheels included.
- A tint multiplies the image, so it recolors white artwork fully and darkens colored artwork. Each distinct tint or opacity of an image takes its own space in the decal texture.
- Adjusting colors far around the hue circle and back can lose a little saturation, because some hues cannot be as vivid as others at the same lightness.
- Decals take no part in the AO bake and get no second UV set.
- Edges of a decal can show a faint dark fringe under smooth filtering; engines usually fix this on import ("alpha is transparency" in Unity).
- The built-in gradient of unpainted groups is always linear, without steps or dithering.
- No manual face selection yet.
