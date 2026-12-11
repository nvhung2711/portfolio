'use client';

import { useFrame } from '@react-three/fiber';
import { useRef, type RefObject } from 'react';
import { InstancedMesh, Mesh, Object3D, type Camera } from 'three';
import { battleLive } from '../mapStore';
import { usePalette } from '../theme';
import { LANE_PATHS, LANE_STRUCTURES, distance, pathLength, sampleAlong, seededRandom, type LaneId, type Side } from '../world';

// Ambient lane fights. Everything is a pure function of time, so a frozen frame (reduced motion)
// shows the same believable moment on every load, and nothing accumulates state.

const SPEED = 3.4;
const WAVE_EVERY = 9;
const PER_WAVE = 3;
/** How long a clash lasts at most before the last minion of each wave falls. */
const FIGHT = 5;
const DYING = 0.35;
const COIN_TIME = 0.9;
// When motion is reduced, the waves are frozen at this moment: mid-fight on the lanes.
const FROZEN_TIME = 23.5;

/** Where on each lane (fraction from home) the waves meet. Top leans towards us, bot towards them. */
const CLASH_AT: Record<LaneId, number> = { top: 0.43, mid: 0.5, bot: 0.57 };
const LANES: LaneId[] = ['top', 'mid', 'bot'];

interface Walker {
    side: Side;
    lane: LaneId;
    /** Seconds from leaving base to reaching the clash. */
    walk: number;
    /** Time (mod cycle) at which this walker leaves base. */
    spawn: number;
    cycle: number;
    /** Seconds into the fight at which this minion falls. */
    dies: number;
    lateral: number;
    rank: number;
}

function buildWalkers(): Walker[] {
    const random = seededRandom(77);
    const walkers: Walker[] = [];
    LANES.forEach((lane, laneIndex) => {
        const length = pathLength(LANE_PATHS[lane]);
        const walkHome = (length * CLASH_AT[lane]) / SPEED;
        const walkRival = (length * (1 - CLASH_AT[lane])) / SPEED;
        const cycle = Math.ceil((Math.max(walkHome, walkRival) + FIGHT + DYING + 1) / WAVE_EVERY) * WAVE_EVERY;
        const waves = cycle / WAVE_EVERY;
        for (let w = 0; w < waves; w++) {
            // Both sides reach the clash together, so they really meet.
            const arrive = w * WAVE_EVERY + laneIndex * 2.7;
            for (const side of ['home', 'rival'] as Side[]) {
                const walk = side === 'home' ? walkHome : walkRival;
                for (let m = 0; m < PER_WAVE; m++) {
                    walkers.push({
                        side,
                        lane,
                        walk,
                        spawn: arrive - walk - m * 0.45,
                        cycle,
                        dies: FIGHT * (0.35 + random() * 0.65),
                        lateral: (m - 1) * 1.2,
                        rank: m,
                    });
                }
            }
        }
    });
    return walkers;
}

const WALKERS = buildWalkers();
const SIDE_INDICES: Record<Side, number[]> = {
    home: WALKERS.flatMap((w, i) => (w.side === 'home' ? [i] : [])),
    rival: WALKERS.flatMap((w, i) => (w.side === 'rival' ? [i] : [])),
};

export type MinionPhase = 'walking' | 'fighting' | 'dying' | 'gone';

export interface MinionState {
    phase: MinionPhase;
    x: number;
    z: number;
    yaw: number;
    health: number;
    /** 0..1: grows in when leaving base, shrinks out when dying. */
    scale: number;
    /** Seconds since the hero last-hit it, while its gold coin shows, else -1. */
    coin: number;
}

/** Damage the hero has dealt, per walker, for the walk-and-fight cycle it happened in. */
interface Wound {
    cycle: number;
    loss: number;
    diedAt: number | null;
}
const wounds = new Map<number, Wound>();

function cycleOf(w: Walker, time: number): number {
    return Math.floor((time - w.spawn) / w.cycle);
}

