'use strict';
/* ================= start ================= */
function syncBar() {
  $$('#tools button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === state.tool));
  $$('#space button').forEach(b => b.setAttribute('aria-pressed', b.dataset.space === state.space));
  $$('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === state.view));
  $$('#flags button').forEach(b => b.setAttribute('aria-pressed', !!flags[b.dataset.flag]));
  $('#tg-snap').setAttribute('aria-pressed', state.snap);
  $('#grid-size').value = String(state.grid); $('#angle-size').value = String(state.angle);
}
if (window.innerWidth < 820) { document.body.classList.add('no-lib', 'no-side'); $('#tg-lib').setAttribute('aria-pressed', 'false'); $('#tg-side').setAttribute('aria-pressed', 'false'); }

let first = null;
try { const s = localStorage.getItem(STORE); if (s) first = normalizeLevel(JSON.parse(s)); } catch (e) { first = null; }
level = first || sampleLevel();

syncBar(); applySnap(); buildGrid();
try { makeThumbs(); } catch (e) { /* thumbnails are optional */ }
loadLevel(level);
resetHistory();
new ResizeObserver(resize).observe(viewEl);
resize();
focusSel();
frame();

// label sprites are drawn on canvases with the bundled font, which loads only once something asks for it:
// load the weights the labels use, then redraw them
if (document.fonts && document.fonts.load) {
  Promise.all(['500', '600', '700'].map(w => document.fonts.load(`${w} 40px "Barlow Condensed"`))).then(() => {
    rebuildWhere(o => o.type === 'poi' || o.type === 'text');
  }, () => {});
}
