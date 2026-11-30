'use strict';
// Loaded first, before three.js: a file dropped while the viewer is still starting isn't opened by the
// browser, and is kept for the viewer to load once it's ready (see app.js).

addEventListener('dragover', function (e) { e.preventDefault(); });
addEventListener('drop', function (e) {
  e.preventDefault();
  if (!window.__viewerReady && e.dataTransfer) window.__earlyDrop = Array.from(e.dataTransfer.files || []);
});
