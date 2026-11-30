'use strict';
// Dropping files and folders anywhere on the page.

// Registered first, so nothing that runs later can stop drops from working.
let dragDepth = 0;
function endDrag() { dragDepth = 0; document.body.classList.remove('dragging'); }
const looksLikeFiles = e => {
  const t = Array.from(e.dataTransfer?.types || []);
  return !t.length || t.includes('Files') || t.includes('application/x-moz-file') || t.includes('text/uri-list');
};
addEventListener('dragenter', e => {
  e.preventDefault();
  if (looksLikeFiles(e)) { dragDepth++; document.body.classList.add('dragging'); }
});
addEventListener('dragleave', () => { if (--dragDepth <= 0) endDrag(); });
// Always accept: browsers only fire "drop" if every dragover was cancelled, and some
// drag sources don't label the data as "Files" until the drop itself.
addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
addEventListener('drop', e => {
  e.preventDefault();
  endDrag();
  const dt = e.dataTransfer;
  if (!dt) return;
  // read everything now — the browser empties the DataTransfer once this handler returns
  const plain = Array.from(dt.files || []);
  const entries = Array.from(dt.items || []).filter(i => i.kind === 'file').map(i => {
    try { return i.webkitGetAsEntry?.() || null; } catch { return null; }
  });
  collectDropped(plain, entries)
    .then(files => files.length ? handleFiles(files) : toast('Nothing to load in that drop — drag files from your file manager.'))
    .catch(err => { console.error(err); toast(`Drop failed: ${err.message || err}`); });
});
async function collectDropped(plain, entries) {
  // Plain file drops: use the FileList directly (works in every browser).
  if (!entries.some(en => en?.isDirectory)) return plain.filter(f => f.size > 0 || /\.\w+$/.test(f.name));
  // Folder drops: walk them with the entry API.
  const out = [];
  const walk = async (entry, depth) => {
    if (entry.isFile) {
      out.push(plain.find(f => f.name === entry.name && f.size > 0) || await new Promise((res, rej) => entry.file(res, rej)));
    } else if (entry.isDirectory && depth < 8) {
      const reader = entry.createReader();
      for (;;) {
        const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
        if (!batch.length) break;
        for (const c of batch) await walk(c, depth + 1).catch(err => console.warn('Skipped', c.name, err));
      }
    }
  };
  for (const en of entries) if (en) await walk(en, 0).catch(err => console.warn('Skipped', en.name, err));
  return out;
}
