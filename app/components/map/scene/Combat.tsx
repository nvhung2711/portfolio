'use client';

// Skillshot combat: the hero casts at the cursor, rival minions take damage, and once the hero
// has attacked, nearby rival minions and towers fire slow, dodgeable shots back.

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { InstancedMesh, Mesh, Object3D, Plane, Raycaster, Vector3 } from 'three';
import { COMBAT_WINDOW, MAX_FOCUS, MAX_HP, RESPAWN_SECONDS, combat, emitCombat, skillByKey, type SkillKey } from '../combat';
import { finishRecall, heroLive, mapStore } from '../mapStore';
import { usePalette } from '../theme';
import { BASE_CENTER, BASE_RADIUS, LANE_STRUCTURES, MAP_SIZE, distance } from '../world';
import { RIVAL_INDICES, damageMinion, mapTime, minionLive } from './Minions';

// Tuning ---------------------------------------------------------------------------

const BOLT = { speed: 42, range: 24, radius: 0.9, damage: 0.55, y: 1.5 };
const COMET = { speed: 30, range: 48, radius: 2, damage: 2, y: 2 };
const BURST = { range: 16, radius: 3.4, delay: 0.45, damage: 0.8 };
const DASH = { distance: 8, duration: 0.15 };
const MINION_SHOT = { speed: 13, range: 15, radius: 0.45, damage: 6, every: 2.4, reach: 10 };
const TOWER_SHOT = { speed: 17, range: 20, radius: 0.75, damage: 16, every: 2.2, reach: 12.5 };
const HERO_RADIUS = 0.9;
const FOCUS_REGEN = 9;
const HP_REGEN_SAFE = 5;

const PLAYER_MAX = 12;
const ENEMY_MAX = 32;
const BURST_MAX = 4;
const SPARK_MAX = 24;
const HALF = MAP_SIZE / 2 - 1.5;

interface Shot {
    active: boolean;
    kind: 'bolt' | 'comet' | 'minion' | 'tower';
    x: number;
    z: number;
    y0: number;
    dx: number;
    dz: number;
    speed: number;
    range: number;
    traveled: number;
    radius: number;
    damage: number;
    hit: Set<number>;
}

interface Burst {
    active: boolean;
    x: number;
    z: number;
    castAt: number;
    detonated: boolean;
}

interface Spark {
    active: boolean;
    x: number;
    z: number;
    y: number;
    at: number;
    size: number;
}

const newShot = (): Shot => ({ active: false, kind: 'bolt', x: 0, z: 0, y0: 0, dx: 0, dz: 0, speed: 0, range: 0, traveled: 0, radius: 0, damage: 0, hit: new Set() });

const RIVAL_TOWERS = LANE_STRUCTURES.filter((s) => s.side === 'rival' && s.role !== 'gate');

// Simulation state lives at module level: there is only one map on the page.
const shots: Shot[] = Array.from({ length: PLAYER_MAX + ENEMY_MAX }, newShot);
const bursts: Burst[] = Array.from({ length: BURST_MAX }, () => ({ active: false, x: 0, z: 0, castAt: 0, detonated: false }));
const sparks: Spark[] = Array.from({ length: SPARK_MAX }, () => ({ active: false, x: 0, z: 0, y: 0, at: 0, size: 1 }));
const nextFire = new Map<string, number>();
const dash = { active: false, fromX: 0, fromZ: 0, toX: 0, toZ: 0, at: 0 };

