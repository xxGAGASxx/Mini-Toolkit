'use strict';
// Start-up.

buildUVOptions();
renderAll();
window.__viewerReady = true;
if (window.__earlyDrop?.length) { handleFiles(window.__earlyDrop); window.__earlyDrop = null; }
