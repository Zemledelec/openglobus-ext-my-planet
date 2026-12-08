import "@openglobus/og/styles";
import {control, EquiangularCubeQuadTreeStrategy, Globe, LonLat} from "@openglobus/og";
import myPlanet, {MY_PLANET_ATMOSPHERE, MY_PLANET_ELLIPSOID} from "./src/index";

const globe = new Globe({
    target: "earth",
    name: "MyPlanet",
    ellipsoid: MY_PLANET_ELLIPSOID,
    quadTreeStrategyPrototype: EquiangularCubeQuadTreeStrategy,
    atmosphereEnabled: true,
    atmosphereParameters: MY_PLANET_ATMOSPHERE,
    nightTextureSrc: null,
    specularTextureSrc: null,
    navigation: {mode: "free"},
    fontsSrc: "/node_modules/@openglobus/og/lib/res/fonts"
});

globe.planet.camera.setLonLat(new LonLat(0, 0, 5000000));

globe.planet.addControl(new control.ToggleWireframe());
globe.planet.addControl(new control.TimelineControl());
globe.planet.addControl(new control.FreeNavigation({autoActivate: false, showInfo: true}));

const {exports} = await globe.extensions.add(myPlanet);
globe.planet.addLayer(new exports!.MyPlanetLayer("MyPlanetLayer"));
globe.planet.setTerrain(new exports!.MyPlanetTerrain("MyPlanetTerrain"));
