// Paints the island's top into a canvas: grass with soft variation, paved paths,
// a cobbled plaza, flower beds and the beach. Drawn once per theme.

import { CanvasTexture, SRGBColorSpace } from 'three';
import { BEACH_Z, BUILDINGS, ISLAND, ISLAND_D, ISLAND_W, PATHS, PATH_WIDTH, PLAZA, distanceToPaths, footprint, seededRandom, type Vec2 } from '../townPlan';
import type { TownPalette } from '../palette';

const WIDTH = 2048;
const HEIGHT = Math.round((WIDTH * ISLAND_D) / ISLAND_W);
const SCALE = WIDTH / ISLAND_W;

const px = (x: number) => (x - ISLAND.minX) * SCALE;
const pz = (z: number) => (z - ISLAND.minZ) * SCALE;

function dab(ctx: CanvasRenderingContext2D, x: number, z: number, r: number, color: string, alpha: number) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(px(x), pz(z), r * SCALE, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
}

function strokePath(ctx: CanvasRenderingContext2D, points: Vec2[], width: number, color: string) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width * SCALE;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(px(x), pz(z)) : ctx.lineTo(px(x), pz(z))));
    ctx.stroke();
}

export function paintTown(palette: TownPalette, maxAnisotropy: number): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    const rand = seededRandom(1207);

    // Grass, with broad light and dark patches.
    ctx.fillStyle = palette.grass;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 320; i++) {
        const x = ISLAND.minX + rand() * ISLAND_W;
        const z = ISLAND.minZ + rand() * ISLAND_D;
        dab(ctx, x, z, 1.5 + rand() * 4, rand() < 0.5 ? palette.grassDark : palette.grassLight, 0.18);
    }
    for (let i = 0; i < 5000; i++) {
        const x = ISLAND.minX + rand() * ISLAND_W;
        const z = ISLAND.minZ + rand() * ISLAND_D;
        dab(ctx, x, z, 0.12 + rand() * 0.25, rand() < 0.5 ? palette.grassDark : palette.grassLight, 0.35);
    }

    // Beach along the front, with a soft wavy edge.
    ctx.fillStyle = palette.sand;
    ctx.beginPath();
    ctx.moveTo(px(ISLAND.minX), pz(ISLAND.maxZ));
    for (let x = ISLAND.minX; x <= ISLAND.maxX; x += 1) ctx.lineTo(px(x), pz(BEACH_Z + Math.sin(x * 0.35) * 0.5 + Math.sin(x * 0.11) * 0.7));
    ctx.lineTo(px(ISLAND.maxX), pz(ISLAND.maxZ));
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 900; i++) {
        const x = ISLAND.minX + rand() * ISLAND_W;
        const z = BEACH_Z + 1 + rand() * (ISLAND.maxZ - BEACH_Z - 1);
        dab(ctx, x, z, 0.08 + rand() * 0.2, palette.sandDark, 0.45);
    }
    // Wet sand at the waterline.
    ctx.fillStyle = palette.sandDark;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, pz(ISLAND.maxZ - 1.2), WIDTH, HEIGHT);
    ctx.globalAlpha = 1;

    // Shade the grass round each building's footprint.
    for (const b of BUILDINGS) {
        const [x0, z0, x1, z1] = footprint(b, 1.2);
        ctx.fillStyle = palette.grassDark;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.roundRect(px(x0), pz(z0), (x1 - x0) * SCALE, (z1 - z0) * SCALE, 1.2 * SCALE);
        ctx.fill();
        ctx.globalAlpha = 1;
    }

    // Paths: an edge colour, then the paving, then joints.
    for (const path of PATHS) strokePath(ctx, path, PATH_WIDTH + 0.5, palette.pavingEdge);
    const plaza = PLAZA.center;
    ctx.fillStyle = palette.pavingEdge;
    ctx.beginPath();
    ctx.arc(px(plaza[0]), pz(plaza[1]), (PLAZA.radius + 0.3) * SCALE, 0, Math.PI * 2);
    ctx.fill();
    for (const path of PATHS) strokePath(ctx, path, PATH_WIDTH, palette.paving);
    ctx.fillStyle = palette.paving;
    ctx.beginPath();
    ctx.arc(px(plaza[0]), pz(plaza[1]), PLAZA.radius * SCALE, 0, Math.PI * 2);
    ctx.fill();

    // Cobble rings in the plaza.
    ctx.strokeStyle = palette.pavingEdge;
    ctx.lineWidth = 0.08 * SCALE;
    ctx.globalAlpha = 0.7;
    for (let r = 3.6; r < PLAZA.radius; r += 1.1) {
        ctx.beginPath();
        ctx.arc(px(plaza[0]), pz(plaza[1]), r * SCALE, 0, Math.PI * 2);
        ctx.stroke();
        const count = Math.round(r * 5);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + r;
            ctx.beginPath();
            ctx.moveTo(px(plaza[0] + Math.cos(a) * r), pz(plaza[1] + Math.sin(a) * r));
            ctx.lineTo(px(plaza[0] + Math.cos(a) * (r + 1.1)), pz(plaza[1] + Math.sin(a) * (r + 1.1)));
            ctx.stroke();
        }
    }
    ctx.globalAlpha = 1;

    // Paving stones speckle on the paths.
    for (let i = 0; i < 2600; i++) {
        const x = ISLAND.minX + rand() * ISLAND_W;
        const z = ISLAND.minZ + rand() * ISLAND_D;
        const onPlaza = Math.hypot(x - plaza[0], z - plaza[1]) < PLAZA.radius;
        if (!onPlaza && distanceToPaths([x, z]) > PATH_WIDTH / 2 - 0.2) continue;
        dab(ctx, x, z, 0.1 + rand() * 0.18, palette.pavingEdge, 0.5);
    }

    // Flower dots in the grass, kept off paths and the beach.
    const flowers = ['#ffffff', '#ffd35c', '#ff8fa3', '#b79cff'];
    for (let i = 0; i < 520; i++) {
        const x = ISLAND.minX + 2 + rand() * (ISLAND_W - 4);
        const z = ISLAND.minZ + 2 + rand() * (BEACH_Z - ISLAND.minZ - 3);
        if (distanceToPaths([x, z]) < PATH_WIDTH / 2 + 0.6) continue;
        if (Math.hypot(x - plaza[0], z - plaza[1]) < PLAZA.radius + 0.8) continue;
        dab(ctx, x, z, 0.14, flowers[Math.floor(rand() * flowers.length)], 0.9);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = Math.min(8, maxAnisotropy);
    // Map the extruded cap's shape coordinates (x, -z) onto the canvas.
    texture.repeat.set(1 / ISLAND_W, 1 / ISLAND_D);
    texture.offset.set(-ISLAND.minX / ISLAND_W, ISLAND.maxZ / ISLAND_D);
    return texture;
}

