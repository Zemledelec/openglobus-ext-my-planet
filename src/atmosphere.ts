import type { IGlobeParams } from "@openglobus/og";
import { MY_PLANET_RADIUS } from "./ellipsoid";

export type MyPlanetAtmosphereParams = NonNullable<IGlobeParams["atmosphereParameters"]>;

/**
 * Thin dusty haze for the planet of MY_PLANET_RADIUS: a pale gray limb, light gray haze over the ground in the distance.
 * @example
 * new Globe({ ellipsoid: MY_PLANET_ELLIPSOID, atmosphereEnabled: true, atmosphereParameters: MY_PLANET_ATMOSPHERE })
 */
export const MY_PLANET_ATMOSPHERE: MyPlanetAtmosphereParams = {
    ATMOS_HEIGHT: 30000,
    RAYLEIGH_SCALE: 0.12,
    MIE_SCALE: 0.05,
    GROUND_ALBEDO: 0.12,
    BOTTOM_RADIUS: MY_PLANET_RADIUS,
    EQUATORIAL_RADIUS: MY_PLANET_RADIUS,
    rayleighScatteringCoefficient_0: 0.9,
    rayleighScatteringCoefficient_1: 0.92,
    rayleighScatteringCoefficient_2: 0.95,
    mieScatteringCoefficient: 3.0,
    mieExtinctionCoefficient: 3.6,
    ozoneAbsorptionCoefficient_0: 0.02,
    ozoneAbsorptionCoefficient_1: 0.02,
    ozoneAbsorptionCoefficient_2: 0.02,
    SUN_INTENSITY: 1.0,
    scatteringColor: [1.0, 1.0, 1.0],
    ozoneDensityHeight: 10000,
    ozoneDensityWide: 10000
};
