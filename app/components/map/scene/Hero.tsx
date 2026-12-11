'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MathUtils, Mesh, type Group, type Material } from 'three';
import { MAX_HP, combat } from '../combat';
import { RECALL_MS, finishRecall, heroLive, mapStore, useMapState } from '../mapStore';
import { usePalette } from '../theme';
import { POIS, isInTallGrass, poiById } from '../world';
import HealthBar from './HealthBar';

const SPEED = 15;
const ENTER_RADIUS = 6;
const LEAVE_RADIUS = 9;

/** Open the card of a structure the hero walks up to; close it when they walk away. */
function updateProximity() {
    const s = mapStore.get();
    if (s.cardSource !== 'hero') return;

    let nearest: string | null = null;
    let best = ENTER_RADIUS;
    for (const poi of POIS) {
        const d = Math.hypot(poi.position[0] - heroLive.x, poi.position[1] - heroLive.z);
        if (d < best) {
            best = d;
            nearest = poi.id;
        }
    }

    // While walking to a clicked structure, keep its card rather than flicking past others.
    const heading = s.goalPoiId;
    if (nearest && nearest !== s.activePoiId && (!heading || heading === nearest)) {
        mapStore.set({ activePoiId: nearest, goalPoiId: null });
        return;
    }

    const active = poiById(s.activePoiId);
    if (active && heading !== active.id) {
        const d = Math.hypot(active.position[0] - heroLive.x, active.position[1] - heroLive.z);
        if (d > LEAVE_RADIUS) mapStore.set({ activePoiId: null });
    }
}

const heroHealth = () => combat.hp / MAX_HP;

