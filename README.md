# openglobus-ext-my-planet

An [OpenGlobus](https://github.com/openglobus/openglobus) extension with a Moon-like planet: `MyPlanetTerrain`, a procedural terrain pitted with craters down to zoom 19, and `MyPlanetLayer`, the ground colors with the same craters. Both are made in web workers.

## Use

```js
import { EquiangularCubeQuadTreeStrategy, Globe } from "@openglobus/og";
import { MyPlanetTerrain, MY_PLANET_ATMOSPHERE, MY_PLANET_ELLIPSOID, MyPlanetLayer } from "openglobus-ext-my-planet";

const globe = new Globe({
    target: "earth",
    ellipsoid: MY_PLANET_ELLIPSOID,
    quadTreeStrategyPrototype: EquiangularCubeQuadTreeStrategy,
    layers: [new MyPlanetLayer("MyPlanetLayer")],
    terrain: new MyPlanetTerrain("MyPlanetTerrain")
});
```

`MY_PLANET_ELLIPSOID` is a sphere of `MY_PLANET_RADIUS`, 1800 km, a bit bigger than the Moon.

`MY_PLANET_ATMOSPHERE` is a thin dusty haze for this planet, give it to the globe:

```js
new Globe({ ellipsoid: MY_PLANET_ELLIPSOID, atmosphereEnabled: true, atmosphereParameters: MY_PLANET_ATMOSPHERE, ... });
```

Or as an extension, it gives the classes, `MY_PLANET_ELLIPSOID` and `MY_PLANET_ATMOSPHERE`:

```js
const { exports } = await globe.extensions.load("https://cdn.jsdelivr.net/npm/openglobus-ext-my-planet@1.0.0/dist/index.js");
globe.planet.addLayer(new exports.MyPlanetLayer("MyPlanetLayer"));
globe.planet.setTerrain(new exports.MyPlanetTerrain("MyPlanetTerrain"));
```

## Surface options

`MyPlanetTerrain` and `MyPlanetLayer` take the same surface options, with the same ones the layer craters lie on the terrain ones:

- `seed` - random seed, 1 by default.
- `maxRadius`, `minRadius` - crater radii in meters, 100000 and 0.3 by default.
- `density` - craters in a cell of each size level, from 0 to 2, 0.8 by default.

Other options are the ones of `ProceduralTerrain` and `CanvasTiles`, `MyPlanetLayer` also takes `tileSize`, 256 by default.

## Develop

```sh
npm install
npm run dev
```

## Publish

```sh
npm run build
npm publish
```

## Notes

- Import OpenGlobus only from `"@openglobus/og"`, it stays external: the app gives its own og.
- `version` and `og` of the extension come from `package.json`.
- Build to one file: `globe.extensions.load` can't import chunks.
