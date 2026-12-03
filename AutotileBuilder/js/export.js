'use strict';
// Rule files: JSON, Godot 4 TileSet (.tres), Tiled tileset (.tsx), lookup code (C#, GDScript, JS),
// Unity (pre-sliced .png.meta + an Editor script that builds a Rule Tile), and a small zip writer.
//
// info = { name, setKey, T, sheet (from AT.compose.buildSheet), godotFolder }
AT.exporter = (() => {
  const U = AT.util, R = AT.rules;
  const SET_IDS = { blob: 'blob47', corner: 'wang16-corner', edge: 'wang16-edge' };
  const INSIDE_RGB = [58, 154, 74], OUTSIDE_RGB = [176, 128, 82];

  function tileList(info) {
    const set = R.SETS[info.setKey];
    return set.masks.map((mask, id) => {
      const p = info.sheet.pos[id];
      return { id, col: p.col, row: p.row, x: p.x, y: p.y, mask, neighbours: R.neighbours(info.setKey, mask) };
    });
  }
  const fullId = (setKey) => R.idOf(setKey, setKey === 'blob' ? 255 : 15);

  // ---- JSON ---------------------------------------------------------------------------------------
  function json(info) {
    const set = R.SETS[info.setKey], sh = info.sheet;
    const o = {
      generator: 'Mini-Toolkit Autotile Builder',
      format: 1,
      name: info.name,
      set: SET_IDS[info.setKey],
      image: info.name + '.png',
      imageWidth: sh.width,
      imageHeight: sh.height,
      tileSize: info.T,
      columns: sh.cols,
      rows: sh.rows,
      margin: sh.margin,
      spacing: sh.spacing,
      yAxis: 'down',
      bits: Object.fromEntries(set.dirs.map((d) => [d.key, d.bit])),
      rule: info.setKey === 'blob'
        ? 'mask = OR of the bits of filled neighbours; lookup[mask] = tile id. A corner bit only matters when both edges beside it are filled (the lookup already handles that).'
        : info.setKey === 'edge'
          ? 'mask = OR of the bits of filled side neighbours; tile id = lookup[mask].'
          : 'Corner samples sit on grid points: tile (x, y) has corners NW (x, y), NE (x+1, y), SW (x, y+1), SE (x+1, y+1). mask = OR of the bits of filled corners; tile id = lookup[mask]. With a dual grid, draw tile (x, y) shifted half a tile, for x from -1 to width-1.',
      tiles: tileList(info),
      lookup: R.lookup(info.setKey),
    };
    let s = JSON.stringify(o, null, 2);
    // Keep the long number arrays on one line.
    s = s.replace(/"lookup": \[[\s\S]*?\]/, (m) => m.replace(/\s+/g, ' ').replace('[ ', '[').replace(' ]', ']'));
    s = s.replace(/"neighbours": \{[\s\S]*?\}/g, (m) => m.replace(/\s+/g, ' '));
    return s + '\n';
  }

  // ---- Godot 4 ------------------------------------------------------------------------------------
  const GODOT_BITS = { N: 'top_side', NE: 'top_right_corner', E: 'right_side', SE: 'bottom_right_corner', S: 'bottom_side', SW: 'bottom_left_corner', W: 'left_side', NW: 'top_left_corner' };
  const gc = (rgb) => `Color(${rgb.map((v) => +(v / 255).toFixed(4)).join(', ')}, 1)`;
  function godot(info) {
    const set = R.SETS[info.setKey], sh = info.sheet, T = info.T;
    let folder = (info.godotFolder || 'res://').trim();
    if (!folder.startsWith('res://')) folder = 'res://' + folder.replace(/^\/+/, '');
    if (!folder.endsWith('/')) folder += '/';
    const L = [];
    L.push('[gd_resource type="TileSet" load_steps=3 format=3]', '');
    L.push(`[ext_resource type="Texture2D" path="${folder}${info.name}.png" id="1_sheet"]`, '');
    L.push('[sub_resource type="TileSetAtlasSource" id="TileSetAtlasSource_autotile"]');
    L.push('texture = ExtResource("1_sheet")');
    if (sh.margin) L.push(`margins = Vector2i(${sh.margin}, ${sh.margin})`);
    if (sh.spacing) L.push(`separation = Vector2i(${sh.spacing}, ${sh.spacing})`);
    L.push(`texture_region_size = Vector2i(${T}, ${T})`);
    for (const t of tileList(info)) {
      const k = `${t.col}:${t.row}/0`;
      L.push(`${k} = 0`, `${k}/terrain_set = 0`);
      if (info.setKey === 'corner') {
        // Two terrains: 0 = Inside, 1 = Outside. The centre takes the one most corners have.
        const inside = Object.values(t.neighbours).filter((v) => v).length;
        L.push(`${k}/terrain = ${inside >= 2 ? 0 : 1}`);
        for (const d of set.dirs) L.push(`${k}/terrains_peering_bit/${GODOT_BITS[d.key]} = ${t.neighbours[d.key] ? 0 : 1}`);
      } else {
        L.push(`${k}/terrain = 0`);
        for (const d of set.dirs) if (t.neighbours[d.key]) L.push(`${k}/terrains_peering_bit/${GODOT_BITS[d.key]} = 0`);
      }
    }
    L.push('', '[resource]');
    L.push(`tile_size = Vector2i(${T}, ${T})`);
    L.push(`terrain_set_0/mode = ${set.godotMode}`);
    L.push('terrain_set_0/terrain_0/name = "Inside"', `terrain_set_0/terrain_0/color = ${gc(INSIDE_RGB)}`);
    if (info.setKey === 'corner') L.push('terrain_set_0/terrain_1/name = "Outside"', `terrain_set_0/terrain_1/color = ${gc(OUTSIDE_RGB)}`);
    L.push('sources/0 = SubResource("TileSetAtlasSource_autotile")', '');
    return L.join('\n');
  }

  // ---- Tiled --------------------------------------------------------------------------------------
  const xmlEsc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
  // Tiled numbers tiles row by row over the whole image, so count columns the way Tiled does.
  function tiledGrid(sh, T) {
    const cols = Math.max(1, Math.floor((sh.width - sh.margin + sh.spacing) / (T + sh.spacing)));
    const rows = Math.max(1, Math.floor((sh.height - sh.margin + sh.spacing) / (T + sh.spacing)));
    return { cols, rows };
  }
  function tiled(info) {
    const set = R.SETS[info.setKey], sh = info.sheet, T = info.T;
    const g = tiledGrid(sh, T);
    const tid = (t) => t.row * g.cols + t.col;
    const tiles = tileList(info);
    const L = [];
    L.push('<?xml version="1.0" encoding="UTF-8"?>');
    L.push(`<tileset version="1.10" tiledversion="1.11.0" name="${xmlEsc(info.name)}" tilewidth="${T}" tileheight="${T}" spacing="${sh.spacing}" margin="${sh.margin}" tilecount="${g.cols * g.rows}" columns="${g.cols}">`);
    L.push(` <image source="${xmlEsc(info.name)}.png" width="${sh.width}" height="${sh.height}"/>`);
    L.push(' <wangsets>');
    L.push(`  <wangset name="${xmlEsc(info.name)}" type="${set.tiledType}" tile="${tid(tiles[fullId(info.setKey)])}">`);
    L.push(`   <wangcolor name="Inside" color="${hex(INSIDE_RGB)}" tile="-1" probability="1"/>`);
    if (info.setKey === 'corner') L.push(`   <wangcolor name="Outside" color="${hex(OUTSIDE_RGB)}" tile="-1" probability="1"/>`);
    // wangid order: top, top-right, right, bottom-right, bottom, bottom-left, left, top-left.
    const ORDER = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    for (const t of tiles) {
      const ids = ORDER.map((k) => {
        if (!(k in t.neighbours)) return 0;
        if (info.setKey === 'corner') return t.neighbours[k] ? 1 : 2;
        return t.neighbours[k] ? 1 : 0;
      });
      L.push(`   <wangtile tileid="${tid(t)}" wangid="${ids.join(',')}"/>`);
    }
    L.push('  </wangset>', ' </wangsets>', '</tileset>', '');
    return L.join('\n');
  }

  // ---- Lookup code --------------------------------------------------------------------------------
  function wrapList(items, per, indent) {
    const out = [];
    for (let i = 0; i < items.length; i += per) out.push(indent + items.slice(i, i + per).join(', '));
    return out.join(',\n');
  }
  // Neighbour tests per set, as [bit, dx, dy(y down), comment].
  function probes(setKey) {
    if (setKey === 'corner') return R.CORNER_DIRS.map((d) => [d.bit, d.dx, d.dy, d.key]);
    const dirs = setKey === 'edge' ? R.EDGE_DIRS : R.DIRS;
    return dirs.map((d) => [d.bit, d.dx, d.dy, d.key]);
  }
  const off = (v, axis) => (v === 0 ? axis : v > 0 ? `${axis} + ${v}` : `${axis} - ${-v}`);
  function header(info, comment, yUp) {
    const set = R.SETS[info.setKey], sh = info.sheet;
    const L = [
      `${comment} ${info.name} — ${set.title} autotile lookup. Made with Mini-Toolkit Autotile Builder.`,
      `${comment} Sheet: ${info.name}.png, ${info.T} px tiles, ${sh.cols} × ${sh.rows} cells (margin ${sh.margin}, spacing ${sh.spacing}).`,
      `${comment} Bits: ${set.dirs.map((d) => `${d.key}=${d.bit}`).join(' ')}.`,
    ];
    if (info.setKey === 'corner') {
      L.push(yUp
        ? `${comment} Corners sit on grid points: tile (x, y) has corners SW (x, y), SE (x + 1, y), NW (x, y + 1), NE (x + 1, y + 1).`
        : `${comment} Corners sit on grid points: tile (x, y) has corners NW (x, y), NE (x + 1, y), SW (x, y + 1), SE (x + 1, y + 1).`);
      L.push(`${comment} With a dual grid, store terrain per cell and draw tile (x, y) shifted half a tile, for x from -1 to width - 1.`);
    } else if (info.setKey === 'blob') {
      L.push(`${comment} All 256 masks are listed, so corner neighbours need no special handling.`);
    }
    L.push(yUp ? `${comment} y grows upward (Unity), so N is (x, y + 1).` : `${comment} y grows downward, so N is (x, y - 1).`);
    return L;
  }
  function probeLines(info, fmt, yUp) {
    return probes(info.setKey).map(([bit, dx, dy, key]) => {
      // Corner points in y-up space: NW (x, y + 1) … SE (x + 1, y).
      let ddy = yUp ? -dy : dy;
      if (yUp && info.setKey === 'corner') ddy = 1 + ddy;
      return fmt(off(dx, 'x'), off(ddy, 'y'), bit, key);
    });
  }

  function codeJS(info) {
    const tiles = tileList(info), lk = R.lookup(info.setKey);
    return [
      ...header(info, '//', false),
      '',
      `const AUTOTILE_SIZE = ${info.T};`,
      `const AUTOTILE_LOOKUP = [\n${wrapList(lk, 16, '  ')},\n];`,
      '// Sheet cell [col, row] of each tile id, counted from the top-left of the PNG.',
      `const AUTOTILE_CELLS = [\n${wrapList(tiles.map((t) => `[${t.col}, ${t.row}]`), 8, '  ')},\n];`,
      '',
      '// filled(x, y) → true where the terrain is. Returns the tile id for (x, y).',
      'function autotileIndex(filled, x, y) {',
      '  let m = 0;',
      ...probeLines(info, (X, Y, bit, key) => `  if (filled(${X}, ${Y})) m |= ${bit}; // ${key}`, false),
      '  return AUTOTILE_LOOKUP[m];',
      '}',
      '',
    ].join('\n');
  }

  function codeCS(info) {
    const tiles = tileList(info), lk = R.lookup(info.setKey);
    const cls = U.pascal(info.name) + 'Autotile';
    return [
      ...header(info, '//', true),
      '',
      `public static class ${cls}`,
      '{',
      `    public const int TileSize = ${info.T};`,
      '',
      `    public static readonly int[] Lookup =\n    {\n${wrapList(lk, 16, '        ')}\n    };`,
      '',
      '    // Sheet cell of each tile id, counted from the top-left of the PNG.',
      `    public static readonly int[] CellCol = { ${tiles.map((t) => t.col).join(', ')} };`,
      `    public static readonly int[] CellRow = { ${tiles.map((t) => t.row).join(', ')} };`,
      '',
      '    // filled(x, y) → true where the terrain is. Returns the tile id for (x, y).',
      '    public static int Index(System.Func<int, int, bool> filled, int x, int y)',
      '    {',
      '        int m = 0;',
      ...probeLines(info, (X, Y, bit, key) => `        if (filled(${X}, ${Y})) m |= ${bit}; // ${key}`, true),
      '        return Lookup[m];',
      '    }',
      '}',
      '',
    ].join('\n');
  }

  function codeGD(info) {
    const tiles = tileList(info), lk = R.lookup(info.setKey);
    return [
      ...header(info, '#', false),
      '# Use: const Autotile = preload("res://path/to/this_file.gd") then Autotile.tile_index(filled, x, y).',
      '',
      `const TILE_SIZE := ${info.T}`,
      `const LOOKUP: Array[int] = [\n${wrapList(lk, 16, '\t')},\n]`,
      '# Atlas coordinates of each tile id.',
      `const CELLS: Array[Vector2i] = [\n${wrapList(tiles.map((t) => `Vector2i(${t.col}, ${t.row})`), 6, '\t')},\n]`,
      '',
      '# filled: Callable(x: int, y: int) -> bool, true where the terrain is. Returns the tile id for (x, y).',
      'static func tile_index(filled: Callable, x: int, y: int) -> int:',
      '\tvar m := 0',
      ...probeLines(info, (X, Y, bit, key) => `\tif filled.call(${X}, ${Y}): m |= ${bit}  # ${key}`, false),
      '\treturn LOOKUP[m]',
      '',
    ].join('\n');
  }

  // ---- Unity --------------------------------------------------------------------------------------
  function hex32(seed) { return U.strHash(seed).toString(16).padStart(8, '0'); }
  function guidFor(s) { return hex32(s + '#a') + hex32(s + '#b') + hex32(s + '#c') + hex32(s + '#d'); }
  function unityMeta(info) {
    const sh = info.sheet, T = info.T, base = info.name;
    const guid = guidFor('autotile-builder/' + base);
    const maxSize = Math.min(16384, Math.max(2048, U.nextPow2(Math.max(sh.width, sh.height))));
    const tiles = tileList(info);
    const sprites = tiles.map((t) => ({
      name: `${base}_${t.id}`,
      x: t.x, y: sh.height - t.y - T,
      internalID: 1000000000 + (U.strHash(base + ':' + t.id) % 1000000000),
      spriteID: guidFor(base + ':sprite:' + t.id),
    }));
    const L = [
      'fileFormatVersion: 2',
      `guid: ${guid}`,
      'TextureImporter:',
      '  internalIDToNameTable: []',
      '  externalObjects: {}',
      '  serializedVersion: 13',
      '  mipmaps:',
      '    mipMapMode: 0',
      '    enableMipMap: 0',
      '    sRGBTexture: 1',
      '    linearTexture: 0',
      '  isReadable: 0',
      '  textureFormat: 1',
      `  maxTextureSize: ${maxSize}`,
      '  textureSettings:',
      '    serializedVersion: 2',
      '    filterMode: 0',
      '    aniso: 1',
      '    mipBias: 0',
      '    wrapU: 1',
      '    wrapV: 1',
      '    wrapW: 1',
      '  nPOTScale: 0',
      '  spriteMode: 2',
      '  spriteExtrude: 1',
      '  spriteMeshType: 0',
      '  alignment: 0',
      '  spritePivot: {x: 0.5, y: 0.5}',
      `  spritePixelsToUnits: ${T}`,
      '  spriteBorder: {x: 0, y: 0, z: 0, w: 0}',
      '  spriteGenerateFallbackPhysicsShape: 1',
      '  alphaUsage: 1',
      '  alphaIsTransparency: 1',
      '  textureType: 8',
      '  textureShape: 1',
      '  platformSettings:',
      '  - serializedVersion: 4',
      '    buildTarget: DefaultTexturePlatform',
      `    maxTextureSize: ${maxSize}`,
      '    resizeAlgorithm: 0',
      '    textureFormat: -1',
      '    textureCompression: 0',
      '    compressionQuality: 50',
      '    crunchedCompression: 0',
      '    overridden: 0',
      '  spriteSheet:',
      '    serializedVersion: 2',
      '    sprites:',
    ];
    for (const s of sprites) {
      L.push(
        '    - serializedVersion: 2',
        `      name: ${s.name}`,
        '      rect:',
        '        serializedVersion: 2',
        `        x: ${s.x}`,
        `        y: ${s.y}`,
        `        width: ${T}`,
        `        height: ${T}`,
        '      alignment: 0',
        '      pivot: {x: 0.5, y: 0.5}',
        '      border: {x: 0, y: 0, z: 0, w: 0}',
        '      outline: []',
        '      physicsShape: []',
        '      tessellationDetail: -1',
        '      bones: []',
        `      spriteID: ${s.spriteID}`,
        `      internalID: ${s.internalID}`,
        '      vertices: []',
        '      indices: ',
        '      edges: []',
        '      weights: []',
      );
    }
    L.push(
      '    outline: []',
      '    physicsShape: []',
      '    bones: []',
      '    spriteID: ',
      '    internalID: 0',
      '    vertices: []',
      '    indices: ',
      '    edges: []',
      '    weights: []',
      '    secondaryTextures: []',
      '    nameFileIdTable:',
      ...sprites.map((s) => `      ${s.name}: ${s.internalID}`),
      '  userData: ',
      '  assetBundleName: ',
      '  assetBundleVariant: ',
      '',
    );
    return L.join('\n');
  }

  const UNITY_ASMDEF = `{
    "name": "AutotileBuilder.Editor",
    "rootNamespace": "",
    "references": [
        "Unity.2D.Tilemap.Extras"
    ],
    "includePlatforms": [
        "Editor"
    ],
    "excludePlatforms": [],
    "allowUnsafeCode": false,
    "overrideReferences": false,
    "precompiledReferences": [],
    "autoReferenced": false,
    "defineConstraints": [],
    "versionDefines": [
        {
            "name": "com.unity.2d.tilemap.extras",
            "expression": "1.0.0",
            "define": "AUTOTILE_TILEMAP_EXTRAS"
        }
    ],
    "noEngineReferences": false
}
`;

  const UNITY_SCRIPT = `// Builds Rule Tiles from Mini-Toolkit Autotile Builder exports.
// Menu: Tools > Autotile Builder > Build Rule Tiles. It finds every *.autotile.json in the project and
// writes "<name> Rule Tile.asset" next to it (rebuilding updates the existing asset).
// Needs the 2D Tilemap Extras package (com.unity.2d.tilemap.extras). Without it this script compiles to
// a menu item that only explains what to install, so it never breaks your project.
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;

namespace MiniToolkit.AutotileBuilder
{
    public static class AutotileRuleTileBuilder
    {
        [System.Serializable] class Neighbours { public int N, NE, E, SE, S, SW, W, NW; }
        [System.Serializable] class TileInfo { public int id, col, row, mask; public Neighbours neighbours; }
        [System.Serializable] class ExportData { public string name, set, image; public int tileSize; public TileInfo[] tiles; }

        [MenuItem("Tools/Autotile Builder/Build Rule Tiles")]
        public static void BuildAll()
        {
#if AUTOTILE_TILEMAP_EXTRAS
            int built = 0;
            foreach (var guid in AssetDatabase.FindAssets("t:TextAsset"))
            {
                var path = AssetDatabase.GUIDToAssetPath(guid);
                if (!path.EndsWith(".autotile.json")) continue;
                if (Build(path) != null) built++;
            }
            Debug.Log("Autotile Builder: built " + built + " Rule Tile(s).");
#else
            Debug.LogWarning("Autotile Builder: install the 2D Tilemap Extras package (com.unity.2d.tilemap.extras) to build Rule Tiles.");
#endif
        }

#if AUTOTILE_TILEMAP_EXTRAS
        const int This = 1;     // RuleTile.TilingRuleOutput.Neighbor.This
        const int NotThis = 2;  // RuleTile.TilingRuleOutput.Neighbor.NotThis

        public static RuleTile Build(string jsonPath)
        {
            var data = JsonUtility.FromJson<ExportData>(File.ReadAllText(jsonPath));
            if (data == null || data.tiles == null || data.tiles.Length == 0)
            {
                Debug.LogError("Autotile Builder: " + jsonPath + " is not an Autotile Builder export.");
                return null;
            }
            if (data.set == "wang16-corner")
            {
                Debug.LogWarning("Autotile Builder: " + jsonPath + " is a corner set. Rule Tiles match neighbouring cells, not corners, so no Rule Tile was made. The sprites are sliced; pick them with the lookup code (dual grid).");
                return null;
            }
            var dir = Path.GetDirectoryName(jsonPath).Replace('\\\\', '/');
            var pngPath = dir + "/" + data.image;
            var sprites = new Dictionary<string, Sprite>();
            foreach (var s in AssetDatabase.LoadAllAssetsAtPath(pngPath).OfType<Sprite>()) sprites[s.name] = s;
            var prefix = Path.GetFileNameWithoutExtension(data.image) + "_";
            bool blob = data.set == "blob47";

            var tile = ScriptableObject.CreateInstance<RuleTile>();
            foreach (var t in data.tiles)
            {
                Sprite sprite;
                if (!sprites.TryGetValue(prefix + t.id, out sprite))
                {
                    Debug.LogError("Autotile Builder: sprite " + prefix + t.id + " not found in " + pngPath + ". Copy the .png.meta file in with the PNG so it arrives sliced.");
                    Object.DestroyImmediate(tile);
                    return null;
                }
                var n = t.neighbours;
                var rule = new RuleTile.TilingRule();
                rule.m_Sprites = new[] { sprite };
                rule.m_NeighborPositions = new List<Vector3Int>();
                rule.m_Neighbors = new List<int>();
                // Unity's y axis points up: N is (0, 1).
                Add(rule, 0, 1, n.N);
                Add(rule, 1, 0, n.E);
                Add(rule, 0, -1, n.S);
                Add(rule, -1, 0, n.W);
                if (blob)
                {
                    // A corner only matters when both edges beside it are filled.
                    if (n.N == 1 && n.E == 1) Add(rule, 1, 1, n.NE);
                    if (n.S == 1 && n.E == 1) Add(rule, 1, -1, n.SE);
                    if (n.S == 1 && n.W == 1) Add(rule, -1, -1, n.SW);
                    if (n.N == 1 && n.W == 1) Add(rule, -1, 1, n.NW);
                }
                tile.m_TilingRules.Add(rule);
                if (n.N == 1 && n.E == 1 && n.S == 1 && n.W == 1 && (!blob || (n.NE == 1 && n.SE == 1 && n.SW == 1 && n.NW == 1)))
                    tile.m_DefaultSprite = sprite;
            }

            var assetPath = dir + "/" + data.name + " Rule Tile.asset";
            var existing = AssetDatabase.LoadAssetAtPath<RuleTile>(assetPath);
            if (existing != null)
            {
                EditorUtility.CopySerialized(tile, existing);
                Object.DestroyImmediate(tile);
                // The Rule Tile caches its neighbour positions; refresh them for the new rules.
                var refresh = typeof(RuleTile).GetMethod("UpdateNeighborPositions");
                if (refresh != null) refresh.Invoke(existing, null);
                EditorUtility.SetDirty(existing);
                tile = existing;
            }
            else AssetDatabase.CreateAsset(tile, assetPath);
            AssetDatabase.SaveAssets();
            return tile;
        }

        static void Add(RuleTile.TilingRule rule, int x, int y, int filled)
        {
            rule.m_NeighborPositions.Add(new Vector3Int(x, y, 0));
            rule.m_Neighbors.Add(filled == 1 ? This : NotThis);
        }
#endif
    }
}
`;

  function readme(info) {
    const set = R.SETS[info.setKey];
    return [
      `${info.name} — ${set.title} autotile set (${info.T} px tiles). Made with Mini-Toolkit Autotile Builder.`,
      '',
      `${info.name}.png    the tile sheet`,
      `${info.name}.json   tile positions, neighbour patterns and a lookup table (mask -> tile id)`,
      `${info.name}.tres   Godot 4 TileSet with a terrain set; the PNG is expected at ${info.godotPath}`,
      `${info.name}.tsx    Tiled tileset with a Wang set (keep it next to the PNG)`,
      'code/          lookup tables and a "which tile" function in C#, GDScript and JavaScript',
      'Unity/         copy what is inside into your Assets folder (merge folders, replace files)',
      '',
      'Godot: put the PNG and .tres in your project (edit the path in the .tres if the PNG lives elsewhere),',
      '  then paint with the terrain in the TileMap editor\'s Terrains tab.',
      'Tiled: open the .tsx, then paint with the Terrain Brush (Wang set).',
      'Unity: copy the "Autotile Builder" folder from Unity/ into Assets, merging it with the one from earlier',
      '  exports (the editor script is the same file every time). The PNG arrives sliced thanks to its .meta file.',
      info.setKey === 'corner'
        ? '  Rule Tiles match neighbouring cells, not corners, so corner sets come as sliced sprites plus the lookup code.'
        : '  Then Tools > Autotile Builder > Build Rule Tiles (needs the 2D Tilemap Extras package).',
      '',
      'Bits: ' + set.dirs.map((d) => `${d.key}=${d.bit}`).join(' '),
      '',
    ].join('\n');
  }

  // ---- Zip (stored, no compression: PNGs are already compressed) ---------------------------------
  const CRC = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(d) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    const now = new Date();
    const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const parts = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = U.utf8(f.name), data = f.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/zip' });
  }

  // Every file of an export. png: Uint8Array of the sheet PNG.
  function files(info, png) {
    const n = info.name;
    const js = json(info);
    const cls = U.pascal(n) + 'Autotile';
    let folder = (info.godotFolder || 'res://').trim();
    if (!folder.endsWith('/')) folder += '/';
    info = { ...info, godotPath: folder + n + '.png' };
    return {
      png: { name: `${n}.png`, data: png },
      json: { name: `${n}.json`, data: U.utf8(js) },
      godot: { name: `${n}.tres`, data: U.utf8(godot(info)) },
      tiled: { name: `${n}.tsx`, data: U.utf8(tiled(info)) },
      cs: { name: `code/${cls}.cs`, data: U.utf8(codeCS(info)) },
      gd: { name: `code/${n}_autotile.gd`, data: U.utf8(codeGD(info)) },
      js: { name: `code/${n}-autotile.js`, data: U.utf8(codeJS(info)) },
      // Every export lands in the same "Autotile Builder" folder: the editor script is shared (one copy,
      // overwritten by identical files), each set gets its own folder under Tile Sets.
      unity: [
        { name: `Unity/Autotile Builder/Tile Sets/${n}/${n}.png`, data: png },
        { name: `Unity/Autotile Builder/Tile Sets/${n}/${n}.png.meta`, data: U.utf8(unityMeta(info)) },
        { name: `Unity/Autotile Builder/Tile Sets/${n}/${n}.autotile.json`, data: U.utf8(js) },
        { name: 'Unity/Autotile Builder/Editor/AutotileRuleTileBuilder.cs', data: U.utf8(UNITY_SCRIPT) },
        { name: 'Unity/Autotile Builder/Editor/AutotileBuilder.Editor.asmdef', data: U.utf8(UNITY_ASMDEF) },
      ],
      readme: { name: 'README.txt', data: U.utf8(readme(info)) },
    };
  }

  return { json, godot, tiled, tiledGrid, codeJS, codeCS, codeGD, unityMeta, zip, crc32, files, SET_IDS, UNITY_SCRIPT };
})();
