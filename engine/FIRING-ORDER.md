# Our copy of Firing Order

`firing-order/` is a complete, unmodified copy of https://github.com/Meenic/firing-order (MIT, see `firing-order/LICENSE`), so the
game's engine sounds never depend on that repository staying online or unchanged.

- Version: 1.3.0, commit `1ac83c18551f7cf099feefebb1ff24f5e97ce1d9`, 25 December 2026
- It is the version `assets/engine/full.wasm` and `lite.wasm` were built from (`node tools/engine.mjs`)
- Git tree of the folder: `01026b44a0c4a0037b50fe917052759c5f7aa9d9`. To check that nothing in it has changed: `git rev-parse HEAD:engine/firing-order`

Don't edit files in that folder; our cars and settings are in `touge.cpp`. Newer versions change how engines sound, so taking one
means rebuilding with `tools/engine.mjs`, then running `test/engines.mjs` and `test/mix.mjs`, and listening.
