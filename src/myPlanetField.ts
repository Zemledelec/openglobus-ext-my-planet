// Planet surface field: heights and albedo of points on the unit sphere. Runs in the workers, no og here.

export interface IMyPlanetSurfaceParams {
    /** Random seed, the terrain and the layer with the same seed have the same craters. */
    seed?: number;
    /** Largest crater radius, meters. */
    maxRadius?: number;
    /** Smallest crater radius, meters. */
    minRadius?: number;
    /** Craters in a cell of each size level, from 0 to 2. */
    density?: number;
}

export interface IMyPlanetFieldParams extends Required<IMyPlanetSurfaceParams> {
    /** Planet radius, meters. */
    radius: number;
}

export const MY_PLANET_SURFACE_DEFAULTS: Required<IMyPlanetSurfaceParams> = {
    seed: 1,
    maxRadius: 100000,
    minRadius: 0.3,
    density: 0.8
};

const SLOTS = 2;
const STRIDE = 7;
const QUARTER = Math.PI / 4;
const BASE_ALBEDO = 0.55;
const MAX_WAVELENGTH = 400000;
const MIN_WAVELENGTH = 0.02;
const HEIGHT_NOISE = 0.0015;
const SMALL_HEIGHT_NOISE = 0.008;
const ALBEDO_NOISE = 0.035;
const ALBEDO_NOISE_MAX_WAVELENGTH = 200000;
const MARIA_WAVELENGTH = 1500000;
const COMPOSITION_WAVELENGTH = 700000;
// Ridges and hills of the highlands around the maria
const MOUNTAIN_MAX_WAVELENGTH = 200000;
const HILLS_WAVELENGTH = 50000;
const MOUNTAIN_MIN_WAVELENGTH = 300;
const RIDGE_HEIGHT = 0.022;
const HILLS_HEIGHT = 0.02;
const MARIA_DEPTH = 2600;
const SHORE_UPLIFT = 2200;
// The ground is above zero, the atmosphere horizon is wrong below it
const BASE_HEIGHT = 4000;
const MIN_HEIGHT = 300;

// Normal, east and north of the cube faces the crater cells are on
const FACES = [
    [1, 0, 0, 0, 1, 0, 0, 0, 1],
    [-1, 0, 0, 0, -1, 0, 0, 0, 1],
    [0, 1, 0, -1, 0, 0, 0, 0, 1],
    [0, -1, 0, 1, 0, 0, 0, 0, 1],
    [0, 0, 1, 0, 1, 0, -1, 0, 0],
    [0, 0, -1, 0, 1, 0, 1, 0, 0]
];

