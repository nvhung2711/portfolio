// Paints the board's ground into a canvas: layered grass dabs, worn dirt lanes with soft ragged
// edges, cracks and pebbles, clearings, and shadowed ledges under the jungle walls.
// Everything is drawn with seeded randomness, so the ground looks the same on every load.

import { CanvasTexture, Color, SRGBColorSpace } from 'three';
import type { Palette } from '../palette';
import {
    BASE_CENTER,
    BASE_RADIUS,
    GRASS_PATCHES,
    LANE_PATHS,
    LANE_WIDTH,
    MAP_SIZE,
    POIS,
    RIVAL_CENTER,
    RIVAL_RADIUS,
    RIVER_PATH,
    RIVER_WIDTH,
    WALL_PATHS,
    distanceToPath,
    seededRandom,
    type Vec2,
} from '../world';

const SIZE = 2048;
const SCALE = SIZE / MAP_SIZE;
const HALF = MAP_SIZE / 2;

type Ctx = CanvasRenderingContext2D;

const px = (v: number) => (v + HALF) * SCALE;
const len = (units: number) => units * SCALE;

function mix(a: string, b: string, k: number): string {
    return `#${new Color(a).lerp(new Color(b), k).getHexString()}`;
}

function shade(color: string, lightness: number): string {
    return `#${new Color(color).offsetHSL(0, 0, lightness).getHexString()}`;
}

/** A polyline split into short steps, each nudged sideways, so strokes look hand-drawn. */
function wobble(path: readonly Vec2[], step: number, amount: number, random: () => number): Vec2[] {
    const out: Vec2[] = [];
    for (let i = 1; i < path.length; i++) {
        const [ax, az] = path[i - 1];
        const [bx, bz] = path[i];
        const d = Math.hypot(bx - ax, bz - az);
        const n = Math.max(1, Math.ceil(d / step));
        const nx = -(bz - az) / d;
        const nz = (bx - ax) / d;
        for (let k = i === 1 ? 0 : 1; k <= n; k++) {
            const t = k / n;
            const j = k === 0 || k === n ? 0 : (random() - 0.5) * 2 * amount;
            out.push([ax + (bx - ax) * t + nx * j, az + (bz - az) * t + nz * j]);
        }
    }
    return out;
}

function strokePath(ctx: Ctx, path: readonly Vec2[], width: number, color: string, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = len(width);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    path.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(px(x), px(z)) : ctx.lineTo(px(x), px(z))));
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function dab(ctx: Ctx, x: number, z: number, rx: number, rz: number, angle: number, color: string, alpha: number) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(px(x), px(z), len(rx), len(rz), angle, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
}

function laneDistance(p: Vec2): number {
    return Math.min(...Object.values(LANE_PATHS).map((path) => distanceToPath(p, path)));
}

