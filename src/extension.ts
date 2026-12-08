import { defineExtension } from "@openglobus/og";
import { MyPlanetTerrain } from "./MyPlanetTerrain";
import { MyPlanetLayer } from "./MyPlanetLayer";
import { MY_PLANET_ATMOSPHERE } from "./atmosphere";
import { MY_PLANET_ELLIPSOID } from "./ellipsoid";

declare const __VERSION__: string;
declare const __OG_RANGE__: string;

export interface IMyPlanetExports {
    MyPlanetTerrain: typeof MyPlanetTerrain;
    MyPlanetLayer: typeof MyPlanetLayer;
    MY_PLANET_ATMOSPHERE: typeof MY_PLANET_ATMOSPHERE;
    MY_PLANET_ELLIPSOID: typeof MY_PLANET_ELLIPSOID;
}

export default defineExtension<IMyPlanetExports>({
    id: "zemledelec.my-planet",
    version: __VERSION__,
    og: __OG_RANGE__,
    extensionApi: "^1",

    // The extension only gives the terrain and layer classes, the ellipsoid and the atmosphere parameters
    activate(): IMyPlanetExports {
        return { MyPlanetTerrain, MyPlanetLayer, MY_PLANET_ATMOSPHERE, MY_PLANET_ELLIPSOID };
    }
});