function fmix(h: number): number {
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

const draw = (h: number, k: number) => fmix(h + Math.imul(k, 0x9e3779b9)) / 4294967296;

function lattice(x: number, y: number, z: number, s: number): number {
    let h = Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ Math.imul(z, 0xcb1ab31f) ^ s;
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
    return ((h ^ (h >>> 15)) >>> 0) / 2147483648 - 1;
}

// Value noise from -1 to 1
function noise(x: number, y: number, z: number, s: number): number {
    const xi = Math.floor(x),
        yi = Math.floor(y),
        zi = Math.floor(z);
    let fx = x - xi,
        fy = y - yi,
        fz = z - zi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    fz = fz * fz * (3 - 2 * fz);
    const a = lattice(xi, yi, zi, s),
        b = lattice(xi + 1, yi, zi, s),
        c = lattice(xi, yi + 1, zi, s),
        d = lattice(xi + 1, yi + 1, zi, s),
        e = lattice(xi, yi, zi + 1, s),
        f = lattice(xi + 1, yi, zi + 1, s),
        g = lattice(xi, yi + 1, zi + 1, s),
        h = lattice(xi + 1, yi + 1, zi + 1, s);
    const ab = a + (b - a) * fx,
        cd = c + (d - c) * fx,
        ef = e + (f - e) * fx,
        gh = g + (h - g) * fx,
        lo = ab + (cd - ab) * fy,
        hi = ef + (gh - ef) * fy;
    return lo + (hi - lo) * fz;
}

interface ISetup {
    params: IMyPlanetFieldParams;
    // Crater size levels: the largest radius and the cells along a face
    rmax: number[];
    cells: number[];
    wavelengths: number[];
}

const setups = new Map<string, ISetup>();

export function getSetup(params: IMyPlanetFieldParams): ISetup {
    const key = `${params.seed}/${params.radius}/${params.maxRadius}/${params.minRadius}/${params.density}`;
    let s = setups.get(key);
    if (!s) {
        const rmax = [],
            cells = [],
            wavelengths = [];
        for (let r = params.maxRadius; r >= params.minRadius; r *= 0.5) {
            rmax.push(r);
            // A cell is at least 4 radii wide anywhere on the face, so a crater and its rim reach the next cell only
            cells.push(Math.max(1, Math.floor((Math.PI * 0.5 * params.radius) / (6 * r))));
        }
        for (let w = MAX_WAVELENGTH; w >= MIN_WAVELENGTH; w *= 0.5) {
            wavelengths.push(w);
        }
        s = { params, rmax, cells, wavelengths };
        setups.set(key, s);
    }
    return s;
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * Adds the components of the field with the scale from lo to hi to out, heights in meters or albedo.
 * Components from lo to 2 * lo fade in when fade is true. Fresh gets the glow of the fresh craters with albedo.
 */
export function addField(
    P: Float64Array,
    count: number,
    setup: ISetup,
    lo: number,
    hi: number,
    fade: boolean,
    heights: boolean,
    out: Float32Array,
    fresh: Float32Array | null = null
) {
    const { seed, radius, density } = setup.params;

    // Positions of the points on the faces near them, from -1 to 1 on the face
    const uv: (Float64Array | null)[] = [],
        ranges: number[][] = [];
    for (let f = 0; f < 6; f++) {
        const F = FACES[f];
        let coords: Float64Array | null = null,
            umin = Infinity,
            umax = -Infinity,
            vmin = Infinity,
            vmax = -Infinity;
        for (let k = 0; k < count; k++) {
            const x = P[k * 3],
                y = P[k * 3 + 1],
                z = P[k * 3 + 2],
                d = x * F[0] + y * F[1] + z * F[2];
            if (d > 0.35) {
                coords ||= new Float64Array(count * 2).fill(NaN);
                const u = Math.atan((x * F[3] + y * F[4] + z * F[5]) / d) / QUARTER,
                    v = Math.atan((x * F[6] + y * F[7] + z * F[8]) / d) / QUARTER;
                coords[k * 2] = u;
                coords[k * 2 + 1] = v;
                umin = Math.min(umin, u);
                umax = Math.max(umax, u);
                vmin = Math.min(vmin, v);
                vmax = Math.max(vmax, v);
            }
        }
        uv.push(coords);
        ranges.push([umin, umax, vmin, vmax]);
    }

    for (let L = 0; L < setup.rmax.length; L++) {
        const rmax = setup.rmax[L];
        if (rmax < lo || rmax >= hi) continue;
        const w = fade ? Math.min(1, rmax / lo - 1) : 1;
        if (w <= 0) continue;
        const N = setup.cells[L];

        for (let f = 0; f < 6; f++) {
            const coords = uv[f];
            if (!coords) continue;
            const F = FACES[f],
                [umin, umax, vmin, vmax] = ranges[f],
                i0 = Math.max(0, Math.floor((umin + 1) * 0.5 * N) - 1),
                i1 = Math.min(N - 1, Math.floor((umax + 1) * 0.5 * N) + 1),
                j0 = Math.max(0, Math.floor((vmin + 1) * 0.5 * N) - 1),
                j1 = Math.min(N - 1, Math.floor((vmax + 1) * 0.5 * N) + 1);
            if (i0 > i1 || j0 > j1) continue;

            // Craters of the cells under the points: center, (R / r)², depth, freshness, central peak
            const wj = j1 - j0 + 1,
                T = new Float64Array((i1 - i0 + 1) * wj * SLOTS * STRIDE);
            for (let i = i0; i <= i1; i++) {
                for (let j = j0; j <= j1; j++) {
                    const h = fmix(fmix(fmix(seed + Math.imul(L * 6 + f + 1, 0x9e3779b1)) ^ i) + Math.imul(j, 0x27d4eb2d));
                    for (let s = 0; s < SLOTS; s++) {
                        const o = (((i - i0) * wj + (j - j0)) * SLOTS + s) * STRIDE;
                        if (draw(h, s * 8) * SLOTS >= density) continue;
                        const a = Math.tan((-1 + (2 * (i + draw(h, s * 8 + 1))) / N) * QUARTER),
                            b = Math.tan((-1 + (2 * (j + draw(h, s * 8 + 2))) / N) * QUARTER),
                            x = F[0] + a * F[3] + b * F[6],
                            y = F[1] + a * F[4] + b * F[7],
                            z = F[2] + a * F[5] + b * F[8],
                            n = 1 / Math.sqrt(x * x + y * y + z * z),
                            r = rmax * Math.pow(2, -draw(h, s * 8 + 3)),
                            fresh = draw(h, s * 8 + 4) ** 2;
                        T[o] = x * n;
                        T[o + 1] = y * n;
                        T[o + 2] = z * n;
                        T[o + 3] = (radius / r) ** 2;
                        // Large craters are shallow for their size, old ones are worn down
                        T[o + 4] = ((0.2 * r) / (1 + r / 15000)) * (0.35 + 0.65 * fresh);
                        T[o + 5] = fresh;
                        T[o + 6] = r > 10000 ? 0.3 : 0;
                    }
                }
            }

            for (let k = 0; k < count; k++) {
                const u = coords[k * 2];
                if (u !== u) continue;
                const px = P[k * 3],
                    py = P[k * 3 + 1],
                    pz = P[k * 3 + 2],
                    fu = (u + 1) * 0.5 * N,
                    fv = (coords[k * 2 + 1] + 1) * 0.5 * N,
                    i = Math.floor(fu),
                    j = Math.floor(fv),
                    ia = fu - i < 0.5 ? i - 1 : i + 1,
                    ja = fv - j < 0.5 ? j - 1 : j + 1;
                let sum = 0,
                    glow = 0;
                for (let c = 0; c < 4; c++) {
                    const ci = c & 1 ? ia : i,
                        cj = c & 2 ? ja : j;
                    if (ci < i0 || ci > i1 || cj < j0 || cj > j1) continue;
                    for (let s = 0; s < SLOTS; s++) {
                        const o = (((ci - i0) * wj + (cj - j0)) * SLOTS + s) * STRIDE,
                            inv = T[o + 3];
                        if (inv === 0) continue;
                        const dx = px - T[o],
                            dy = py - T[o + 1],
                            dz = pz - T[o + 2],
                            d2 = (dx * dx + dy * dy + dz * dz) * inv;
                        if (d2 >= 4) continue;
                        const d = Math.sqrt(d2),
                            rim = Math.exp(-((d - 1) * (d - 1)) / 0.04);
                        if (heights) {
                            const bowl = d < 1 ? d2 - 1 : 0,
                                peak = T[o + 6] ? T[o + 6] * Math.exp(-d2 / 0.015) : 0;
                            sum += T[o + 4] * (bowl + 0.25 * rim + peak);
                        } else {
                            const halo = 1 - d2 * 0.25,
                                g = T[o + 5] * halo * halo;
                            sum += (d < 1 ? -0.07 * (1 - d2) : 0) + 0.06 * rim + 0.26 * g;
                            glow += g;
                        }
                    }
                }
                out[k] += w * sum;
                if (fresh) fresh[k] += w * glow;
            }
        }
    }

    // Maria and their shores under the points
    let mask: Float32Array | null = null,
        shore: Float32Array | null = null;
    if (heights || hi === Infinity) {
        mask = new Float32Array(count);
        shore = new Float32Array(count);
        for (let k = 0; k < count; k++) {
            const n = mariaNoise(P, k, radius, seed);
            mask[k] = mariaMask(n);
            shore[k] = mariaShore(n);
        }
    }

    // Rough ground of every scale, the maria floors are smoother
    for (let o = 0; o < setup.wavelengths.length; o++) {
        const wl = setup.wavelengths[o],
            scale = wl * 0.5;
        if (scale < lo || scale >= hi) continue;
        const amp = heights ? (wl < 50 ? SMALL_HEIGHT_NOISE : HEIGHT_NOISE) * wl : wl <= ALBEDO_NOISE_MAX_WAVELENGTH ? ALBEDO_NOISE : 0;
        if (!amp) continue;
        const w = (fade ? Math.min(1, scale / lo - 1) : 1) * amp,
            m = radius / wl,
            s = seed * 7919 + o * 1013 + (heights ? 0 : 50021);
        for (let k = 0; k < count; k++) {
            const flat = heights ? 1 - 0.6 * mask![k] : 1;
            out[k] += w * flat * noise(P[k * 3] * m, P[k * 3 + 1] * m, P[k * 3 + 2] * m, s);
        }
    }

    // Ridges and rolling hills on the shores of the maria
    if (heights) {
        for (let o = 0; o < setup.wavelengths.length; o++) {
            const wl = setup.wavelengths[o],
                scale = wl * 0.5;
            if (wl > MOUNTAIN_MAX_WAVELENGTH || wl < MOUNTAIN_MIN_WAVELENGTH || scale < lo || scale >= hi) continue;
            const ridge = wl >= HILLS_WAVELENGTH,
                w = (fade ? Math.min(1, scale / lo - 1) : 1) * (ridge ? RIDGE_HEIGHT : HILLS_HEIGHT) * wl,
                m = radius / wl,
                s = seed * 6007 + o * 2027;
            for (let k = 0; k < count; k++) {
                const sh = shore![k];
                if (sh < 0.01) continue;
                const v = noise(P[k * 3] * m, P[k * 3 + 1] * m, P[k * 3 + 2] * m, s),
                    r = 1 - Math.abs(v);
                out[k] += w * sh * (ridge ? 2 * r * r - 0.6 : v);
            }
        }
    }

    // Dark lowlands of the maria
    if (hi === Infinity) {
        for (let k = 0; k < count; k++) {
            const ma = mask![k],
                sh = shore![k];
            out[k] += heights
                ? -MARIA_DEPTH * ma + SHORE_UPLIFT * sh + 600 * mariaNoise(P, k, radius, seed) * (1 - ma)
                : BASE_ALBEDO - 0.3 * ma + 0.04 * sh;
        }
    }
}

function mariaNoise(P: Float64Array, k: number, radius: number, seed: number): number {
    let n = 0,
        amp = 0.5;
    for (let o = 0; o < 3; o++) {
        const m = (radius / MARIA_WAVELENGTH) * (1 << o);
        n += amp * noise(P[k * 3] * m, P[k * 3 + 1] * m, P[k * 3 + 2] * m, seed * 104729 + o);
        amp *= 0.5;
    }
    return n;
}

const mariaMask = (n: number) => smooth((-0.08 - n) / 0.15);

// Highlands near the maria, it rises at the maria edge and fades away from them
const mariaShore = (n: number) => Math.exp(-(((n + 0.01) / 0.09) ** 2));

/**
 * Maria mask and their composition, from the orange basalts at 0 to the blue ones at 1.
 */
function getTints(P: Float64Array, count: number, params: IMyPlanetFieldParams): [Float32Array, Float32Array] {
    const { radius, seed } = params,
        mask = new Float32Array(count),
        comp = new Float32Array(count),
        m = radius / COMPOSITION_WAVELENGTH;
    for (let k = 0; k < count; k++) {
        mask[k] = mariaMask(mariaNoise(P, k, radius, seed));
        const c =
            noise(P[k * 3] * m, P[k * 3 + 1] * m, P[k * 3 + 2] * m, seed * 31 + 7) +
            0.5 * noise(P[k * 3] * m * 2, P[k * 3 + 1] * m * 2, P[k * 3 + 2] * m * 2, seed * 31 + 8);
        comp[k] = smooth(0.5 + c);
    }
    return [mask, comp];
}

// Mean distance between the neighbor points of the n x n grid, in meters
function gridSpacing(P: Float64Array, n: number, radius: number): number {
    const mid = n >> 1;
    let sum = 0;
    for (let k = 0; k < n - 1; k++) {
        for (const [a, b] of [
            [mid * n + k, mid * n + k + 1],
            [k * n + mid, (k + 1) * n + mid]
        ]) {
            sum += Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]);
        }
    }
    return (sum / (2 * (n - 1))) * radius;
}

