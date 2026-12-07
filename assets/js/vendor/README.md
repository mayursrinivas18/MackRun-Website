# Third-party files

| File | What it is | Licence |
|---|---|---|
| `model-viewer.min.js` | Google `<model-viewer>` 4.4.0 web component (includes three.js) | Apache 2.0, see `LICENSE-model-viewer.txt` |
| `draco/draco_decoder.wasm`, `draco/draco_wasm_wrapper.js` | Google Draco mesh decoder, from three.js 0.187.0 | Apache 2.0 |

They are self-hosted so the 3D pod on `/pod/` works without loading anything from another domain.
To update, run `npm install @google/model-viewer three` and copy the same files across.
