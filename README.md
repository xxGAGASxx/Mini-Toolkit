# Mini-Toolkit
Various Web based tools

All tools open straight from disk in the browser. Most work fully offline; the few parts that need internet load a library from a CDN (cdn.jsdelivr.net / unpkg.com).


### [Frame Notes](FrameNotes/frame_notes.html)
- Step through a GIF or video frame by frame, mark the frames you need, and draw or write notes on them.
- **Input:** a GIF, MP4, WebM or MOV file.
- **Export:** the marked frames as PNG, JPG or WebP at any size (several frames come as a ZIP with a notes.txt), or all of them on one PNG frame sheet.
- **Offline:** Works offline.

### [Sprite Cutter](SpriteCutter/sprite-cutter.html)
- Finds the sprites in a sheet and cuts them out, either as their exact shape or as a bounding box, against a transparent or chosen background color.
- **Input:** one image (a sprite sheet or any picture with separate sprites).
- **Export:** every sprite as its own PNG in a ZIP, or a new sprite sheet PNG on an even grid (grid and cell size go in the file name).
- **Offline:** Works offline.

### [Sprite Sheet Maker](SpriteSheetMaker/sprite-sheet-maker.html)
- Sorts sprites into a grid sheet, with alignment, reordering, per-frame nudging, color adjustments, onion skin and an animation preview.
- **Input:** PNG, JPEG or GIF sprites, or an existing sheet to import and slice.
- **Export:** the sheet as PNG or JPG (optionally with a spritesheet.json of frame positions), every frame as PNGs in a ZIP, or an animated GIF.
- **Offline:** Works offline.

### [MD Comparer](MD-Comparer/md-comparer.html)
- Compares two or more Markdown files side by side against a base file you choose, and lets you edit them.
- **Input:** .md, .markdown or .txt files, or a new blank file.
- **Export:** each file saved back as .md (Save, or Ctrl+S while editing).
- **Offline:** Works offline.

### [JSON - CSV - YAML](JSON-CSV-YAML-Converter/index.html)
- Converts data between JSON, CSV and YAML, detecting the input format automatically; nested objects become dot columns in CSV and can be rebuilt from them.
- **Input:** pasted text or a .json, .jsonl, .csv, .tsv, .yaml or .yml file.
- **Export:** copy the result, or download it as .json, .csv or .yaml.
- **Offline:** Works offline. The IBM Plex fonts load from Google Fonts when online; offline it uses system fonts.

### [Text Toolkit](TextToolkit/text-toolkit.html)
- Text case converter (sentence, word, UPPER, camelCase, snake_case and more), find and replace, add or remove text on each line, and image to text (OCR).
- **Input:** typed or pasted text, or an image for image to text.
- **Export:** copy the result to the clipboard.
- **Offline:** Needs internet for image to text (loads the Tesseract.js OCR engine and language data). Everything else works offline.

### [Video Editor](VideoEditor/video-editor.html)
- Cut, crop, resize and change the speed of a video.
- **Input:** a video file: MP4, WebM, MOV, MKV, AVI, MPEG, FLV, WMV, TS or 3GP.
- **Export:** MP4, WebM, MPEG or AVI, at the original size, 360p to 4K, or a custom size.
- **Offline:** Needs internet to export (downloads the ffmpeg.wasm encoder, ~32 MB) and to open formats the browser can't play (AVI, MPEG, some MKV). Opening and editing MP4 / WebM works offline.

### [3D Debug Viewer](3D-Debug/3d-debug.html)
- Inspect 3D models with mesh debug modes (wireframe, normals, UVs, texture channels and more) and play, scrub and loop animation clips, with rest pose, skeleton overlay and bone / influence / morph target counts.
- **Input:** an FBX or glTF / GLB file (drop a .gltf together with its .bin and textures).
- **Export:** a PNG screenshot of the view (button at the bottom left of the 3D view).
- **Offline:** Needs internet for the whole tool (loads three.js).

### [Diagram Editor](Diagram-Editor/index.html)
- Draw diagrams with shapes, connected arrows, text, icons and images, using the built-in icon library or your own icon folder. See [Diagram-Editor/README.md](Diagram-Editor/README.md) for details and keyboard shortcuts.
- **Input:** a blank canvas or a saved .json diagram, plus PNG, JPG, GIF, WebP or SVG images to place.
- **Export:** save as .json to edit later, or export PNG, JPG or SVG.
- **Offline:** Works offline.

### [Gradient Maker](GradientMaker/gradient-maker.html)
- Make gradients and lighting ramps from color stops with alpha, midpoints, per-segment blending and toon steps, in several shapes and color spaces, and pack several into one atlas texture.
- **Input:** no file needed; build from color stops or presets, or reopen a PNG it exported.
- **Export:** 8-bit or 16-bit PNG (with dithering) that keeps its settings for editing, or code: CSS, SVG, Unity C# `Gradient`, GLSL, HLSL, hex list, JSON.
- **Offline:** Works offline.