/** An original little scout: round blue body, white hood, cape and a glowing staff. */
export default function Hero({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const root = useRef<Group>(null);
    const body = useRef<Group>(null);
    const staffTip = useRef<Mesh>(null);
    const opacity = useRef(1);
    const follower = useRef<Group>(null);
    const recallFx = useRef<Group>(null);
    const goal = useMapState((s) => s.heroGoal);
    const recallAt = useMapState((s) => s.recallAt);

    // Reduced motion: no channel to watch, the recall lands at once.
    useEffect(() => {
        if (reducedMotion && recallAt !== null) finishRecall();
    }, [reducedMotion, recallAt]);

    // Reduced motion: no walking animation, the hero simply appears at the goal.
    useEffect(() => {
        if (reducedMotion && goal) {
            heroLive.x = goal[0];
            heroLive.z = goal[1];
            updateProximity();
        }
    }, [reducedMotion, goal]);

    useFrame((state, delta) => {
        const group = root.current;
        if (!group) return;
        const dt = Math.min(delta, 0.1);
        const target = mapStore.get().heroGoal;
        let moving = false;

        if (target && !reducedMotion && !heroLive.dead) {
            const dx = target[0] - heroLive.x;
            const dz = target[1] - heroLive.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.05) {
                const step = Math.min(dist, SPEED * dt);
                heroLive.x += (dx / dist) * step;
                heroLive.z += (dz / dist) * step;
                const heading = Math.atan2(dx, dz);
                let turn = heading - group.rotation.y;
                turn = Math.atan2(Math.sin(turn), Math.cos(turn));
                group.rotation.y += turn * Math.min(1, dt * 12);
                moving = true;
            }
        }

        heroLive.moving = moving;
        // Turn once towards a skillshot just cast.
        if (heroLive.face !== null && !moving) {
            group.rotation.y = heroLive.face;
            heroLive.face = null;
        }
        group.visible = !heroLive.dead;
        if (follower.current) follower.current.visible = !heroLive.dead;
        group.position.set(heroLive.x, 0, heroLive.z);
        follower.current?.position.set(heroLive.x, 0, heroLive.z);

        // Recall channel: a column of light that fills up, then home.
        const channel = mapStore.get().recallAt;
        const k = channel === null ? -1 : (performance.now() - channel) / RECALL_MS;
        if (k >= 1) finishRecall();
        if (recallFx.current) {
            recallFx.current.visible = k >= 0 && k < 1;
            if (k >= 0) {
                const [ring, column] = recallFx.current.children;
                ring.rotation.z = state.clock.elapsedTime * 2;
                ring.scale.setScalar(1.4 - k * 0.5);
                column.scale.set(1 - k * 0.4, 0.2 + k * 1.6, 1 - k * 0.4);
                column.position.y = (0.2 + k * 1.6) * 2;
            }
        }

        if (body.current && !reducedMotion) {
            const t = state.clock.elapsedTime;
            const hop = moving ? Math.abs(Math.sin(t * 14)) * 0.35 : Math.sin(t * 2.4) * 0.06;
            body.current.position.y = hop;
            body.current.rotation.x = MathUtils.damp(body.current.rotation.x, moving ? 0.18 : 0, 8, dt);
        }
        if (staffTip.current && !reducedMotion) staffTip.current.rotation.y += dt * 3;

        // Half-hidden while standing in tall grass.
        const hidden = isInTallGrass(heroLive.x, heroLive.z) ? 0.38 : 1;
        opacity.current = reducedMotion ? hidden : MathUtils.damp(opacity.current, hidden, 10, dt);
        const alpha = opacity.current;
        group.traverse((obj) => {
            if (!(obj instanceof Mesh)) return;
            const material = obj.material as Material;
            material.transparent = true;
            material.opacity = alpha * (material.userData.baseOpacity ?? 1);
        });

        updateProximity();
    });

    return (
        <>
            <group ref={follower}>
                <HealthBar side="home" health={1} live={heroHealth} width={2.4} y={4.6} segments={5} />
                <group ref={recallFx} visible={false}>
                    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.25, 0]}>
                        <ringGeometry args={[1.5, 1.9, 6]} />
                        <meshBasicMaterial color={palette.blueLight} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
                    </mesh>
                    <mesh>
                        <cylinderGeometry args={[1.1, 1.3, 4, 12, 1, true]} />
                        <meshBasicMaterial color={palette.blueLight} transparent opacity={0.28} depthWrite={false} toneMapped={false} />
                    </mesh>
                </group>
            </group>
            <group ref={root}>
                {/* Soft contact shadow */}
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
                    <circleGeometry args={[0.95, 20]} />
                    <meshBasicMaterial color={palette.ink} transparent opacity={0.22} depthWrite={false} userData={{ baseOpacity: 0.22 }} />
                </mesh>
                <group ref={body} scale={1.5}>
                    <mesh position={[0, 1.05, 0]} castShadow>
                        <capsuleGeometry args={[0.62, 0.5, 6, 12]} />
                        <meshStandardMaterial color={palette.blue} roughness={0.5} />
                    </mesh>
                    {/* Hood */}
                    <mesh position={[0, 1.95, 0]} castShadow>
                        <sphereGeometry args={[0.56, 14, 10]} />
                        <meshStandardMaterial color={palette.white} roughness={0.6} />
                    </mesh>
                    <mesh position={[0, 2.55, -0.1]} rotation={[-0.35, 0, 0]} castShadow>
                        <coneGeometry args={[0.32, 0.6, 8]} />
                        <meshStandardMaterial color={palette.white} />
                    </mesh>
                    {/* Face and eyes */}
                    <mesh position={[0, 1.92, 0.36]}>
                        <sphereGeometry args={[0.36, 12, 8]} />
                        <meshStandardMaterial color="#ffe1c4" />
                    </mesh>
                    {[-1, 1].map((s) => (
                        <mesh key={s} position={[s * 0.13, 1.96, 0.69]}>
                            <sphereGeometry args={[0.055, 6, 6]} />
                            <meshBasicMaterial color={palette.ink} />
                        </mesh>
                    ))}
                    {/* Cape */}
                    <mesh position={[0, 1.15, -0.55]} rotation={[0.18, 0, 0]} castShadow>
                        <boxGeometry args={[1.0, 1.2, 0.08]} />
                        <meshStandardMaterial color={palette.blueDark} />
                    </mesh>
                    {/* Staff */}
                    <group position={[0.75, 0, 0.15]}>
                        <mesh position={[0, 1.3, 0]} castShadow>
                            <cylinderGeometry args={[0.06, 0.06, 2.4, 5]} />
                            <meshStandardMaterial color={palette.wood} />
                        </mesh>
                        <mesh ref={staffTip} position={[0, 2.65, 0]}>
                            <octahedronGeometry args={[0.24, 0]} />
                            <meshStandardMaterial color={palette.blueLight} emissive={palette.blue} emissiveIntensity={1.5} />
                        </mesh>
                    </group>
                </group>
            </group>
        </>
    );
}