// Points of the m x m grid at x = (col + offset) / cells of the n x n grid, from its corner points
function resample(P: Float64Array, n: number, m: number, cells: number, offset: number): Float64Array {
    const out = new Float64Array(m * m * 3),
        last = n - 2;
    for (let r = 0; r < m; r++) {
        const gy = ((r + offset) / cells) * (n - 1),
            y = Math.min(last, Math.floor(gy)),
            ty = gy - y;
        for (let c = 0; c < m; c++) {
            const gx = ((c + offset) / cells) * (n - 1),
                x = Math.min(last, Math.floor(gx)),
                tx = gx - x,
                a = (y * n + x) * 3,
                b = a + 3,
                d = a + n * 3,
                e = d + 3,
                o = (r * m + c) * 3;
            let len = 0;
            for (let q = 0; q < 3; q++) {
                const top = P[a + q] + (P[b + q] - P[a + q]) * tx,
                    bottom = P[d + q] + (P[e + q] - P[d + q]) * tx,
                    v = top + (bottom - top) * ty;
                out[o + q] = v;
                len += v * v;
            }
            len = 1 / Math.sqrt(len);
            out[o] *= len;
            out[o + 1] *= len;
            out[o + 2] *= len;
        }
    }
    return out;
}

/**
 * Heights of the n x n grid points, rows from north to south.
 */