### [Texture Tools](TextureTools/texture-tools.html)
- Resize, crop, rotate, color-correct and add effects to textures, make them tile, and pull flat textures out of photos with the perspective taken out (Texture Ripper).
- **Input:** an image, TGA included.
- **Export:** PNG, JPEG, WebP, BMP or TGA (PNG, BMP and TGA keep exact colors under transparent pixels); ripped areas one by one or all as a ZIP.
- **Offline:** Works offline.

### [Audio Tools](AudioTools/audio-tools.html)
- Edit, split and clean up audio and add effects: cut, trim, fade, normalize, split at silences, reverb, delay, distortion, speed and pitch change, noise and hum removal, all with live preview.
- **Input:** WAV, AIFF, MP3, OGG, Opus, FLAC, M4A / AAC, or the sound of an MP4 / WebM video.
- **Export:** WAV (16 / 24-bit or 32-bit float), FLAC, MP3 or Opus at any common sample rate, mono or stereo; split regions as separate files in a ZIP.
- **Offline:** Works offline. Its two libraries, Signalsmith Stretch (MIT) and lamejs (LGPL), are included in `AudioTools/vendor/` (see `AudioTools/vendor/README.md`).

### [VFX Texture Generator](VFXGenerator/vfx-generator.html)
- Build particle and effect textures (glows, flares, sparks, smoke, flames, lightning, runes, noise and more) from 19 kinds of stacked layer, as a still image or an animated flipbook, with a live sprite preview.
- **Input:** no file needed; start from one of 59 presets or from scratch, or reopen a PNG / .json it saved. Any image can supply a color ramp.
- **Export:** 8-bit or 16-bit PNG (up to 2048 px frames, 4096 px sheets), straight or premultiplied alpha, that keeps its settings for editing; settings also as .json.
- **Offline:** Works offline.

### [PBR Map Generator](PBR-Map-Generator/index.html)
- Turn one texture into a set of PBR maps (Base Color, Normal, Roughness, Metallic, Ambient Occlusion, Height, Emission) and check them on a lit 3D preview.
- **Input:** one texture image (it opens with a sample brick texture).
- **Export:** each map as a PNG, or the ticked maps as a .zip with an optional packed ORM map, at the input size or 512–4096 px.
- **Offline:** Works offline. three.js and JSZip are included in `PBR-Map-Generator/js/vendor/` (licenses in `PBR-Map-Generator/licenses/`).