function spawnShot(kind: Shot['kind'], x: number, z: number, dx: number, dz: number) {
    const player = kind === 'bolt' || kind === 'comet';
    const pool = player ? shots.slice(0, PLAYER_MAX) : shots.slice(PLAYER_MAX);
    const shot = pool.find((s) => !s.active);
    if (!shot) return;
    const spec = kind === 'bolt' ? BOLT : kind === 'comet' ? COMET : kind === 'minion' ? MINION_SHOT : TOWER_SHOT;
    Object.assign(shot, {
        active: true,
        kind,
        x,
        z,
        y0: kind === 'tower' ? 8.3 : kind === 'minion' ? 1.2 : (spec as typeof BOLT).y,
        dx,
        dz,
        speed: spec.speed,
        range: spec.range,
        traveled: 0,
        radius: spec.radius,
        damage: spec.damage,
    });
    shot.hit.clear();
}

function spark(x: number, z: number, y: number, at: number, size = 1) {
    const s = sparks.find((p) => !p.active) ?? sparks[0];
    Object.assign(s, { active: true, x, z, y, at, size });
}

function aimDirection(maxRange: number): { dx: number; dz: number; dist: number } {
    let dx = combat.aim.x - heroLive.x;
    let dz = combat.aim.z - heroLive.z;
    let dist = Math.hypot(dx, dz);
    if (!combat.aim.valid || dist < 0.01) {
        dx = 1;
        dz = -1;
        dist = Math.SQRT2;
    }
    return { dx: dx / dist, dz: dz / dist, dist: Math.min(dist, maxRange) };
}

function cast(key: SkillKey, time: number) {
    const skill = skillByKey(key);
    if (combat.respawnAt !== null) return emitCombat({ type: 'denied', key, reason: 'dead' });
    if (time < combat.readyAt[key]) return emitCombat({ type: 'denied', key, reason: 'cooldown' });
    if (combat.focus < skill.cost) return emitCombat({ type: 'denied', key, reason: 'focus' });

    combat.focus -= skill.cost;
    combat.readyAt[key] = time + skill.cooldown;
    combat.aggroUntil = time + COMBAT_WINDOW;

    const range = key === 'W' ? BURST.range : key === 'E' ? DASH.distance : key === 'R' ? COMET.range : BOLT.range;
    const { dx, dz, dist } = aimDirection(range);
    heroLive.face = Math.atan2(dx, dz);

    // Casting stops walking and any recall, like the genre.
    const s = mapStore.get();
    if (s.heroGoal || s.recallAt !== null) mapStore.set({ heroGoal: null, goalPoiId: null, recallAt: null });

    if (key === 'Q') spawnShot('bolt', heroLive.x + dx, heroLive.z + dz, dx, dz);
    if (key === 'R') spawnShot('comet', heroLive.x + dx, heroLive.z + dz, dx, dz);
    if (key === 'W') {
        const b = bursts.find((p) => !p.active) ?? bursts[0];
        Object.assign(b, { active: true, x: heroLive.x + dx * dist, z: heroLive.z + dz * dist, castAt: time, detonated: false });
    }
    if (key === 'E') {
        const d = Math.max(dist, DASH.distance * 0.6);
        Object.assign(dash, {
            active: true,
            fromX: heroLive.x,
            fromZ: heroLive.z,
            toX: Math.max(-HALF, Math.min(HALF, heroLive.x + dx * d)),
            toZ: Math.max(-HALF, Math.min(HALF, heroLive.z + dz * d)),
            at: time,
        });
    }
    emitCombat({ type: 'cast', key, cooldown: skill.cooldown });
}

function hitMinions(x: number, z: number, radius: number, damage: number, time: number, skip?: Set<number>): number {
    let hits = 0;
    for (const i of RIVAL_INDICES) {
        const m = minionLive[i];
        if (m.phase !== 'walking' && m.phase !== 'fighting') continue;
        if (skip?.has(i)) continue;
        if (Math.hypot(m.x - x, m.z - z) > radius + 0.6) continue;
        skip?.add(i);
        hits++;
        if (damageMinion(i, damage, time)) combat.lastHits++;
        spark(m.x, m.z, 1.2, time, 0.8);
    }
    return hits;
}

