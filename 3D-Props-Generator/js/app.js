/* Propsmith interface: state, controls, library thumbnails, export. */
(function () {
'use strict';
const PS = globalThis.PS, $ = id => document.getElementById(id), KEY = 'propsmith-1';
const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); for (const k of kids) if (k != null) e.append(k); return e; };
const defOf = id => PS.props.find(p => p.id === id) || PS.props[0];
const fresh = d => Object.assign({ id: d.id, name: d.id, seed: 1 }, PS.defaults(d), { style: Object.assign({}, PS.STYLE, d.style) }, d.rev ? { rev: d.rev } : null);
/* Merges saved settings into defaults, so old saves survive new parameters. Wonk and wear are fixed per prop, never loaded. */
const revive = s => { const d = PS.props.find(p => p.id === (s && s.id)); if (!d) return null; const f = fresh(d); if ((s.rev || 0) !== (d.rev || 0)) return f; f.seed = +s.seed || 1; for (const k of ['params', 'colors', 'style']) for (const q in f[k]) if (q !== 'wonk' && q !== 'wear' && s[k] && typeof s[k][q] === typeof f[k][q]) f[k][q] = s[k][q]; return f; };

const OUT = { format: 'glb', color: 'both', pivot: 'base', split: true, collision: false, quads: false, target: 'unity', what: 'one' };
let saved = {}, out = Object.assign({}, OUT), S = null; const folded = new Set();
try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d) { for (const k in d.props) { const r = revive(d.props[k]); if (r) saved[k] = r; } for (const k in OUT) if (d.out && typeof d.out[k] === typeof OUT[k]) out[k] = d.out[k]; S = saved[d.id] || null; if (Array.isArray(d.folded)) d.folded.forEach(c => PS.cats.includes(c) && folded.add(c)); } } catch (e) { /* storage blocked */ }
S = S || saved.crate || fresh(defOf('crate'));
const store = () => { saved[S.id] = S; try { localStorage.setItem(KEY, JSON.stringify({ id: S.id, props: saved, out, folded: [...folded] })); } catch (e) { /* storage blocked */ } };

/* ---------- history ---------- */
const past = [], future = []; let last = JSON.stringify(S);
const commit = () => { const n = JSON.stringify(S); if (n === last) return; past.push(last); if (past.length > 200) past.shift(); future.length = 0; last = n; store(); marks(); };
const jump = (from, to) => { if (!from.length) return; to.push(last); last = from.pop(); const was = S.id; S = JSON.parse(last); saved[S.id] = S; if (was !== S.id) folded.delete(defOf(S.id).cat); store(); refresh(was !== S.id); marks(); };
const marks = () => { $('undo').disabled = !past.length; $('redo').disabled = !future.length; };

/* ---------- viewer ---------- */
const canvas = $('view'); let view = null, model = null, spin = false, queued = false, moving = false;
try { view = new PS.Viewer(canvas); } catch (e) { $('stage').append(el('p', { textContent: 'This browser cannot open WebGL 2, so there is no preview. Export still works.', style: 'position:absolute;inset:0;display:grid;place-items:center;color:#fff;padding:20% 24px;text-align:center' })); }
const draw = () => { if (!queued && view) { queued = true; requestAnimationFrame(tick); } };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const tick = () => { queued = false; if (spin) view.goal.yaw += 0.008; moving = view.step(); if (calm.matches && !spin) { view.cam = JSON.parse(JSON.stringify(view.goal)); } view.render(); if (moving || spin) draw(); };
const rgb = () => getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(x => x / 255);
const probe = el('i', { hidden: true }); document.body.append(probe);
const theme = () => { if (!view) return; probe.style.color = 'var(--booth)'; const a = rgb(); probe.style.color = 'var(--booth2)'; const b = rgb(); view.o.bg = [a, b]; view.o.ink = b.map(x => x * 0.16); draw(); };
new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
const ro = new ResizeObserver(() => { const r = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2); const w = Math.round(r.width * k), h = Math.round(r.height * k); if (!w || !h || (canvas.width === w && canvas.height === h)) return; canvas.width = w; canvas.height = h; if (view) { if (!view.sized) { view.sized = true; view.frame(true, 1.22); } view.render(); } }); ro.observe(canvas);

