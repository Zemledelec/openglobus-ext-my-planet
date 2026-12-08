import {CanvasTiles} from "@openglobus/og";
import type {ICanvasTilesParams} from "@openglobus/og";
import {getFieldParams, getSegmentGrid, getSurfaceParams} from "./grid";
import type {IMyPlanetSurfaceParams} from "./myPlanetField";
import {myPlanetWorkers} from "./MyPlanetWorkers";

type DrawTile = ICanvasTilesParams["drawTile"];

export interface IMyPlanetLayerParams extends Omit<ICanvasTilesParams, "drawTile">, IMyPlanetSurfaceParams {
    tileSize?: number;
}

const GRID = 33;

/**
 * Ground colors of the planet: highlands and dark maria, craters with bright fresh rims. The tiles are drawn in the workers.
 * With the same surface options as MyPlanetTerrain its craters are on the terrain ones.
 * @example
 * new MyPlanetLayer("MyPlanetLayer", { isBaseLayer: true, seed: 7 })
 */
export class MyPlanetLayer extends CanvasTiles {
    public surface: Required<IMyPlanetSurfaceParams>;
    public tileSize: number;

    constructor(name?: string | null, options: IMyPlanetLayerParams = {}) {
        super(name || "MyPlanetLayer", {
            isBaseLayer: true,
            ...options,
            drawTile: (material, applyImage) => this._drawPlanetTile(material, applyImage)
        });
        this.surface = getSurfaceParams(options);
        this.tileSize = options.tileSize || 256;
    }

    protected _drawPlanetTile(...[material, applyImage]: Parameters<DrawTile>) {
        const segment = material.segment;
        myPlanetWorkers
            .run<ImageBitmap>(
                {
                    type: "colors",
                    grid: getSegmentGrid(segment, GRID),
                    n: GRID,
                    size: this.tileSize,
                    params: getFieldParams(this.surface, segment)
                },
                () => !material.isLoading
            )
            .then((bitmap) => bitmap && applyImage(bitmap))
            .catch(() => applyImage(document.createElement("canvas")));
    }
}
