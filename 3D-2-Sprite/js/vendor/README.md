# three-bundle.js

three.js r170 (`three@0.170.0` from npm) and the addons this tool uses, bundled into one classic
script so the page works when opened straight from disk (browsers refuse to load ES module files
from `file://`). It sets one global, `THREE`, holding the core API plus:

- `THREE.GLTFLoader`, `THREE.FBXLoader` (with its fflate dependency), `THREE.TGALoader`
- `THREE.OrbitControls`
- `THREE.SkeletonUtils`

Licenses: `../../licenses/three.js-LICENSE.txt` and `../../licenses/fflate-LICENSE.txt` (both MIT).

## How it was built

Entry file:

```js
import * as CORE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

window.THREE = Object.assign({}, CORE, { GLTFLoader, FBXLoader, TGALoader, OrbitControls, SkeletonUtils });
```

Command (esbuild 0.24.0, the standalone `@esbuild/win32-x64` binary, with the `three` package
folder reachable through `NODE_PATH`):

```
esbuild entry.js --bundle --format=iife --minify --target=es2020 --legal-comments=eof --outfile=three-bundle.js
```