const options = () => ({ color: out.color, pivot: out.pivot, split: out.split, collision: out.collision });
const rebuild = fit => {
  const def = defOf(S.id);
  try { model = PS.build(def, S); } catch (e) { console.error(e); toast('These settings could not be built. Try undo.'); return; }
  const c = PS.compile(model, { color: out.color, collision: out.collision }), n = view ? view.setModel(c, model) : { tris: model.tris, verts: 0 };
  if (view) { view.o.hull = out.collision; if (fit) view.frame(false, 1.22); draw(); }
  const m = x => (x >= 10 ? x.toFixed(1) : x.toFixed(2)), k = Object.keys(c.materials).filter(x => x !== '_collision').length;
  $('name').textContent = def.name; $('tris').textContent = n.tris.toLocaleString('en'); $('verts').textContent = n.verts.toLocaleString('en');
  $('size').textContent = [0, 1, 2].map(i => m(model.hi[i] - model.lo[i])).join(' × ') + ' m'; $('mats').textContent = k + (k === 1 ? ' material' : ' materials');
  limits();
};
let pending = 0; const later = () => { if (!pending) pending = requestAnimationFrame(() => { pending = 0; rebuild(); }); };

/* Orbit controls */
{
  const pts = new Map(); let pinch = 0;
  const pan = (dx, dy) => { const g = view.goal, k = g.dist * Math.tan(view.fov / 2) * 2 / canvas.clientHeight, c = Math.cos(g.yaw), s = Math.sin(g.yaw), sp = Math.sin(g.pitch); g.t = [g.t[0] - dx * k * c - dy * k * s * sp, g.t[1] + dy * k * Math.cos(g.pitch), g.t[2] + dx * k * s - dy * k * c * sp]; };
  const zoom = f => { const g = view.goal; g.dist = PS.clamp(g.dist * f, 0.15, 400); draw(); };
  if (view) {
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; });
    canvas.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size > 1) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; pan(dx / 2, dy / 2); }
      else if (e.buttons & 6 || e.shiftKey) pan(dx, dy); else { view.goal.yaw -= dx * 0.008; view.goal.pitch = PS.clamp(view.goal.pitch + dy * 0.008, -1.5, 1.55); }
      draw();
    });
    for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { pts.delete(e.pointerId); pinch = 0; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(PS.clamp(e.deltaY * (e.deltaMode ? 20 : 1), -120, 120) * 0.0015)); }, { passive: false });
    canvas.addEventListener('contextmenu', e => e.preventDefault()); canvas.addEventListener('dblclick', () => { view.frame(false, 1.22); draw(); });
    canvas.addEventListener('keydown', e => { const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.12], ArrowDown: [0, -0.12] }[e.key]; if (k) { view.goal.yaw += k[0]; view.goal.pitch = PS.clamp(view.goal.pitch + k[1], -1.5, 1.55); draw(); e.preventDefault(); } if (e.key === '+' || e.key === '=') zoom(0.88); if (e.key === '-') zoom(1.14); });
  }
}

