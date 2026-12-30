# 3D cars from drawing sheets

Turns a six-view car sheet (`sheets/<id>.jpg`) into a game-ready model (`models/<id>.glb`).

```
pip install bpy numpy scipy scikit-image opencv-python-headless PyMaxflow   # Blender 5.3 as a Python module, Python 3.13
python3 tools/cars3d/build.py            # all cars, or name some: build.py s15 r34
NODE_PATH=$(npm root -g) node tools/cars3d/check.mjs /tmp/check s15      # drawing above model, same six views (needs Playwright)
npm start                                # then open /cars3d.html#s15 to turn a car around
```

## How it works

1. `sheet.py` cuts the views out of the sheet, removes the background and enlarges them.
2. `shape.py` builds the body from the side and top outlines. `parts.py` adds wheels, wing, mirrors, lips, exhausts.
3. `view.py` works out the camera of the front and rear drawings, so they can be laid back onto the body.
4. `seams.py` joins the drawings without visible seams (next section).
5. `build.py` thins the mesh in Blender, paints it and exports the GLB.

## No seams

The drawings of one car never quite agree: the same bonnet edge or lamp tip can sit 100 mm apart in the top and side views.
Fading one drawing into the other then shows it twice, or cuts it. So the build:

1. **Ties** the drawings together. `TIES` in `specs.py` lists details that several drawings show, in sheet pixels. The top and
   side views are bent until these meet; the front and rear views, which show lamps and badges face-on, hardly move.
2. **Cuts** instead of fading. Every spot is painted by one drawing, and a graph cut runs the joins where both look the same.
   A drawing is never used where it cannot see the surface, such as a boot under a wing.
3. **Levels** the shade left and right of each join.
4. **Checks** itself. The build prints `visible`, the share of the joins that show a step in colour, next to `plain`, the share
   without the steps above. It exits with an error, and names the worst spots, when a car scores badly or a tie looks mistyped.

`python3 tools/cars3d/flat.py <id>` draws the car's flank rolled out flat, as each drawing sees it, with the joins. It is the
quickest way to see which detail needs a tie.

## Add a car

1. Save the sheet as `sheets/<id>.jpg`. Copy the most similar entry of `CARS` in `specs.py` and change its pixel positions
   (wheels, windows, wing) and `len` in mm.
2. `MATCH` pairs heights in the front and rear drawings with the side view. If lamps or badges come out too high, start there.
3. Add six to ten `TIES`: head lamp tip and inner end, three or four points along the bonnet edge, its rear corner, vents on
   the wing, the tip of the rear side window and the tail lamp.
4. Build. Fix what the seam check names, then compare with `check.mjs`.

Sheets give the best result when all views are drawn at one scale, with the same details in every view and the same light.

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
