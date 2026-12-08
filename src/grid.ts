import { MY_PLANET_SURFACE_DEFAULTS } from "./myPlanetField";
import type { IMyPlanetFieldParams, IMyPlanetSurfaceParams } from "./myPlanetField";
import type { terrain } from "@openglobus/og";

export type Segment = Parameters<terrain.GetHeightsFunc>[0];

const RADIANS = Math.PI / 180;

/**
 * Unit vectors of the n x n grid points of the segment extent, rows from north to south.
 */
export function getSegmentGrid(segment: Segment, n: number): Float64Array {
    const e = segment.getExtent(),
        west = e.southWest.lon,
        north = e.northEast.lat,
        dx = e.getWidth() / (n - 1),
        dy = e.getHeight() / (n - 1),
        grid = new Float64Array(n * n * 3);
    for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
            const ll = segment.getLonLat(west + j * dx, north - i * dy),
                lon = ll.lon * RADIANS,
                lat = ll.lat * RADIANS,
                c = Math.cos(lat),
                o = (i * n + j) * 3;
            grid[o] = c * Math.cos(lon);
            grid[o + 1] = c * Math.sin(lon);
            grid[o + 2] = Math.sin(lat);
        }
    }
    return grid;
}

export function getSurfaceParams(options: IMyPlanetSurfaceParams): Required<IMyPlanetSurfaceParams> {
    return {
        seed: options.seed ?? MY_PLANET_SURFACE_DEFAULTS.seed,
        maxRadius: options.maxRadius ?? MY_PLANET_SURFACE_DEFAULTS.maxRadius,
        minRadius: options.minRadius ?? MY_PLANET_SURFACE_DEFAULTS.minRadius,
        density: options.density ?? MY_PLANET_SURFACE_DEFAULTS.density
    };
}

export function getFieldParams(surface: Required<IMyPlanetSurfaceParams>, segment: Segment): IMyPlanetFieldParams {
    return { ...surface, radius: segment.planet.ellipsoid.equatorialSize };
}