/** Where a walker is and what it is doing at `time`. */
function minionAt(w: Walker, index: number, time: number, out: MinionState): MinionState {
    const local = (((time - w.spawn) % w.cycle) + w.cycle) % w.cycle;
    const forward = w.side === 'home' ? 1 : -1;
    const clash = CLASH_AT[w.lane];
    const path = LANE_PATHS[w.lane];
    out.coin = -1;

    let t: number;
    if (local < w.walk) {
        const k = local / w.walk;
        t = w.side === 'home' ? k * clash : 1 - k * (1 - clash);
        out.phase = 'walking';
        out.health = 1;
        out.scale = Math.min(1, local * 3);
    } else {
        // Hold a little short of the clash point, facing the other wave.
        t = clash - (forward * (1.1 + w.rank * 0.15)) / pathLength(path);
        const fight = local - w.walk;
        if (fight < w.dies) {
            out.phase = 'fighting';
            out.health = 1 - (fight / w.dies) * 0.92;
            out.scale = 1;
        } else if (fight < w.dies + DYING) {
            out.phase = 'dying';
            out.health = 0;
            out.scale = 1 - (fight - w.dies) / DYING;
        } else {
            out.phase = 'gone';
            out.health = 0;
            out.scale = 0;
        }
    }

    // The hero's hits: lower health, or an early death with a gold coin.
    const wound = wounds.get(index);
    if (wound && wound.cycle === cycleOf(w, time) && out.phase !== 'gone') {
        if (wound.diedAt === null) {
            out.health = Math.max(0.03, out.health - wound.loss);
        } else {
            const since = time - wound.diedAt;
            out.health = 0;
            out.phase = since < DYING ? 'dying' : 'gone';
            out.scale = since < DYING ? 1 - since / DYING : 0;
            if (since < COIN_TIME) out.coin = since;
        }
    }

    const { point, dir } = sampleAlong(path, t);
    let x = point[0] - dir[1] * w.lateral * forward;
    let z = point[1] + dir[0] * w.lateral * forward;
    if (out.phase === 'fighting') {
        // Lunge at the enemy line.
        const lunge = Math.max(0, Math.sin(time * 6 + w.rank * 2.1 + (forward > 0 ? 0 : 1.4))) * 0.35 * forward;
        x += dir[0] * lunge;
        z += dir[1] * lunge;
    }
    out.x = x;
    out.z = z;
    out.yaw = Math.atan2(dir[0] * forward, dir[1] * forward);
    return out;
}

/** Live minion states, refreshed every frame, for towers and the hero's skillshots to aim at. */
export const minionLive: MinionState[] = WALKERS.map(() => ({ phase: 'gone', x: 0, z: 0, yaw: 0, health: 0, scale: 0, coin: -1 }));

export { FROZEN_TIME };

/** Indices into minionLive of the rival side's minions: the hero's targets. */
export const RIVAL_INDICES = SIDE_INDICES.rival;

/** Minion health is 0..1; hero damage is in the same units. Returns true on a last hit. */
export function damageMinion(index: number, amount: number, time: number): boolean {
    const w = WALKERS[index];
    const state = minionLive[index];
    if (state.phase !== 'walking' && state.phase !== 'fighting') return false;
    const cycle = cycleOf(w, time);
    const wound = wounds.get(index);
    const current = wound && wound.cycle === cycle ? wound : { cycle, loss: 0, diedAt: null };
    current.loss += amount;
    const killed = state.health - amount <= 0;
    if (killed) current.diedAt = time;
    wounds.set(index, current);
    return killed;
}

/** The map's clock: frozen at one moment when motion is reduced. */
export function mapTime(elapsed: number, reducedMotion: boolean): number {
    return reducedMotion ? FROZEN_TIME : elapsed + FROZEN_TIME;
}

const BAR_WIDTH = 1.3;
const BAR_INNER = 1.18;
const dummy = new Object3D();

