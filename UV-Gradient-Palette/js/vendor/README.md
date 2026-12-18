# three-bundle.js

three.js r170 (`three@0.170.0` from npm) and the addons this tool uses, bundled into one classic
script so the page works when opened straight from disk (browsers refuse ES module files from
`file://`). It sets two globals:

- `THREE`: the core API plus `GLTFLoader`, `FBXLoader`, `OBJLoader`, `MTLLoader`, `GLTFExporter`,
  `DecalGeometry`, `OrbitControls`, `ViewHelper`, and the namespaces `THREE.BufferGeometryUtils`
  and `THREE.SkeletonUtils`.
- `fflate`: `{ zipSync }`, from the copy of fflate 0.8.2 that ships with three.js
  (`examples/jsm/libs/fflate.module.js`, also used by the FBX loader).

Licenses: `../../licenses/three.js-LICENSE.txt` and `../../licenses/fflate-LICENSE.txt` (both MIT).

## How it was built

Entry file:

```js
import * as CORE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { ViewHelper } from 'three/examples/jsm/helpers/ViewHelper.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { zipSync } from 'three/examples/jsm/libs/fflate.module.js';

window.THREE = Object.assign({}, CORE, {
  GLTFLoader, FBXLoader, OBJLoader, MTLLoader, GLTFExporter, DecalGeometry, OrbitControls, ViewHelper,
  BufferGeometryUtils, SkeletonUtils,
});
window.fflate = { zipSync };
```

Command (esbuild 0.28.2, the standalone `@esbuild/win32-x64` binary, with the `three` package
folder reachable through `NODE_PATH`):

```
esbuild entry.js --bundle --format=iife --minify --target=es2020 --legal-comments=eof --outfile=three-bundle.js
```
