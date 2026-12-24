/* Binary FBX 7.4 writer. Input: the result of PS.compile(). Output: Uint8Array.
 * Geometry is written in centimeters with UnitScaleFactor 1, Y up, so engines that
 * expect FBX defaults import it at the right size with no scale on the object. */
(function () {
'use strict';
const PS = globalThis.PS, CM = 100;

/* ---------- node tree ---------- */
const N = (name, props, kids) => ({ name, props: props || [], kids: kids || [] });
const I = v => ['I', v], L = v => ['L', v], D = v => ['D', v], Str = v => ['S', v], Raw = v => ['R', v], Dd = v => ['d', v], Ii = v => ['i', v];
const enc = new TextEncoder();
class Out {
  constructor() { this.b = new Uint8Array(1 << 16); this.v = new DataView(this.b.buffer); this.n = 0; }
  need(k) { if (this.n + k <= this.b.length) return; const c = new Uint8Array(Math.max(this.b.length * 2, this.n + k)); c.set(this.b); this.b = c; this.v = new DataView(c.buffer); }
  u8(x) { this.need(1); this.b[this.n++] = x; } u32(x) { this.need(4); this.v.setUint32(this.n, x, true); this.n += 4; } i32(x) { this.need(4); this.v.setInt32(this.n, x, true); this.n += 4; }
  i64(x) { this.need(8); this.v.setBigInt64(this.n, BigInt(x), true); this.n += 8; } f64(x) { this.need(8); this.v.setFloat64(this.n, x, true); this.n += 8; }
  raw(a) { this.need(a.length); this.b.set(a, this.n); this.n += a.length; } zero(k) { this.need(k); this.b.fill(0, this.n, this.n + k); this.n += k; }
  prop([t, v]) {
    this.u8(t.charCodeAt(0));
    if (t === 'I') this.i32(v); else if (t === 'L') this.i64(v); else if (t === 'D') this.f64(v);
    else if (t === 'S') { const a = enc.encode(v); this.u32(a.length); this.raw(a); } else if (t === 'R') { this.u32(v.length); this.raw(v); }
    else { this.u32(v.length); this.u32(0); this.u32(v.length * (t === 'd' ? 8 : 4)); if (t === 'd') for (const x of v) this.f64(x); else for (const x of v) this.i32(x); }
  }
  node(o) {
    const at = this.n; this.zero(12); const nm = enc.encode(o.name); this.u8(nm.length); this.raw(nm);
    const p0 = this.n; o.props.forEach(p => this.prop(p)); const pl = this.n - p0;
    if (o.kids.length || !o.props.length) { o.kids.forEach(k => this.node(k)); this.zero(13); }
    this.v.setUint32(at, this.n, true); this.v.setUint32(at + 4, o.props.length, true); this.v.setUint32(at + 8, pl, true);
  }
}
const P70 = list => N('Properties70', [], list.map(([name, type, sub, flag, ...v]) => N('P', [Str(name), Str(type), Str(sub), Str(flag), ...v])));
const col = (name, c) => [name, 'Color', '', 'A', D(c[0]), D(c[1]), D(c[2])];
const num = (name, v) => [name, 'Number', '', 'A', D(v)];
const vec = (name, v) => [name, name, '', 'A', D(v[0]), D(v[1]), D(v[2])];
const full = (name, cls) => name + '\u0000\u0001' + cls;
const HEAD = [0x28, 0xb3, 0x2a, 0xeb, 0xb6, 0x24, 0xcc, 0xc2, 0xbf, 0xc8, 0xb0, 0x2a, 0xa9, 0x2b, 0xfc, 0xf1];
const FOOT = [0xfa, 0xbc, 0xab, 0x09, 0xd0, 0xc8, 0xd4, 0x66, 0xb1, 0x76, 0xfb, 0x83, 0x1c, 0xf7, 0x26, 0x7e];
const TAIL = [0xf8, 0x5a, 0x8c, 0x6a, 0xde, 0xf5, 0xd9, 0x7e, 0xec, 0xe9, 0x0c, 0xe3, 0x75, 0x8f, 0x29, 0x0b];

PS.writeFBX = (model, opt) => {
  const { root, materials, colors } = model, quads = !!(opt && opt.quads);
  // Programs disagree on how plain FBX color numbers are read, so the caller names the target.
  const space = { unity: ['srgb', 'linear'], unreal: ['linear', 'linear'], blender: ['linear', 'srgb'] }[(opt && opt.target) || 'unity'];
  const code = k => c => c.map(x => space[k] === 'srgb' ? PS.toSrgb(PS.clamp(x, 0, 1)) : PS.clamp(x, 0, 1)), matCol = code(0), vertCol = code(1);
  let uid = 1000000; const id = () => ++uid, objects = [], links = [], link = (a, b) => links.push(N('C', [Str('OO'), L(a), L(b)]));
  const names = Object.keys(materials), mid = {};

  const geometry = (n, order) => {
    const V = [], key = new Map(), poly = [], nor = [], cIdx = [], cVal = [], cKey = new Map(), mat = [];
    for (const f of n.faces) {
      const v = f.p.map(p => { const k = (f.g || 0) + '|' + p.map(x => Math.round(x * 1e5)).join(); let i = key.get(k); if (i == null) { i = V.length / 3; key.set(k, i); V.push(p[0] * CM, p[1] * CM, p[2] * CM); } return i; });
      const local = f.p.map((_, i) => i), list = quads && f.p.length === 4 && flat(f.p) ? [local] : PS.triangulate(f.p, local);
      for (const t of list) {
        const u = t.map(i => v[i]); if (new Set(u).size < u.length) continue;
        t.forEach((i, j) => {
          poly.push(j === t.length - 1 ? -u[j] - 1 : u[j]); nor.push(...f.n[i]);
          if (colors) { const c = f.c ? vertCol(f.c[i]) : [1, 1, 1], k = c.map(x => Math.round(x * 4095)).join(); let q = cKey.get(k); if (q == null) { q = cVal.length / 4; cKey.set(k, q); cVal.push(c[0], c[1], c[2], 1); } cIdx.push(q); }
        });
        mat.push(order.indexOf(f.s));
      }
    }
    const layer = [N('LayerElement', [], [N('Type', [Str('LayerElementNormal')]), N('TypedIndex', [I(0)])])], kids = [
      N('Properties70'), N('GeometryVersion', [I(124)]), N('Vertices', [Dd(V)]), N('PolygonVertexIndex', [Ii(poly)]),
      N('LayerElementNormal', [I(0)], [N('Version', [I(101)]), N('Name', [Str('')]), N('MappingInformationType', [Str('ByPolygonVertex')]), N('ReferenceInformationType', [Str('Direct')]), N('Normals', [Dd(nor)])]),
      N('LayerElementSmoothing', [I(0)], [N('Version', [I(102)]), N('Name', [Str('')]), N('MappingInformationType', [Str('ByPolygon')]), N('ReferenceInformationType', [Str('Direct')]), N('Smoothing', [Ii(mat.map(() => 1))])])
    ];
    if (colors) kids.push(N('LayerElementColor', [I(0)], [N('Version', [I(101)]), N('Name', [Str('Col')]), N('MappingInformationType', [Str('ByPolygonVertex')]), N('ReferenceInformationType', [Str('IndexToDirect')]), N('Colors', [Dd(cVal)]), N('ColorIndex', [Ii(cIdx)])]));
    kids.push(N('LayerElementMaterial', [I(0)], [N('Version', [I(101)]), N('Name', [Str('')]), N('MappingInformationType', [Str('ByPolygon')]), N('ReferenceInformationType', [Str('IndexToDirect')]), N('Materials', [Ii(mat)])]));
    const el = t => N('LayerElement', [], [N('Type', [Str(t)]), N('TypedIndex', [I(0)])]);
    layer.push(el('LayerElementSmoothing')); if (colors) layer.push(el('LayerElementColor')); layer.push(el('LayerElementMaterial'));
    kids.push(N('Layer', [I(0)], [N('Version', [I(100)]), ...layer]));
    return kids;
  };
  const flat = p => { const n = PS.norm(PS.cross(PS.sub(p[1], p[0]), PS.sub(p[2], p[0]))); return Math.abs(PS.dot(n, PS.sub(p[3], p[0]))) < 1e-4; };

  let models = 0, geos = 0;
  const walk = (n, parent) => {
    const m = id(), order = names.filter(s => n.faces.some(f => f.s === s)), mesh = n.faces.length > 0; models++;
    const props = [['RotationActive', 'bool', '', '', I(1)], ['InheritType', 'enum', '', '', I(1)], ['ScalingMax', 'Vector3D', 'Vector', '', D(0), D(0), D(0)], ['DefaultAttributeIndex', 'int', 'Integer', '', I(0)],
      vec('Lcl Translation', n.at.map(x => x * CM)), vec('Lcl Rotation', n.rot), vec('Lcl Scaling', [1, 1, 1])];
    objects.push(N('Model', [L(m), Str(full(n.name, 'Model')), Str(mesh ? 'Mesh' : 'Null')], [N('Version', [I(232)]), P70(props), N('Shading', [['C', 1]]), N('Culling', [Str('CullingOff')])]));
    link(m, parent);
    if (mesh) { const g = id(); geos++; objects.push(N('Geometry', [L(g), Str(full(n.name, 'Geometry')), Str('Mesh')], geometry(n, order))); link(g, m); order.forEach(s => { if (!mid[s]) mid[s] = id(); link(mid[s], m); }); }
    n.kids.forEach(k => walk(k, m));
  };
  walk(root, 0);
  names.forEach(s => {
    if (!mid[s]) return; const m = materials[s], c = matCol(m.base), g = m.glow ? matCol(m.glow) : [0, 0, 0], spec = 0.5 * (1 - m.rough), shine = Math.pow((1 - m.rough) * 10, 2);
    objects.push(N('Material', [L(mid[s]), Str(full(m.name, 'Material')), Str('')], [N('Version', [I(102)]), N('ShadingModel', [Str('phong')]), N('MultiLayer', [I(0)]), P70([
      col('DiffuseColor', c), num('DiffuseFactor', 1), col('AmbientColor', [0.05, 0.05, 0.05]), num('AmbientFactor', 0), col('EmissiveColor', g), num('EmissiveFactor', m.glow ? 1 : 0),
      col('SpecularColor', [1, 1, 1]), num('SpecularFactor', spec), num('Shininess', shine), num('ShininessExponent', shine), col('ReflectionColor', [1, 1, 1]), num('ReflectionFactor', m.metal), num('TransparencyFactor', 0), num('Opacity', 1)])]));
  });
  const matCount = Object.keys(mid).length, d = new Date(), defs = (t, n, tpl, props) => N('ObjectType', [Str(t)], [N('Count', [I(n)]), ...(tpl ? [N('PropertyTemplate', [Str(tpl)], [P70(props)])] : [])]);
  const stamp = N('CreationTimeStamp', [], [N('Version', [I(1000)]), N('Year', [I(d.getFullYear())]), N('Month', [I(d.getMonth() + 1)]), N('Day', [I(d.getDate())]), N('Hour', [I(d.getHours())]), N('Minute', [I(d.getMinutes())]), N('Second', [I(d.getSeconds())]), N('Millisecond', [I(0)])]);
  const doc = id(), app = (k, v) => [k, 'KString', '', '', Str(v)];
  const tree = [
    N('FBXHeaderExtension', [], [N('FBXHeaderVersion', [I(1003)]), N('FBXVersion', [I(7400)]), N('EncryptionType', [I(0)]), stamp, N('Creator', [Str('Propsmith')]),
      N('SceneInfo', [Str(full('GlobalInfo', 'SceneInfo')), Str('UserData')], [N('Type', [Str('UserData')]), N('Version', [I(100)]), N('MetaData', [], [N('Version', [I(100)]), ...['Title', 'Subject', 'Author', 'Keywords', 'Revision', 'Comment'].map(k => N(k, [Str(k === 'Title' ? root.name : '')]))]),
        P70([['DocumentUrl', 'KString', 'Url', '', Str('/' + root.name + '.fbx')], ['SrcDocumentUrl', 'KString', 'Url', '', Str('/' + root.name + '.fbx')], ['Original', 'Compound', '', ''], app('Original|ApplicationVendor', 'Propsmith'), app('Original|ApplicationName', 'Propsmith'), app('Original|ApplicationVersion', '1.0'), ['LastSaved', 'Compound', '', ''], app('LastSaved|ApplicationVendor', 'Propsmith'), app('LastSaved|ApplicationName', 'Propsmith'), app('LastSaved|ApplicationVersion', '1.0')])])]),
    N('FileId', [Raw(new Uint8Array(HEAD))]), N('CreationTime', [Str('1970-01-01 10:00:00:000')]), N('Creator', [Str('Propsmith')]),
    N('GlobalSettings', [], [N('Version', [I(1000)]), P70([
      ['UpAxis', 'int', 'Integer', '', I(1)], ['UpAxisSign', 'int', 'Integer', '', I(1)], ['FrontAxis', 'int', 'Integer', '', I(2)], ['FrontAxisSign', 'int', 'Integer', '', I(1)], ['CoordAxis', 'int', 'Integer', '', I(0)], ['CoordAxisSign', 'int', 'Integer', '', I(1)], ['OriginalUpAxis', 'int', 'Integer', '', I(-1)], ['OriginalUpAxisSign', 'int', 'Integer', '', I(1)],
      ['UnitScaleFactor', 'double', 'Number', '', D(1)], ['OriginalUnitScaleFactor', 'double', 'Number', '', D(1)], ['AmbientColor', 'ColorRGB', 'Color', '', D(0), D(0), D(0)], ['DefaultCamera', 'KString', '', '', Str('Producer Perspective')], ['TimeMode', 'enum', '', '', I(11)], ['TimeSpanStart', 'KTime', 'Time', '', L(0)], ['TimeSpanStop', 'KTime', 'Time', '', L(46186158000)], ['CustomFrameRate', 'double', 'Number', '', D(24)]])]),
    N('Documents', [], [N('Count', [I(1)]), N('Document', [L(doc), Str('Scene'), Str('Scene')], [P70([['SourceObject', 'object', '', ''], ['ActiveAnimStackName', 'KString', '', '', Str('')]]), N('RootNode', [L(0)])])]),
    N('References'),
    N('Definitions', [], [N('Version', [I(100)]), N('Count', [I(1 + models + geos + matCount)]), defs('GlobalSettings', 1),
      defs('Model', models, 'FbxNode', [['QuaternionInterpolate', 'enum', '', '', I(0)], vec('Lcl Translation', [0, 0, 0]), vec('Lcl Rotation', [0, 0, 0]), vec('Lcl Scaling', [1, 1, 1]), ['Visibility', 'Visibility', '', 'A', D(1)], ['RotationOrder', 'enum', '', '', I(0)]]),
      defs('Geometry', geos, 'FbxMesh', [['Color', 'ColorRGB', 'Color', '', D(0.8), D(0.8), D(0.8)], ['BBoxMin', 'Vector3D', 'Vector', '', D(0), D(0), D(0)], ['BBoxMax', 'Vector3D', 'Vector', '', D(0), D(0), D(0)]]),
      defs('Material', matCount, 'FbxSurfacePhong', [['ShadingModel', 'KString', '', '', Str('Phong')], ['MultiLayer', 'bool', '', '', I(0)], col('DiffuseColor', [0.8, 0.8, 0.8]), num('DiffuseFactor', 1), col('EmissiveColor', [0, 0, 0]), num('EmissiveFactor', 0)])]),
    N('Objects', [], objects), N('Connections', [], links), N('Takes', [], [N('Current', [Str('')])])
  ];
  const o = new Out(); o.raw(enc.encode('Kaydara FBX Binary  ')); o.raw([0, 0x1a, 0]); o.u32(7400);
  tree.forEach(n => o.node(n)); o.zero(13);
  o.raw(FOOT); o.zero(4); o.zero(16 - o.n % 16); o.u32(7400); o.zero(120); o.raw(TAIL);
  return o.b.slice(0, o.n);
};
/* Single-byte boolean property */
const base = Out.prototype.prop; Out.prototype.prop = function (p) { if (p[0] === 'C') { this.u8(67); this.u8(p[1] ? 1 : 0); } else base.call(this, p); };
})();