interface WaveRefs {
    bodies: RefObject<InstancedMesh | null>;
    hats: RefObject<InstancedMesh | null>;
    barBg: RefObject<InstancedMesh | null>;
    barFill: RefObject<InstancedMesh | null>;
    coins: RefObject<InstancedMesh | null>;
}

function placeWave(side: Side, refs: WaveRefs, time: number, camera: Camera) {
    SIDE_INDICES[side].forEach((walkerIndex, i) => {
        const s = minionAt(WALKERS[walkerIndex], walkerIndex, time, minionLive[walkerIndex]);
        const hop = s.phase === 'walking' ? Math.abs(Math.sin(time * 9 + i)) * 0.18 : 0;
        const tip = s.phase === 'dying' ? (1 - s.scale) * 1.2 : 0;

        dummy.position.set(s.x, 0.55 + hop, s.z);
        dummy.rotation.set(tip, s.yaw, 0);
        dummy.scale.setScalar(s.scale);
        dummy.updateMatrix();
        refs.bodies.current?.setMatrixAt(i, dummy.matrix);
        dummy.position.y = 1.25 + hop;
        dummy.updateMatrix();
        refs.hats.current?.setMatrixAt(i, dummy.matrix);

        // Health bar, billboarded to the camera, fill anchored on the left.
        const bar = s.phase === 'walking' || s.phase === 'fighting' ? 1 : 0;
        dummy.position.set(s.x, 2.2 + hop, s.z);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.setScalar(bar);
        dummy.updateMatrix();
        refs.barBg.current?.setMatrixAt(i, dummy.matrix);
        dummy.translateX(-(1 - s.health) * BAR_INNER * 0.5 * bar);
        dummy.scale.set(Math.max(0.001, s.health) * bar, bar, bar);
        dummy.updateMatrix();
        refs.barFill.current?.setMatrixAt(i, dummy.matrix);

        // Gold coin rising from a fallen rival minion.
        const k = s.coin >= 0 ? s.coin / COIN_TIME : -1;
        dummy.position.set(s.x, 1.2 + Math.max(0, k) * 1.8, s.z);
        dummy.rotation.set(Math.PI / 2, 0, time * 8);
        dummy.scale.setScalar(k >= 0 ? Math.min(1, (1 - k) * 4) : 0);
        dummy.updateMatrix();
        refs.coins.current?.setMatrixAt(i, dummy.matrix);
    });
    for (const ref of [refs.bodies, refs.hats, refs.barBg, refs.barFill, refs.coins]) {
        if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    }
}

function Wave({ side, reducedMotion }: { side: Side; reducedMotion: boolean }) {
    const palette = usePalette();
    const bodies = useRef<InstancedMesh>(null);
    const hats = useRef<InstancedMesh>(null);
    const barBg = useRef<InstancedMesh>(null);
    const barFill = useRef<InstancedMesh>(null);
    const coins = useRef<InstancedMesh>(null);
    const count = SIDE_INDICES[side].length;

    useFrame((state) => {
        placeWave(side, { bodies, hats, barBg, barFill, coins }, mapTime(state.clock.elapsedTime, reducedMotion), state.camera);
    });

    const body = side === 'home' ? palette.blue : palette.rival;
    const hat = side === 'home' ? palette.white : palette.rivalDark;

    return (
        <group>
            <instancedMesh ref={bodies} args={[undefined, undefined, count]} castShadow frustumCulled={false}>
                <cylinderGeometry args={[0.45, 0.55, 0.9, 8]} />
                <meshStandardMaterial color={body} roughness={0.6} />
            </instancedMesh>
            <instancedMesh ref={hats} args={[undefined, undefined, count]} castShadow frustumCulled={false}>
                {side === 'home' ? <coneGeometry args={[0.42, 0.55, 8]} /> : <boxGeometry args={[0.62, 0.36, 0.62]} />}
                <meshStandardMaterial color={hat} roughness={0.6} />
            </instancedMesh>
            <instancedMesh ref={barBg} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={10}>
                <planeGeometry args={[BAR_WIDTH, 0.26]} />
                <meshBasicMaterial color={palette.ink} transparent opacity={0.85} depthWrite={false} depthTest={false} />
            </instancedMesh>
            <instancedMesh ref={barFill} args={[undefined, undefined, count]} frustumCulled={false} renderOrder={11}>
                <planeGeometry args={[BAR_INNER, 0.16]} />
                <meshBasicMaterial
                    color={side === 'home' ? palette.hpHome : palette.hpRival}
                    transparent
                    depthWrite={false}
                    depthTest={false}
                    toneMapped={false}
                />
            </instancedMesh>
            {side === 'rival' && (
                <instancedMesh ref={coins} args={[undefined, undefined, count]} frustumCulled={false}>
                    <cylinderGeometry args={[0.32, 0.32, 0.1, 12]} />
                    <meshStandardMaterial color="#ffc93c" emissive="#ffb000" emissiveIntensity={0.8} metalness={0.4} roughness={0.3} />
                </instancedMesh>
            )}
        </group>
    );
}

