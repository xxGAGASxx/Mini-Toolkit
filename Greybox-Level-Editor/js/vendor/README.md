# vendor

three.js r147, copied unchanged from the npm package `three@0.147.0`
(tarball integrity `sha512-LPTOslYQXFkmvceQjFTNnVVli2LaVF6C99Pv34fJypp8NbQLbTlu3KinZ0zURghS5zEehK+VQyvWuPZ/Sm8fzw==`):

| File | From the package |
| --- | --- |
| `three.min.js` | `build/three.min.js` (sets the global `THREE`) |
| `OrbitControls.js` | `examples/js/controls/OrbitControls.js` (adds `THREE.OrbitControls`) |
| `TransformControls.js` | `examples/js/controls/TransformControls.js` (adds `THREE.TransformControls`) |

These are classic scripts, so the page works when opened straight from disk (browsers refuse ES module
files from `file://`). r147 is the last three.js release that still ships the classic `examples/js`
files, and the editor is written against its API (`outputEncoding`, `sRGBEncoding`,
`ColorManagement.legacyMode`, the light intensity units of that time), so it stays on this version.

License: MIT, `../../licenses/three.js-LICENSE.txt`.