function paintGrass(ctx: Ctx, palette: Palette, random: () => number) {
    ctx.fillStyle = palette.grass;
    ctx.fillRect(0, 0, SIZE, SIZE);
    const tones = [palette.grassDeep, palette.grassLight, shade(palette.grass, -0.05), shade(palette.grassLight, 0.03), mix(palette.grass, palette.earth, 0.25)];
    // Broad soft patches, then smaller dabs on top.
    for (let i = 0; i < 260; i++) {
        const r = 3 + random() * 7;
        dab(ctx, (random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF, r, r * (0.5 + random() * 0.5), random() * Math.PI, tones[i % tones.length], 0.16 + random() * 0.14);
    }
    for (let i = 0; i < 4200; i++) {
        const r = 0.35 + random() * 1.3;
        dab(ctx, (random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF, r, r * (0.4 + random() * 0.5), random() * Math.PI, tones[Math.floor(random() * tones.length)], 0.18 + random() * 0.22);
    }
}

function paintJungleShade(ctx: Ctx, palette: Palette, random: () => number) {
    // Darker, denser ground in the jungle and along the walls, so lanes read as open paths.
    const dark = shade(palette.grassDeep, -0.08);
    for (let i = 0; i < 1400; i++) {
        const p: Vec2 = [(random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF];
        const d = laneDistance(p);
        if (d < LANE_WIDTH) continue;
        const r = 0.8 + random() * 2.2;
        dab(ctx, p[0], p[1], r, r * 0.7, random() * Math.PI, dark, Math.min(0.28, (d - LANE_WIDTH) * 0.03));
    }
    for (const wall of WALL_PATHS) {
        for (const [w, a] of [[7, 0.1], [5, 0.14], [3.4, 0.2]] as const) strokePath(ctx, wobble(wall, 1.5, 0.5, random), w, palette.ink, a);
        // Rock ledge: grey slabs with dark outlines beneath the 3D stones.
        for (const [x, z] of wobble(wall, 1.1, 0.4, random)) {
            const r = 0.9 + random() * 0.8;
            ctx.save();
            ctx.translate(px(x), px(z));
            ctx.rotate(random() * Math.PI);
            ctx.beginPath();
            const sides = 5 + Math.floor(random() * 3);
            for (let k = 0; k < sides; k++) {
                const a = (k / sides) * Math.PI * 2;
                const rr = len(r * (0.75 + random() * 0.35));
                if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
                else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fillStyle = mix(palette.stoneDark, palette.ink, 0.25);
            ctx.globalAlpha = 0.85;
            ctx.fill();
            ctx.lineWidth = len(0.14);
            ctx.strokeStyle = palette.ink;
            ctx.globalAlpha = 0.5;
            ctx.stroke();
            ctx.restore();
            ctx.globalAlpha = 1;
        }
    }
}

function paintClearings(ctx: Ctx, palette: Palette, random: () => number) {
    const worn = mix(palette.clearing, palette.lane, 0.35);
    for (const poi of POIS) {
        if (poi.kind !== 'camp' && poi.kind !== 'objective') continue;
        const [x, z] = poi.position;
        for (let i = 0; i < 26; i++) {
            const a = random() * Math.PI * 2;
            const r = random() * 3.4;
            dab(ctx, x + Math.cos(a) * r, z + Math.sin(a) * r, 1.2 + random() * 1.6, 0.9 + random(), random() * Math.PI, i % 3 ? worn : palette.clearing, 0.35);
        }
    }
    // Trampled dirt around both bases.
    for (const [[x, z], radius] of [[BASE_CENTER, BASE_RADIUS], [RIVAL_CENTER, RIVAL_RADIUS]] as const) {
        for (let i = 0; i < 90; i++) {
            const a = random() * Math.PI * 2;
            const r = radius + random() * 4.5;
            dab(ctx, x + Math.cos(a) * r, z + Math.sin(a) * r, 1 + random() * 1.8, 0.7 + random(), a, mix(palette.lane, palette.earth, 0.35 + random() * 0.3), 0.55);
        }
    }
    // Slightly lusher ground under the tall grass.
    for (const g of GRASS_PATCHES) dab(ctx, g.center[0], g.center[1], g.radius + 0.8, g.radius + 0.6, 0, shade(palette.tallGrass, -0.06), 0.5);
}

function paintLanes(ctx: Ctx, palette: Palette, random: () => number) {
    const dirt = mix(palette.lane, palette.earth, 0.28);
    const dirtDark = mix(palette.lane, palette.earth, 0.55);
    const dirtLight = shade(palette.lane, 0.04);
    for (const path of Object.values(LANE_PATHS)) {
        // Ragged, darker rim first, then the worn path, built up from several wobbly passes.
        for (let k = 0; k < 3; k++) strokePath(ctx, wobble(path, 2.2, 0.55, random), LANE_WIDTH + 1.6, dirtDark, 0.55);
        for (let k = 0; k < 3; k++) strokePath(ctx, wobble(path, 2.2, 0.45, random), LANE_WIDTH + 0.2, dirt, 0.8);
        strokePath(ctx, wobble(path, 3, 0.6, random), LANE_WIDTH * 0.55, dirtLight, 0.45);
    }

    // Texture inside the lanes: blotches, cracks, pebbles.
    for (let i = 0; i < 2600; i++) {
        const p: Vec2 = [(random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF];
        if (laneDistance(p) > LANE_WIDTH / 2) continue;
        const r = 0.3 + random() * 1.1;
        dab(ctx, p[0], p[1], r, r * 0.55, random() * Math.PI, random() < 0.5 ? dirtDark : dirtLight, 0.22);
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 900; i++) {
        const p: Vec2 = [(random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF];
        if (laneDistance(p) > LANE_WIDTH / 2 - 0.4) continue;
        if (random() < 0.35) {
            // Crack: a short zig-zag.
            ctx.strokeStyle = mix(dirtDark, palette.ink, 0.35);
            ctx.globalAlpha = 0.45;
            ctx.lineWidth = len(0.09);
            ctx.beginPath();
            let [x, z] = p;
            ctx.moveTo(px(x), px(z));
            const heading = random() * Math.PI;
            for (let k = 0; k < 3; k++) {
                x += Math.cos(heading + (random() - 0.5)) * 0.7;
                z += Math.sin(heading + (random() - 0.5)) * 0.7;
                ctx.lineTo(px(x), px(z));
            }
            ctx.stroke();
        } else {
            const r = 0.12 + random() * 0.22;
            dab(ctx, p[0], p[1], r, r * 0.8, 0, mix(palette.stone, palette.ink, 0.45), 0.8);
            dab(ctx, p[0] - r * 0.25, p[1] - r * 0.25, r * 0.7, r * 0.55, 0, palette.stone, 0.9);
        }
    }
    ctx.globalAlpha = 1;
}

function paintRiverBank(ctx: Ctx, palette: Palette) {
    // Damp darker earth hugging the sandy bank.
    strokePath(ctx, RIVER_PATH, RIVER_WIDTH + 6.5, mix(palette.grassDeep, palette.ink, 0.2), 0.35);
    strokePath(ctx, RIVER_PATH, RIVER_WIDTH + 4.6, mix(palette.sand, palette.earth, 0.4), 0.6);
}

function paintBlades(ctx: Ctx, palette: Palette, random: () => number) {
    // Short grass strokes and a few flowers, kept off the paths.
    const blades = [palette.grassLight, shade(palette.grassLight, 0.06), palette.grassDeep];
    ctx.lineCap = 'round';
    for (let i = 0; i < 5200; i++) {
        const p: Vec2 = [(random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF];
        const d = laneDistance(p);
        if (d < LANE_WIDTH / 2 - 0.3) continue;
        if (distanceToPath(p, RIVER_PATH) < RIVER_WIDTH / 2 + 1.6) continue;
        const [x, z] = p;
        ctx.strokeStyle = blades[Math.floor(random() * blades.length)];
        ctx.globalAlpha = 0.55 + random() * 0.3;
        ctx.lineWidth = len(0.07 + random() * 0.05);
        const h = 0.35 + random() * 0.45;
        const lean = (random() - 0.5) * 0.4;
        ctx.beginPath();
        ctx.moveTo(px(x), px(z));
        ctx.quadraticCurveTo(px(x + lean * 0.5), px(z - h * 0.6), px(x + lean), px(z - h));
        ctx.stroke();
    }
    const flowers = ['#f7e27a', '#ffffff', '#f3a6c8', '#a6c8ff'];
    for (let i = 0; i < 380; i++) {
        const p: Vec2 = [(random() * 2 - 1) * HALF, (random() * 2 - 1) * HALF];
        if (laneDistance(p) < LANE_WIDTH / 2 + 0.6) continue;
        if (distanceToPath(p, RIVER_PATH) < RIVER_WIDTH / 2 + 2) continue;
        dab(ctx, p[0], p[1], 0.1, 0.1, 0, flowers[i % flowers.length], 0.85);
    }
    ctx.globalAlpha = 1;
}

/** The painted ground for a palette. The caller owns (and disposes) the texture. */
export function paintGround(palette: Palette, maxAnisotropy: number): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    const random = seededRandom(2024);
    paintGrass(ctx, palette, random);
    paintJungleShade(ctx, palette, random);
    paintClearings(ctx, palette, random);
    paintRiverBank(ctx, palette);
    paintLanes(ctx, palette, random);
    paintBlades(ctx, palette, random);

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    return texture;
}