export function getHeights(P: Float64Array, n: number, params: IMyPlanetFieldParams): Float32Array {
    const setup = getSetup(params),
        out = new Float32Array(n * n);
    addField(P, n * n, setup, 0.7 * gridSpacing(P, n, params.radius), Infinity, true, true, out);
    for (let k = 0; k < n * n; k++) {
        const h = out[k] + BASE_HEIGHT;
        // Deep pits go down to zero smoothly
        out[k] = h > MIN_HEIGHT ? h : MIN_HEIGHT * Math.exp(h / MIN_HEIGHT - 1);
    }
    return out;
}

// Color tints of the highlands, the orange and the blue maria and the fresh craters
const HIGHLANDS = [1.06, 1.0, 0.9];
const ORANGE_MARIA = [1.1, 0.97, 0.8];
const BLUE_MARIA = [0.84, 0.96, 1.18];
const FRESH = [0.98, 1.0, 1.05];
const MEAN_ALBEDO = 0.45;
const CONTRAST = 1.45;

function lerp(A: Float32Array, k: number, m: number, tx: number, ty: number): number {
    const top = A[k] + (A[k + 1] - A[k]) * tx,
        bottom = A[k + m] + (A[k + m + 1] - A[k + m]) * tx;
    return top + (bottom - top) * ty;
}