function hurtHero(damage: number, time: number) {
    if (combat.respawnAt !== null || dash.active) return;
    combat.hp = Math.max(0, combat.hp - damage);
    combat.aggroUntil = Math.max(combat.aggroUntil, time + COMBAT_WINDOW * 0.5);
    spark(heroLive.x, heroLive.z, 1.6, time, 0.9);
    emitCombat({ type: 'hit', damage });
    if (combat.hp <= 0) {
        combat.respawnAt = time + RESPAWN_SECONDS;
        heroLive.dead = true;
        mapStore.set({ heroGoal: null, goalPoiId: null, recallAt: null });
        emitCombat({ type: 'death', respawnIn: RESPAWN_SECONDS });
    }
}

function step(time: number, dt: number) {
    combat.now = time;

    // Death and respawn.
    if (combat.respawnAt !== null) {
        if (time >= combat.respawnAt) {
            combat.respawnAt = null;
            combat.hp = MAX_HP;
            combat.focus = MAX_FOCUS;
            combat.aggroUntil = -1;
            heroLive.dead = false;
            finishRecall();
            emitCombat({ type: 'respawn' });
        }
        combat.queue.length = 0;
    }

    // Regeneration: focus always, health faster out of combat.
    combat.focus = Math.min(MAX_FOCUS, combat.focus + FOCUS_REGEN * dt);
    if (combat.respawnAt === null) combat.hp = Math.min(MAX_HP, combat.hp + (time > combat.aggroUntil ? HP_REGEN_SAFE : 0.6) * dt);

    while (combat.queue.length) cast(combat.queue.shift() as SkillKey, time);

    // Dash.
    if (dash.active) {
        const k = Math.min(1, (time - dash.at) / DASH.duration);
        heroLive.x = dash.fromX + (dash.toX - dash.fromX) * k;
        heroLive.z = dash.fromZ + (dash.toZ - dash.fromZ) * k;
        if (k >= 1) dash.active = false;
    }

    // Projectiles.
    for (const shot of shots) {
        if (!shot.active) continue;
        const move = shot.speed * dt;
        shot.x += shot.dx * move;
        shot.z += shot.dz * move;
        shot.traveled += move;
        if (shot.kind === 'bolt' || shot.kind === 'comet') {
            const hits = hitMinions(shot.x, shot.z, shot.radius, shot.damage, time, shot.hit);
            if (hits > 0 && shot.kind === 'bolt') shot.active = false;
        } else if (Math.hypot(shot.x - heroLive.x, shot.z - heroLive.z) < shot.radius + HERO_RADIUS && combat.respawnAt === null && !dash.active) {
            hurtHero(shot.damage, time);
            shot.active = false;
        }
        if (shot.traveled > shot.range || Math.abs(shot.x) > HALF + 3 || Math.abs(shot.z) > HALF + 3) {
            if (shot.active && (shot.kind === 'bolt' || shot.kind === 'comet')) spark(shot.x, shot.z, 0.4, time, shot.kind === 'comet' ? 1.6 : 0.7);
            shot.active = false;
        }
    }

    // Area bursts.
    for (const b of bursts) {
        if (!b.active) continue;
        if (!b.detonated && time - b.castAt >= BURST.delay) {
            b.detonated = true;
            hitMinions(b.x, b.z, BURST.radius, BURST.damage, time);
            spark(b.x, b.z, 0.3, time, 2.6);
        }
        if (time - b.castAt > BURST.delay + 0.3) b.active = false;
    }

    // Enemies fight back only after the hero has attacked, and never inside the home base.
    const safe = distance([heroLive.x, heroLive.z], BASE_CENTER) < BASE_RADIUS + 3;
    if (time < combat.aggroUntil && combat.respawnAt === null && !safe) {
        for (const i of RIVAL_INDICES) {
            const m = minionLive[i];
            if (m.phase !== 'walking' && m.phase !== 'fighting') continue;
            const d = Math.hypot(m.x - heroLive.x, m.z - heroLive.z);
            if (d > MINION_SHOT.reach) continue;
            const key = `m${i}`;
            const due = nextFire.get(key) ?? time + (i % 7) * 0.3;
            if (time >= due) {
                spawnShot('minion', m.x, m.z, (heroLive.x - m.x) / d, (heroLive.z - m.z) / d);
                nextFire.set(key, time + MINION_SHOT.every + (i % 5) * 0.35);
            } else if (!nextFire.has(key)) {
                nextFire.set(key, due);
            }
        }
        for (const tower of RIVAL_TOWERS) {
            const [tx, tz] = tower.position;
            const d = Math.hypot(tx - heroLive.x, tz - heroLive.z);
            if (d > TOWER_SHOT.reach) continue;
            const due = nextFire.get(tower.id) ?? time + 0.6;
            if (time >= due) {
                spawnShot('tower', tx, tz, (heroLive.x - tx) / d, (heroLive.z - tz) / d);
                nextFire.set(tower.id, time + TOWER_SHOT.every);
            } else if (!nextFire.has(tower.id)) {
                nextFire.set(tower.id, due);
            }
        }
    } else if (time >= combat.aggroUntil) {
        nextFire.clear();
    }

    for (const s of sparks) if (s.active && time - s.at > 0.35) s.active = false;
}