### [Autotile Builder](AutotileBuilder/autotile-builder.html)
- Build a full autotile set (47-tile blob, 16-tile Wang corner or 16-tile Wang edge) from a few source tiles, with a seam check and a test map you can paint on.
- **Input:** a picture of tiles drawn in one of the templates (a blank template guide PNG is available), or an inside and an outside texture (built-in or your own image).
- **Export:** the PNG sheet and its rules as JSON, a Godot 4 TileSet (.tres), a Tiled tileset (.tsx), lookup code (C#, GDScript, JavaScript) and Unity files that build Rule Tiles; everything as one .zip.
- **Offline:** Works offline.

### [3D-2-Sprite](3D-2-Sprite/3d-2-sprite.html)
- Renders an animated 3D model into sprites: every clip from 1 to 64 directions through one fixed camera (side, 3/4, isometric, top-down or any angle; orthographic or perspective), with one scale and pivot for all frames and walks kept in place. Lit, unlit, toon or silhouette shading, a ground shadow, normal maps for 2D lights, and a pixel-art mode with outline, color limit and dither. One side can be rendered and the other mirrored in the engine.
- **Input:** an FBX or glTF / GLB model with its textures, plus animation-only FBX / glTF files for the same skeleton (Mixamo style). It opens with a built-in robot sample.
- **Export:** PNG sheets (one per clip, one for everything, or single PNGs) with matching normal-map and shadow sheets, and a JSON of frame positions, pivot, timing and directions, all as one .zip; an animated GIF of one clip in one direction.
- **Offline:** Works offline. three.js r170 and its loaders are bundled in `3D-2-Sprite/js/vendor/` (see `3D-2-Sprite/js/vendor/README.md`; licenses in `3D-2-Sprite/licenses/`).

### [Game UI Editor](UI-Editor/index.html)
- Build game UI (buttons, panels, bars, slots, whole HUDs) from shapes and stackable effects: gradients, outlines, glow, shadows, bevel, patterns, noise, dither, masks and blend modes, with snapping, row / column / grid layouts and anchors. 21 themes, from fantasy gold and pixel retro to cozy farm and blueprint, each with 29 ready-made elements and 3 whole screens (shop, RPG HUD, shooter HUD). See [UI-Editor/README.md](UI-Editor/README.md) for details and keyboard shortcuts.
- **Input:** no file needed; it opens with a sample HUD scene. Reopen a saved .json project, and add images from a file, by dropping them on the artboard or by pasting.
- **Export:** the whole artboard or the selection as one image, a UI kit (one trimmed file per top-level layer plus kit.json) or a sprite atlas (one packed sheet plus atlas.json), as PNG, WebP or SVG at 1× to 4×; kits and atlases come as a .zip. Projects save as .json.
- **Offline:** Works offline. Its 10 fonts are bundled in `UI-Editor/fonts/` (SIL Open Font License, in `UI-Editor/fonts/OFL.txt`).

### [Gradient Atlas](UV-Gradient-Palette/index.html)
- Gradient-atlas texturing for low-poly models: splits a mesh into face groups, gives each group a linear, radial or square gradient (with steps and dithering) from one small atlas texture you manage by hand, and writes UVs that map every group onto its gradient. Also palette import, hue / saturation / brightness adjustment, decals and an ambient occlusion bake. See [UV-Gradient-Palette/README.md](UV-Gradient-Palette/README.md) for details.
- **Input:** a GLB, glTF (with its .bin), FBX or OBJ (with an optional .mtl) model, or a saved .gradient-atlas.json project; it opens with a sample truck. Palettes from .hex, .gpl, .pal, .ase or Paint.NET .txt files or a reference image; PNG, JPG, WebP or SVG images for decals.
- **Export:** GLB with the atlas (and AO and decal textures) embedded, FBX with its textures as a .zip, and the atlas, AO and decal textures as PNG. Projects save as .json.
- **Offline:** Works offline. three.js r170 and its addons are bundled in `UV-Gradient-Palette/js/vendor/` (see `UV-Gradient-Palette/js/vendor/README.md`; licenses in `UV-Gradient-Palette/licenses/`), and its two fonts are in `UV-Gradient-Palette/fonts/` (SIL Open Font License).

### [Greybox Level Editor](Greybox-Level-Editor/index.html)
- Block out 3D levels from a library of 89 parametric pieces (primitives, stairs, ramps, walls with doorways and windows, props, characters, vehicles, buildings, lights, and spline walls, roads, pipes and fences), with move / rotate / scale gizmos, grid, angle and vertex snapping, and greybox patterns that tile in world space. Mark up the level flow with paths, sightlines, encounter rings, numbered points of interest, notes, box and sphere trigger zones, and objective and flag pins, listed in an editable map legend, and view it in 3D or top-down.
- **Input:** no file needed; it opens with an example level and keeps the current level in the browser between visits. Reopen a saved .json level from Import / Export, by dropping it on the page, or by pasting the JSON.
- **Export:** the level as .json (save or copy), and a PNG of the viewport with the legend drawn in.
- **Offline:** Works offline. three.js r147 and its controls are bundled in `Greybox-Level-Editor/js/vendor/` (see `Greybox-Level-Editor/js/vendor/README.md`; license in `Greybox-Level-Editor/licenses/`), and its two fonts are in `Greybox-Level-Editor/fonts/` (SIL Open Font License).

### [3D Props Generator](3D-Props-Generator/index.html)
- Generate stylized low-poly game props from a library of 187 procedural models in 14 sections (industrial, tools, electronics, furniture, food, nature, grounds, walls, doors, stairs, buildings, bridges, locations, vehicles). The nature props come in 64 types (tree species, rock formations, cacti, mushrooms and more). The grounds are modular blocks of grass, concrete or bricks on soil on rock, of concrete or metal on bricks, or of stone on soil, or of solid rock with an optional glow of lava in its cracks, whose pieces join without a visible seam. The buildings include weathered garages, a loading shed, workshops and a factory hall with brickwork, peeling plaster, rust and gates that open. Each prop has its own shape sliders, plus three detail levels, bend / twist / taper / bulge along the X, Y or Z axis, color moods and per-part colors, and a seed that rolls new variations. No textures: all detail is mesh, shaded with vertex colors. See [3D-Props-Generator/README.md](3D-Props-Generator/README.md) for details and how to add a prop.
- **Input:** no file needed; pick a prop from the library. Settings for each prop are kept in the browser between visits.
- **Export:** GLB or FBX (with color settings for Unity, Unreal or Blender) of one prop, or 5 or 10 variations or the whole library as a .zip. Color goes in materials, vertex colors or both; moving parts such as lids and doors can be separate objects, and a collision hull can be added. Also a 1024 px PNG of the prop on a transparent background.
- **Offline:** Works offline. Its font is in `3D-Props-Generator/fonts/` (SIL Open Font License).