/* ---------- controls ---------- */
const fmt = (v, p) => { const d = (String(p.step).split('.')[1] || '').length; return (+v).toFixed(d); };
const range = (p, get, set) => {
  const id = 'c-' + p.id, r = el('input', { type: 'range', id, min: p.min, max: p.max, step: p.step }), n = el('input', { type: 'number', id: id + '-n', min: p.min, max: p.max, step: p.step });
  n.setAttribute('aria-label', p.label + ' value');
  const show = () => { const v = get(); r.value = v; n.value = fmt(v, p); r.style.setProperty('--p', (v - p.min) / (p.max - p.min) * 100 + '%'); };
  r.oninput = () => { set(+r.value); show(); later(); }; r.onchange = commit; r.ondblclick = () => { set(p.def); show(); later(); commit(); };
  n.onchange = () => { if (n.value !== '') set(PS.clamp(+n.value, p.min, p.max)); show(); later(); commit(); }; show();
  return el('div', { className: 'row' }, el('label', { htmlFor: id, textContent: p.label }), el('div', { className: 'num' }, n, p.unit ? el('span', { textContent: p.unit }) : null), r);
};
const toggle = (id, label, get, set) => { const c = el('input', { type: 'checkbox', id: 'c-' + id, className: 'switch', checked: get() }); c.setAttribute('role', 'switch'); c.onchange = () => set(c.checked); return el('div', { className: 'row' }, el('label', { htmlFor: c.id, textContent: label }), c); };
const pick = (id, label, opts, get, set) => { const s = el('select', { id: 'c-' + id }, ...Object.entries(opts).map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = get(); s.onchange = () => set(s.value); return el('div', { className: 'row' }, el('label', { htmlFor: s.id, textContent: label }), s); };
const seg = (host, name, opts, get, set) => { host.replaceChildren(...Object.entries(opts).map(([v, t]) => { const i = el('input', { type: 'radio', name, value: v, id: name + '-' + v, checked: String(get()) === v }); i.onchange = () => set(v); return el('label', {}, i, el('span', { textContent: t })); })); return host; };

/* After a select with looks changed: settings still at the old defaults move to the new ones, and a color mood is kept. */
const retune = (d, was) => {
  const to = PS.defaults(d, S.params), slots = Object.keys(d.colors), f = Object.values(MOODS).find(m => slots.every(s => S.colors[s] === m(was.colors[s])));
  for (const s of slots) if (f) S.colors[s] = f(to.colors[s]); else if (S.colors[s] === was.colors[s]) S.colors[s] = to.colors[s];
  for (const k in to.params) if (S.params[k] === was.params[k]) S.params[k] = to.params[k];
};
const pShape = () => {
  const d = defOf(S.id), rows = d.params.map(p => {
    const get = () => S.params[p.id], set = v => { S.params[p.id] = v; sync(); }; // a slider may show or hide other controls
    if (p.type === 'range') return range(d.looks ? Object.assign({}, p, { def: PS.defaults(d, S.params).params[p.id] }) : p, get, set); const now = v => { const look = d.looks && d.looks[p.id], was = look && PS.defaults(d, S.params); set(v); if (look) retune(d, was); rebuild(p.id === 'plan' || !!look); if (look) { pShape(); pColor(); $('c-' + p.id).focus(); } else sync(); commit(); };
    return p.type === 'bool' ? toggle(p.id, p.label, get, now) : pick(p.id, p.label, p.opts, get, now);
  });
  const sync = () => d.params.forEach((p, i) => { if (p.when) rows[i].hidden = !p.when(S.params); }); sync();
  const at = d.params.findIndex(p => p.id === 'arc'); if (at >= 0) rows[at].append(el('p', { className: 'hint full', id: 'arc-note', hidden: true }));
  const base = Object.assign({}, PS.STYLE, d.style), keys = ['detail', 'soft', 'chips', 'cracks', 'cull'];
  $('p-shape').replaceChildren(...rows,
    el('div', { className: 'group', textContent: 'Detail level' }), seg(el('div', { className: 'seg' }), 'detail', { 0: 'Low', 1: 'Medium', 2: 'High' }, () => S.style.detail, v => { S.style.detail = +v; rebuild(); commit(); }),
    el('div', { className: 'group', textContent: 'Mesh' }), ...styleRows(MESH, base),
    el('button', { className: 'plain', textContent: 'Use this mesh on every prop', onclick: () => spread(keys.filter(k => !ONLY[k] || model[ONLY[k]]), 'Detail level and mesh') }),
    el('button', { className: 'plain', textContent: 'Reset shape', onclick: () => { const was = PS.defaults(d, S.params); S.params = fresh(d).params; retune(d, was); for (const k of keys) S.style[k] = base[k]; rebuild(true); pShape(); pColor(); commit(); } })); limits();
};

const SHADE = [['grad', 'Ground shade', 0, 1, 0.05], ['tint', 'Part variation', 0, 1, 0.05], ['edge', 'Edge highlight', 0, 1, 0.05]];
const DEF = [['bend', 'Bend', -120, 120, 1, '°'], ['bendDir', 'Bend direction', 0, 360, 5, '°'], ['twist', 'Twist', -90, 90, 1, '°'], ['taper', 'Taper', -0.4, 0.4, 0.01], ['bulge', 'Bulge', -0.35, 0.35, 0.01]];
const MESH = [['soft', 'Edge softness', 0, 2, 0.05], ['chips', 'Chips'], ['cracks', 'Cracks'], ['cull', 'Remove hidden faces']];
/* Per deform axis: a hint, and the names of the spots a bend can leave in place. Along y the choice is kept apart, as it starts at the bottom. */
const AXIS = { x: ['Along the width. Bend direction 0° is up.', { left: 'Left', center: 'Center', right: 'Right' }], y: ['Along the height. Bend direction 0° is to the front.', { left: 'Bottom', center: 'Center', right: 'Top' }], z: ['Along the depth. Bend direction 0° is up.', { left: 'Back', center: 'Center', right: 'Front' }] };
/* Switches that only show on props that can use them, with the flag the built model reports. */
const ONLY = { chips: 'canChip', cracks: 'canCrack' };
/* Rows for settings kept in S.style: a slider when the entry has a range, otherwise a switch. */
const styleRows = (list, base) => list.map(([id, label, min, max, step, unit]) => min == null ? toggle('s-' + id, label, () => S.style[id], v => { S.style[id] = v; rebuild(); commit(); })
  : range({ id: 's-' + id, label, min, max, step, unit, def: base[id] }, () => S.style[id], v => { S.style[id] = v; }));
/* Copies some of this prop's settings to every other prop. */
const spread = (keys, what) => { for (const d of PS.props) { const s = saved[d.id] = saved[d.id] || fresh(d); if (s !== S) for (const k of keys) s.style[k] = S.style[k]; } store(); toast(what + ' applied to all ' + PS.props.length + ' props'); };
const pDeform = () => {
  const base = Object.assign({}, PS.STYLE, defOf(S.id).style);
  const kids = DEF.map(([id, label, min, max, step, unit]) => range({ id: 's-' + id, label, min, max, step, unit, def: base[id] }, () => S.style[id], v => { S.style[id] = v; }));
  kids.splice(2, 0, el('p', { className: 'hint', id: 'bend-note', hidden: true }));
  const [hint, spots] = AXIS[S.style.axis], key = S.style.axis === 'y' ? 'bendPivotY' : 'bendPivot', group = label => { const g = el('div', { className: 'seg' }); g.setAttribute('role', 'radiogroup'); g.setAttribute('aria-label', label); return g; };
  kids.splice(3, 0, el('div', { className: 'row' }, el('span', { textContent: 'Bend pivot' }), seg(group('Bend pivot'), 'bend-pivot', spots, () => S.style[key], v => { S.style[key] = v; rebuild(); commit(); })));
  kids.unshift(el('div', { className: 'group', textContent: 'Axis' }), seg(group('Axis'), 'deform-axis', { x: 'X', y: 'Y', z: 'Z' }, () => S.style.axis, v => { S.style.axis = v; rebuild(); pDeform(); limits(); $('deform-axis-' + v).focus(); commit(); }), el('p', { className: 'hint', textContent: hint }));
  kids.push(el('button', { className: 'plain', textContent: 'Reset deform', onclick: () => { for (const k of ['axis', 'bendPivot', 'bendPivotY']) S.style[k] = base[k]; for (const d of DEF) S.style[d[0]] = base[d[0]]; rebuild(); pDeform(); limits(); commit(); } }));
  $('p-deform').replaceChildren(...kids);
};
/* Notes under sliders whose value is held back by the prop's proportions. */
const limits = () => { if (!model) return; for (const k in ONLY) { const c = $('c-s-' + k); if (c) c.closest('.row').hidden = !model[ONLY[k]]; } for (const [id, v, why] of [['bend-note', model.bendLimit, 'This prop is too thick to bend further in this direction.'], ['arc-note', model.arcLimit, 'Make it longer or thinner to curve it further.']]) { const n = $(id); if (n) { n.hidden = !v; n.textContent = 'Held at ' + Math.floor(v) + '°. ' + why; } } };

/* Color moods work on the prop's original palette */
const hsl = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (!d) return [0, 0, l]; return [(mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6, d / (l > 0.5 ? 2 - mx - mn : mx + mn), l]; };
const hex = ([h, s, l]) => { h = (h % 1 + 1) % 1; s = PS.clamp(s, 0, 1); l = PS.clamp(l, 0, 1); const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(PS.lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0')).join('');
const MOODS = { Original: c => c, Vivid: c => { const q = hsl(c); return hex([q[0], q[1] * 1.45, q[2] * 1.03]); }, Faded: c => { const q = hsl(c); return mix(hex([q[0], q[1] * 0.45, q[2]]), '#cfc6b4', 0.25); }, Rusted: c => { const q = hsl(c); return mix(hex([q[0], q[1] * 0.7, q[2] * 0.85]), '#8a4a25', 0.42); }, Frosted: c => { const q = hsl(c); return mix(hex([q[0], q[1] * 0.6, q[2]]), '#bfe0f2', 0.42); }, Night: c => { const q = hsl(c); return mix(hex([q[0], q[1] * 0.8, q[2] * 0.62]), '#1f2a5c', 0.36); } };
const pColor = () => {
  const d = defOf(S.id), slots = Object.keys(d.colors), own = PS.defaults(d, S.params).colors, kids = [el('div', { className: 'group', textContent: 'Mood' })];
  kids.push(el('div', { className: 'moods' }, ...Object.entries(MOODS).map(([n, f]) => el('button', { onclick: () => { for (const s of slots) S.colors[s] = f(own[s]); rebuild(); pColor(); commit(); } }, el('i', {}, ...slots.filter(s => !d.shows || d.shows(s, S.params)).slice(0, 5).map(s => { const b = el('b'); b.style.background = f(own[s]); return b; })), n))));
  kids.push(el('button', { className: 'plain', style: 'margin:0 0 6px', textContent: 'Shift all hues at random', onclick: () => { const t = 0.12 + Math.random() * 0.76; for (const s of slots) { const q = hsl(S.colors[s]); S.colors[s] = hex([q[0] + t, q[1], q[2]]); } rebuild(); pColor(); commit(); } }), el('div', { className: 'group', textContent: 'Parts' }));
  for (const s of slots) { if (d.shows && !d.shows(s, S.params)) continue; const code = el('code', { textContent: S.colors[s] }), i = el('input', { type: 'color', id: 'col-' + s, value: S.colors[s] }); i.oninput = () => { S.colors[s] = i.value; code.textContent = i.value; later(); }; i.onchange = commit; kids.push(el('div', { className: 'swatch' }, i, el('label', { htmlFor: i.id, textContent: d.colors[s][0] }), code)); }
  const base = Object.assign({}, PS.STYLE, d.style), keys = SHADE.map(q => q[0]);
  kids.push(el('div', { className: 'group', textContent: 'Vertex shading' })); if (out.color === 'materials') kids.push(el('p', { className: 'hint', textContent: 'Off while Export is set to materials only.' }));
  for (const [id, label, min, max, step] of SHADE) kids.push(range({ id: 's-' + id, label, min, max, step, def: base[id] }, () => S.style[id], v => { S.style[id] = v; }));
  kids.push(el('button', { className: 'plain', textContent: 'Use this shading on every prop', onclick: () => spread(keys, 'Shading') }),
    el('button', { className: 'plain', textContent: 'Reset colors', onclick: () => { S.colors = PS.defaults(d, S.params).colors; for (const k of keys) S.style[k] = base[k]; rebuild(); pColor(); commit(); } }));
  $('p-color').replaceChildren(...kids);
};

const HINT = { both: 'One material per part color. Shading and variation are in the vertex colors, multiplied on top. In glTF this shows by itself; in FBX your shader has to read vertex colors.', vertex: 'All color is in the vertices with one white material, so the prop draws in one call. Glowing parts keep a material of their own.', materials: 'Flat material colors and no vertex colors. Works in every program without a special shader.' };
const pExport = () => {
  const up = (k, v) => { out[k] = v; store(); rebuild(); pExport(); foot(); if (k === 'color') pColor(); }, kids = [], G = t => kids.push(el('div', { className: 'group', textContent: t }));
  G('Colors'); kids.push(pick('x-color', 'Color in', { both: 'Materials + vertices', vertex: 'Vertices only', materials: 'Materials only' }, () => out.color, v => up('color', v)), el('p', { className: 'hint', textContent: HINT[out.color] }));
  G('Structure'); kids.push(pick('x-pivot', 'Pivot', { base: 'Bottom center', center: 'Center' }, () => out.pivot, v => up('pivot', v)), toggle('x-split', 'Moving parts as separate objects', () => out.split, v => up('split', v)), toggle('x-col', 'Add collision hull (UCX_)', () => out.collision, v => up('collision', v)));
  if (out.format === 'fbx') { G('FBX'); kids.push(pick('x-target', 'Color values for', { unity: 'Unity', unreal: 'Unreal', blender: 'Blender' }, () => out.target, v => up('target', v)), toggle('x-quads', 'Keep quads', () => out.quads, v => up('quads', v))); }
  G('Files'); kids.push(pick('x-what', 'Export', { one: 'This prop', v5: '5 variations', v10: '10 variations', all: 'All ' + PS.props.length + ' props' }, () => out.what, v => up('what', v)));
  if (view) kids.push(el('button', { className: 'plain', textContent: 'Save preview as PNG', onclick: savePNG }));
  $('p-export').replaceChildren(...kids);
};

/* ---------- export ---------- */
const hosted = !!(window.claude && window.claude.use); let downloads = null; if (hosted) window.claude.use('downloads').then(d => { downloads = d; foot(); }, () => {});
const make = (s, name) => { const c = PS.compile(PS.build(defOf(s.id), Object.assign({}, s, { name })), options()); return { name: name + '.' + out.format, data: out.format === 'glb' ? PS.writeGLB(c) : PS.writeFBX(c, { quads: out.quads, target: out.target }) }; };
const save = async (name, data, type) => {
  if (hosted) {
    downloads = downloads || await window.claude.use('downloads'); if (!downloads) { toast('Saving is not available in this view. The source version saves files directly.'); return false; }
    try { await downloads.save({ filename: name, data }); return true; } catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled' : 'The file could not be saved here. Try again, or use the source version.'); return false; }
  }
  const u = URL.createObjectURL(new Blob([data], { type: type || 'application/octet-stream' })), a = el('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); return true;
};
const pause = () => new Promise(r => setTimeout(r));
const run = async () => {
  const b = $('export'); b.disabled = true;
  try {
    let files = [], pack = '';
    if (out.what === 'one') files.push(make(S, S.id + '_' + S.seed));
    else if (out.what === 'all') { pack = 'propsmith_library'; for (const d of PS.props) { b.textContent = files.length + ' of ' + PS.props.length; files.push(make(saved[d.id] || fresh(d), d.id)); if (files.length % 4 === 0) await pause(); } }
    else { const n = +out.what.slice(1); pack = S.id + '_' + n + '_variations'; for (let i = 0; i < n; i++) { const s = Object.assign({}, S, { seed: (S.seed + i - 1) % 99999 + 1 }); files.push(make(s, S.id + '_' + s.seed)); await pause(); } }
    let ok; if (files.length === 1 && !hosted) ok = await save(files[0].name, files[0].data, out.format === 'glb' ? 'model/gltf-binary' : ''); else ok = await save((pack || files[0].name.replace(/\.\w+$/, '') + '_' + out.format) + '.zip', PS.zip(files), 'application/zip');
    if (ok) { const kb = files.reduce((s, f) => s + f.data.length, 0) / 1024; toast('Exported ' + (files.length === 1 ? files[0].name : files.length + ' files') + ', ' + (kb > 1500 ? (kb / 1024).toFixed(1) + ' MB' : Math.round(kb) + ' KB')); }
  } catch (e) { console.error(e); toast('Export failed: ' + e.message); }
  b.disabled = false; foot();
};
const savePNG = async () => {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const v = new PS.Viewer(c, { keep: true, clear: true, grid: false, floor: false, iso: view.o.iso }); v.setModel(PS.compile(model, { color: out.color }), model); v.goal.yaw = view.goal.yaw; v.goal.pitch = view.goal.pitch; v.frame(true); v.render();
  const blob = await new Promise(r => c.toBlob(r, 'image/png')); v.gl.getExtension('WEBGL_lose_context').loseContext(); if (await save(S.id + '_' + S.seed + '.png', hosted ? await blob.arrayBuffer() : blob, 'image/png')) toast('Saved a 1024 px PNG with a clear background');
};
const foot = () => { $('export').textContent = 'Export ' + ({ one: out.format.toUpperCase(), all: 'all props' }[out.what] || out.what.slice(1) + ' variations'); $('note').textContent = hosted && out.what === 'one' ? 'Saved inside a .zip on this page.' : ''; };

/* ---------- library ---------- */
const tiles = {}, regions = {};
const library = () => {
  const all = (id, text, on) => el('button', { id, textContent: text, onclick: () => { for (const c of PS.cats) on ? folded.add(c) : folded.delete(c); folds(); store(); } });
  $('shelf').replaceChildren(el('div', { id: 'folds' }, all('fold-all', 'Fold all', true), all('unfold-all', 'Unfold all', false)), ...PS.cats.map(c => {
    const list = PS.props.filter(p => p.cat === c), id = 'region-' + c.toLowerCase();
    const grid = el('div', { className: 'grid', id }, ...list.map(d => {
      const cv = el('canvas', { width: 144, height: 144 }), b = tiles[d.id] = el('button', { className: 'prop', title: d.name, onclick: () => choose(d.id) }, cv, el('span', { textContent: d.name })); b.dataset.k = (d.name + ' ' + d.cat + ' ' + d.id).toLowerCase(); return b;
    }));
    const head = el('button', { className: 'fold', onclick: () => { folded.has(c) ? folded.delete(c) : folded.add(c); folds(); store(); } }, el('i'), el('span', { textContent: c }), el('small', { textContent: list.length }));
    head.setAttribute('aria-controls', id); regions[c] = { head, grid }; return el('section', {}, el('h3', {}, head), grid);
  }), el('p', { id: 'none', hidden: true, textContent: 'No prop with that name.' }));
  folds();
};
/* Shows or hides each region. A search looks inside folded regions too. */
const folds = () => {
  const find = $('search').value.trim() !== '', here = defOf(S.id).cat;
  for (const c of PS.cats) { const { head, grid } = regions[c], open = find || !folded.has(c); grid.hidden = !open; head.setAttribute('aria-expanded', open); head.disabled = find; head.classList.toggle('here', !open && c === here); }
  $('fold-all').disabled = find || folded.size === PS.cats.length; $('unfold-all').disabled = find || !folded.size;
};
const mark = () => { for (const k in tiles) tiles[k].setAttribute('aria-pressed', k === S.id); };
const choose = id => { if (id === S.id) return; store(); S = saved[id] || fresh(defOf(id)); saved[id] = S; folded.delete(defOf(id).cat); commit(); refresh(true); };
const thumbs = () => {
  if (!view) return; const c = document.createElement('canvas'); c.width = c.height = 288; let v; try { v = new PS.Viewer(c, { keep: true, clear: true, grid: false, floor: false, shadow: 512 }); } catch (e) { return; }
  const list = PS.props.slice().sort((a, b) => PS.cats.indexOf(a.cat) - PS.cats.indexOf(b.cat)); const next = () => {
    const t = performance.now(); while (list.length && performance.now() - t < 12) { const d = list.shift(), m = PS.build(d, fresh(d)); v.setModel(PS.compile(m, { color: 'both' }), m); v.goal.yaw = 0.62; v.goal.pitch = 0.36; v.frame(true, 0.98); v.render(); const x = tiles[d.id].firstChild.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, 144, 144); x.drawImage(c, 0, 0, 144, 144); }
    if (list.length) setTimeout(next, 8); else v.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }; setTimeout(next, 60);
};
$('search').oninput = () => { const q = $('search').value.trim().toLowerCase(); let n = 0; for (const k in tiles) { const on = tiles[k].dataset.k.includes(q); tiles[k].hidden = !on; n += on; } document.querySelectorAll('#shelf section').forEach(s => { s.hidden = !s.querySelector('.prop:not([hidden])'); }); $('none').hidden = n > 0; folds(); };
$('search').onkeydown = e => { if (e.key === 'Enter') { const f = Object.keys(tiles).find(k => !tiles[k].hidden); if (f) choose(f); } };

/* ---------- actions ---------- */
let tt = 0; const toast = m => { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); };
const refresh = fit => { $('seed').value = S.seed; pShape(); pDeform(); pColor(); pExport(); foot(); mark(); folds(); rebuild(fit); if (fit) tiles[S.id].scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
const seedNew = () => 1 + Math.floor(Math.random() * 99999);
const roll = () => { S.seed = seedNew(); $('seed').value = S.seed; rebuild(); commit(); };
const wild = () => {
  const d = defOf(S.id), was = PS.defaults(d, S.params); S.seed = seedNew(); $('seed').value = S.seed;
  for (const id in d.looks || {}) { const o = Object.keys(d.params.find(p => p.id === id).opts); S.params[id] = o[Math.floor(Math.random() * o.length)]; } if (d.looks) retune(d, was);
  const own = PS.defaults(d, S.params).params; for (const p of d.params) { if (d.looks && d.looks[p.id]) continue; if (p.type === 'range') { const t = Math.pow(Math.random(), 1.4), e = Math.random() < 0.5 ? p.min : p.max, k = p.id === 'open' ? (Math.random() < 0.5 ? p.min : PS.lerp(p.min, p.max, Math.random())) : PS.lerp(own[p.id], e, t * 0.8); S.params[p.id] = +(Math.round((k - p.min) / p.step) * p.step + p.min).toFixed(4); } else S.params[p.id] = p.type === 'bool' ? Math.random() < 0.5 : Object.keys(p.opts)[Math.floor(Math.random() * Object.keys(p.opts).length)]; }
  pShape(); if (d.looks) pColor(); rebuild(true); commit();
};
$('roll').onclick = roll; $('wild').onclick = wild; $('undo').onclick = () => jump(past, future); $('redo').onclick = () => jump(future, past); $('export').onclick = run;
$('seed').onchange = () => { S.seed = PS.clamp(Math.round(+$('seed').value) || 1, 1, 99999); $('seed').value = S.seed; rebuild(); commit(); };
seg($('format'), 'fmt', { glb: 'GLB', fbx: 'FBX' }, () => out.format, v => { out.format = v; store(); pExport(); foot(); });
const press = (id, on) => $(id).setAttribute('aria-pressed', on);
const ISO = [Math.PI / 4, Math.atan(Math.SQRT1_2)]; let before = null; // before: the angles that the isometric view replaced
const turn = (yaw, pitch) => { const g = view.goal, t = Math.PI * 2; g.yaw = yaw; g.pitch = pitch; view.cam.yaw = ((view.cam.yaw - yaw) % t + t * 1.5) % t - t / 2 + yaw; };
const V = {
  wire: () => { view.o.wire = !view.o.wire; press('v-wire', view.o.wire); }, grid: () => { view.o.grid = !view.o.grid; press('v-grid', view.o.grid); }, human: () => { view.o.human = !view.o.human; press('v-human', view.o.human); view.frame(false, 1.22); }, spin: () => { spin = !spin; press('v-spin', spin); },
  lit: () => mode(0), unlit: () => mode(3), clay: () => mode(1), normals: () => mode(2),
  frame: () => { turn(...(view.o.iso ? ISO : [0.62, 0.36])); view.frame(false, 1.22); },
  iso: () => { const g = view.goal; view.o.iso = !view.o.iso; press('v-iso', view.o.iso); if (view.o.iso) { before = [g.yaw, g.pitch]; turn(...ISO); } else if (g.yaw === ISO[0] && g.pitch === ISO[1]) turn(...before); } // an angle picked meanwhile stays
};
const mode = m => { view.o.mode = view.o.mode === m ? 0 : m; ['lit', 'clay', 'normals', 'unlit'].forEach((k, i) => press('v-' + k, view.o.mode === i)); };
for (const k in V) $('v-' + k).onclick = () => { if (view) { V[k](); draw(); } };
const tabs = [...document.querySelectorAll('[role=tab]')]; tabs.forEach((t, i) => { t.onclick = () => tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); o.tabIndex = on ? 0 : -1; $(o.getAttribute('aria-controls')).hidden = !on; }); t.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); n.focus(); } }; });
addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox' && e.target.type !== 'radio';
  if ((e.ctrlKey || e.metaKey) && !typing) { const k = e.key.toLowerCase(); if (k === 'z') { e.preventDefault(); e.shiftKey ? jump(future, past) : jump(past, future); } else if (k === 'y') { e.preventDefault(); jump(future, past); } return; }
  if (typing || e.altKey || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k === 'r') return e.shiftKey ? wild() : roll(); const m = { w: 'wire', g: 'grid', h: 'human', t: 'spin', l: 'lit', u: 'unlit', c: 'clay', n: 'normals', f: 'frame', i: 'iso' }[k]; if (m && view) { V[m](); draw(); }
});

library(); theme(); marks(); refresh(true); store(); thumbs();
globalThis.propsmith = { state: () => S, make, out: () => out }; // handy in the console
})();