// Rendering ------------------------------------------------------------------------

const dummy = new Object3D();
const raycaster = new Raycaster();
const ground = new Plane(new Vector3(0, 1, 0), 0);
const hit = new Vector3();

function hide(mesh: InstancedMesh, i: number) {
    dummy.position.set(0, -50, 0);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
}

export default function Combat() {
    const palette = usePalette();
    const bolts = useRef<InstancedMesh>(null);
    const orbs = useRef<InstancedMesh>(null);
    const rings = useRef<InstancedMesh>(null);
    const blasts = useRef<InstancedMesh>(null);
    const fx = useRef<InstancedMesh>(null);
    const reticle = useRef<Mesh>(null);

    useFrame((state, delta) => {
        const time = mapTime(state.clock.elapsedTime, false);
        const dt = Math.min(delta, 0.05);

        raycaster.setFromCamera(state.pointer, state.camera);
        combat.aim.valid = raycaster.ray.intersectPlane(ground, hit) !== null;
        if (combat.aim.valid) {
            combat.aim.x = hit.x;
            combat.aim.z = hit.z;
        }

        step(time, dt);

        // Player bolts and comets: stretched along their flight.
        if (bolts.current) {
            for (let i = 0; i < PLAYER_MAX; i++) {
                const s = shots[i];
                if (!s.active) {
                    hide(bolts.current, i);
                    continue;
                }
                const size = s.kind === 'comet' ? 2.2 : 1;
                dummy.position.set(s.x, s.y0, s.z);
                dummy.rotation.set(0, Math.atan2(s.dx, s.dz), 0);
                dummy.scale.set(size, size, size * 2.6);
                dummy.updateMatrix();
                bolts.current.setMatrixAt(i, dummy.matrix);
            }
            bolts.current.instanceMatrix.needsUpdate = true;
        }

        // Enemy orbs: tower shots arc down from the crystal.
        if (orbs.current) {
            for (let i = 0; i < ENEMY_MAX; i++) {
                const s = shots[PLAYER_MAX + i];
                if (!s.active) {
                    hide(orbs.current, i);
                    continue;
                }
                const k = Math.min(1, s.traveled / 7);
                const y = s.kind === 'tower' ? s.y0 + (1.3 - s.y0) * k : s.y0;
                dummy.position.set(s.x, y, s.z);
                dummy.rotation.set(time * 4, time * 3, 0);
                dummy.scale.setScalar(s.kind === 'tower' ? 1.7 : 1);
                dummy.updateMatrix();
                orbs.current.setMatrixAt(i, dummy.matrix);
            }
            orbs.current.instanceMatrix.needsUpdate = true;
        }

        // Burst telegraph rings fill in, then a flash.
        if (rings.current && blasts.current) {
            bursts.forEach((b, i) => {
                if (!b.active) {
                    hide(rings.current as InstancedMesh, i);
                    hide(blasts.current as InstancedMesh, i);
                    return;
                }
                const k = Math.min(1, (time - b.castAt) / BURST.delay);
                dummy.position.set(b.x, 0.3, b.z);
                dummy.rotation.set(-Math.PI / 2, 0, time * 2);
                dummy.scale.setScalar(b.detonated ? 0 : 1);
                dummy.updateMatrix();
                (rings.current as InstancedMesh).setMatrixAt(i, dummy.matrix);
                dummy.scale.setScalar(b.detonated ? 1.15 : k);
                dummy.updateMatrix();
                (blasts.current as InstancedMesh).setMatrixAt(i, dummy.matrix);
            });
            rings.current.instanceMatrix.needsUpdate = true;
            blasts.current.instanceMatrix.needsUpdate = true;
        }

        // Impact sparks: quick expanding stars.
        if (fx.current) {
            sparks.forEach((s, i) => {
                if (!s.active) return hide(fx.current as InstancedMesh, i);
                const k = (time - s.at) / 0.35;
                dummy.position.set(s.x, s.y, s.z);
                dummy.rotation.set(k * 2, k * 3, 0);
                dummy.scale.setScalar(s.size * (0.4 + k * 1.2) * (1 - k * 0.6));
                dummy.updateMatrix();
                (fx.current as InstancedMesh).setMatrixAt(i, dummy.matrix);
            });
            fx.current.instanceMatrix.needsUpdate = true;
        }

        // Cursor reticle while in combat.
        if (reticle.current) {
            const show = time < combat.aggroUntil && combat.aim.valid && combat.respawnAt === null;
            reticle.current.visible = show;
            if (show) {
                reticle.current.position.set(combat.aim.x, 0.3, combat.aim.z);
                reticle.current.rotation.z = time * 1.5;
            }
        }
    });

    return (
        <group>
            <instancedMesh ref={bolts} args={[undefined, undefined, PLAYER_MAX]} frustumCulled={false}>
                <sphereGeometry args={[0.45, 10, 8]} />
                <meshStandardMaterial color={palette.blueLight} emissive={palette.blue} emissiveIntensity={2.4} toneMapped={false} />
            </instancedMesh>
            <instancedMesh ref={orbs} args={[undefined, undefined, ENEMY_MAX]} frustumCulled={false}>
                <icosahedronGeometry args={[0.45, 0]} />
                <meshStandardMaterial color={palette.rivalLight} emissive={palette.rival} emissiveIntensity={2} toneMapped={false} flatShading />
            </instancedMesh>
            <instancedMesh ref={rings} args={[undefined, undefined, BURST_MAX]} frustumCulled={false}>
                <ringGeometry args={[BURST.radius - 0.25, BURST.radius, 40]} />
                <meshBasicMaterial color={palette.blueLight} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
            </instancedMesh>
            <instancedMesh ref={blasts} args={[undefined, undefined, BURST_MAX]} frustumCulled={false}>
                <circleGeometry args={[BURST.radius, 40]} />
                <meshBasicMaterial color={palette.blueLight} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
            </instancedMesh>
            <instancedMesh ref={fx} args={[undefined, undefined, SPARK_MAX]} frustumCulled={false}>
                <octahedronGeometry args={[0.6, 0]} />
                <meshBasicMaterial color="#fff6d0" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
            </instancedMesh>
            <mesh ref={reticle} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
                <ringGeometry args={[0.7, 0.9, 4]} />
                <meshBasicMaterial color={palette.white} transparent opacity={0.8} depthWrite={false} />
            </mesh>
        </group>
    );
}
