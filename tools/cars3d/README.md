# 3D cars from drawing sheets

Turns a six-view car sheet (`sheets/<id>.jpg`) into a game-ready model (`models/<id>.glb`).

```
pip install bpy numpy scipy scikit-image opencv-python-headless pillow   # Blender 5.3 as a Python module, Python 3.13
python3 tools/cars3d/build.py            # all cars, or name some: build.py s15 r34
NODE_PATH=$(npm root -g) node tools/cars3d/check.mjs /tmp/check s15      # drawing above model, same six views (needs Playwright)
npm start                                # then open /cars3d.html#s15 to turn a car around
```

## How it works

1. `sheet.py` cuts the views out of the sheet, removes the background and enlarges them.
2. `shape.py` builds the body from the side and top outlines. `parts.py` adds wheels, wing, mirrors, lips, exhausts.
3. `view.py` works out the camera of the front and rear drawings, so they can be laid back onto the body.
4. `build.py` thins the mesh in Blender, paints it from the front, side, rear and top drawings, and exports the GLB.

## Add a car

Save the sheet as `sheets/<id>.jpg`, copy the most similar entry of `CARS` in `specs.py` and change its pixel positions
(wheels, windows, wing) and `len` in mm. `MATCH` pairs heights in the front and rear drawings with the side view: if lamps or
badges come out double or too high, fix those rows first. Build, run `check.mjs`, compare, repeat.

## Use a model

Metres, Y up, nose towards +Z, origin on the ground under the middle of the car. Parts are named `body`, `trim`, `wing`,
`wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr` (and `windscreen` on the S2000). Each wheel turns about its own centre:
X rolls it, Y steers it. The shading is painted in, so use an unlit or softly lit material.

- **In this game or any web page:** `js/car3d.js`, no libraries.

  ```js
  import {createStage} from './js/car3d.js';
  const stage = createStage(canvas), car = await stage.load('models/s15.glb');
  stage.draw(car, {yaw: .6, pitch: .25, steer: .3, spin: 2});
  ```
- **Godot, Blender, Unity, three.js:** import the `.glb` as it is.

`npm run build` does not copy `models/` or `cars3d.html` to `dist/`, because the game does not use them yet.