// Towers -----------------------------------------------------------------------

const TOWER_RANGE = 11;
const SHOT_EVERY = 1.3;
const SHOT_FLIGHT = 0.55;
const TOWER_EYE_Y = 8.3;

/** Towers within range of a clash point, with the enemy minions they can hit. */
const GUNNERS = LANE_STRUCTURES.filter((s) => s.role === 'tower' && s.lane).flatMap((tower) => {
    const lane = tower.lane as LaneId;
    const clash = sampleAlong(LANE_PATHS[lane], CLASH_AT[lane]).point;
    if (distance(tower.position, clash) > TOWER_RANGE) return [];
    const enemy: Side = tower.side === 'home' ? 'rival' : 'home';
    return [{ tower, targets: SIDE_INDICES[enemy].filter((i) => WALKERS[i].lane === lane) }];
});

/** Homing bolts from towers at the enemy minions in range. */
function TowerShots({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const bolts = useRef<Mesh[]>([]);

    useFrame((state) => {
        const time = mapTime(state.clock.elapsedTime, reducedMotion);
        battleLive.time = time;
        GUNNERS.forEach((gunner, g) => {
            const bolt = bolts.current[g];
            if (!bolt) return;
            const target = gunner.targets.map((i) => minionLive[i]).find((m) => m.phase === 'fighting');
            const k = ((time + g * 0.4) % SHOT_EVERY) / SHOT_FLIGHT;
            bolt.visible = Boolean(target) && k <= 1;
            if (!target || k > 1) return;
            const [fx, fz] = gunner.tower.position;
            bolt.position.set(
                fx + (target.x - fx) * k,
                TOWER_EYE_Y + (0.9 - TOWER_EYE_Y) * k + Math.sin(k * Math.PI) * 1.2,
                fz + (target.z - fz) * k,
            );
            bolt.scale.setScalar(k > 0.92 ? 1.8 : 1);
        });
    });

    return (
        <>
            {GUNNERS.map((gunner, g) => {
                const color = gunner.tower.side === 'home' ? palette.blueLight : palette.rivalLight;
                return (
                    <mesh
                        key={gunner.tower.id}
                        ref={(mesh) => {
                            if (mesh) bolts.current[g] = mesh;
                        }}
                        visible={false}
                    >
                        <icosahedronGeometry args={[0.42, 0]} />
                        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={2.2} toneMapped={false} />
                    </mesh>
                );
            })}
        </>
    );
}

/** Minion waves from both bases clashing on every lane, with the nearest towers joining in. */
export default function Minions({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <>
            <Wave side="home" reducedMotion={reducedMotion} />
            <Wave side="rival" reducedMotion={reducedMotion} />
            <TowerShots reducedMotion={reducedMotion} />
        </>
    );
}
