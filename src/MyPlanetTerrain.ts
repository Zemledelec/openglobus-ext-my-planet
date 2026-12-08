import { ProceduralTerrain } from "@openglobus/og";
import type { terrain } from "@openglobus/og";
import { getFieldParams, getSegmentGrid, getSurfaceParams } from "./grid";
import type { Segment } from "./grid";
import type { IMyPlanetSurfaceParams } from "./myPlanetField";
import { myPlanetWorkers } from "./MyPlanetWorkers";

export interface IMyPlanetTerrainParams extends terrain.IProceduralTerrainCommon, IMyPlanetSurfaceParams {}

const SIZE = 33;

/**
 * Terrain pitted with craters as on the Moon, from the largest ones down to the smallest at zoom 19.
 * The heights are made in the workers.
 * @example
 * new MyPlanetTerrain("MyPlanetTerrain", { seed: 7, maxRadius: 150000 })
 */
export class MyPlanetTerrain extends ProceduralTerrain {
    public surface: Required<IMyPlanetSurfaceParams>;

    constructor(name?: string | null, options: IMyPlanetTerrainParams = {}) {
        super(name || "MyPlanetTerrain", {
            plainGridSize: SIZE - 1,
            maxZoom: 19,
            maxNativeZoom: 19,
            maxHeight: 20000,
            ...options,
            getHeights: (segment) => this._requestHeights(segment)
        });
        this.surface = getSurfaceParams(options);
    }

    protected _requestHeights(segment: Segment): Promise<Float32Array | null> {
        return myPlanetWorkers.run<Float32Array>({
            type: "heights",
            grid: getSegmentGrid(segment, SIZE),
            n: SIZE,
            params: getFieldParams(this.surface, segment)
        });
    }
}