/**
 * RGBA pixels of the tile with the n x n grid of corner points.
 */
export function getColors(P: Float64Array, n: number, size: number, params: IMyPlanetFieldParams): Uint8ClampedArray {
    const setup = getSetup(params),
        pixel = (gridSpacing(P, n, params.radius) * (n - 1)) / size,
        split = 64 * pixel;

    // Large components are smooth over pixels, they are taken on a coarse grid
    const m = 2 * (n - 1) + 1,
        C = resample(P, n, m, m - 1, 0),
        coarse = new Float32Array(m * m),
        coarseFresh = new Float32Array(m * m),
        [mask, comp] = getTints(C, m * m, params);
    addField(C, m * m, setup, split, Infinity, false, false, coarse, coarseFresh);

    const fine = new Float32Array(size * size),
        fineFresh = new Float32Array(size * size);
    addField(resample(P, n, size, size, 0.5), size * size, setup, 0.7 * pixel, split, true, false, fine, fineFresh);

    const rgba = new Uint8ClampedArray(size * size * 4);
    for (let r = 0; r < size; r++) {
        const gy = ((r + 0.5) / size) * (m - 1),
            y = Math.min(m - 2, Math.floor(gy)),
            ty = gy - y;
        for (let c = 0; c < size; c++) {
            const gx = ((c + 0.5) / size) * (m - 1),
                x = Math.min(m - 2, Math.floor(gx)),
                tx = gx - x,
                k = y * m + x,
                p = r * size + c,
                albedo = lerp(coarse, k, m, tx, ty) + fine[p],
                a = Math.min(1, Math.max(0.03, MEAN_ALBEDO + (albedo - MEAN_ALBEDO) * CONTRAST)) * 255,
                ma = lerp(mask, k, m, tx, ty),
                co = lerp(comp, k, m, tx, ty),
                f = Math.min(1, 1.2 * (lerp(coarseFresh, k, m, tx, ty) + fineFresh[p])),
                o = p * 4;
            for (let q = 0; q < 3; q++) {
                const maria = ORANGE_MARIA[q] + (BLUE_MARIA[q] - ORANGE_MARIA[q]) * co,
                    ground = HIGHLANDS[q] + (maria - HIGHLANDS[q]) * ma;
                rgba[o + q] = a * (ground + (FRESH[q] - ground) * f);
            }
            rgba[o + 3] = 255;
        }
    }
    return rgba;
}
