# Third-Party Notices

The repository-level [MIT License](LICENSE) applies to original DoF content. Files under `examples/robot-assets/` retain their upstream licenses; the repository MIT license does not replace those terms.

| Component | Tracked location | Upstream | License evidence |
|---|---|---|---|
| FrankMocap | `examples/robot-assets/anyteleop/frankmocap/` | [facebookresearch/frankmocap](https://github.com/facebookresearch/frankmocap) | The bundled [`LICENSE`](examples/robot-assets/anyteleop/frankmocap/LICENSE) identifies Attribution-NonCommercial 4.0 terms. Review it before reuse. |
| MuJoCo Menagerie snapshot | `examples/robot-assets/urdf/mujoco_menagerie/` | [google-deepmind/mujoco_menagerie](https://github.com/google-deepmind/mujoco_menagerie) | Menagerie is a collection with per-model terms. Consult its bundled [`LICENSE`](examples/robot-assets/urdf/mujoco_menagerie/LICENSE) and model-specific license files. |
| Franka FR3 model | `examples/robot-assets/urdf/mujoco_menagerie/franka_fr3/` | MuJoCo Menagerie | [Apache License 2.0](examples/robot-assets/urdf/mujoco_menagerie/franka_fr3/LICENSE) |
| Shadow Hand model | `examples/robot-assets/urdf/mujoco_menagerie/shadow_hand/` | MuJoCo Menagerie | [Apache License 2.0](examples/robot-assets/urdf/mujoco_menagerie/shadow_hand/LICENSE) |
| LEAP Hand simulation assets | `examples/robot-assets/urdf/leap_hand_sim/` | [leap-hand-sim](https://github.com/leap-hand/LEAP_Hand_Sim) | [MIT-style license](examples/robot-assets/urdf/leap_hand_sim/LICENSE.txt) |
| ORCA Hand description | `examples/robot-assets/urdf/orcahand_description/` | [ORCA Hand](https://github.com/orcahand) | [MIT License](examples/robot-assets/urdf/orcahand_description/LICENSE) |
| Three.js 0.170.0 | `docs/vendor/three/three.module.min.js` | [three.js r170](https://github.com/mrdoob/three.js/tree/r170) | Unmodified ESM build from the npm package. [Bundled MIT license](docs/vendor/three/LICENSE.txt). |
| MathJax 3.2.2 SVG font data and formula output | `tools/docs/math-cache.json`; generated documentation HTML | [MathJax source](https://github.com/mathjax/MathJax-src/tree/3.2.2) | Copyright 2017–2022 The MathJax Consortium. [Bundled Apache License 2.0](docs/licenses/MathJax-3.2.2-LICENSE.txt). The glyph data is transformed into self-contained SVG paths; original teaching equations remain first-party content. |

Large model weights referenced by [`examples/robot-assets/README.md`](examples/robot-assets/README.md) are intentionally not tracked. Their upstream terms apply separately, including registration and non-commercial restrictions for MANO/SMPL-X assets.

The MathJax package is a pinned maintainer-only development dependency, not a browser script or CDN dependency. Its runtime dependencies remain untracked under `node_modules/` and retain their package licenses. The published site contains only generated SVG, semantic MathML, and the license notice. See [equation-rendering maintenance](docs/MATH_RENDERING.md).

## First-party repository consolidation

The former `Dld0621/RobotDev-Setup-Guide` was first-party MIT-licensed material, copyright 2025 Dld0621. It was reviewed and consolidated into [`docs/setup/`](docs/setup/); see the [migration and correction record](docs/setup/MIGRATION.md). This is provenance disclosure rather than a third-party license exception.
