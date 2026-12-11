'use client';

// The hero: a small original character in a blue hoodie. Walks routes the store gives it
// (building doors, clicked spots) and, as an extra, can be steered with WASD or the arrow keys.

import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group, Mesh } from 'three';
import { SECTION_BUILDINGS, doorPoint, isWalkable } from '../townPlan';
import { useTownPalette } from '../palette';
import { hero, townStore, useTown } from '../store';

const SPEED = 7.5;
const TURN = 12;
const DOOR_REACH = 2.6;

/** Keys held right now, for WASD walking. */
const held = new Set<string>();

function useWalkKeys() {
    useEffect(() => {
        const ignore = (e: KeyboardEvent) => {
            const el = e.target as HTMLElement | null;
            return e.metaKey || e.ctrlKey || e.altKey || !!(el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)));
        };
        const down = (e: KeyboardEvent) => {
            if (ignore(e) || window.scrollY > window.innerHeight / 2) return;
            const k = e.key.toLowerCase();
            if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
                // Arrow keys scroll the page and move focus in panels: only take them over on the map.
                if (k.startsWith('arrow') && (townStore.get().open || (e.target as HTMLElement | null)?.closest('[data-town-panel]'))) return;
                e.preventDefault();
                held.add(k);
            }
        };
        const up = (e: KeyboardEvent) => held.delete(e.key.toLowerCase());
        const clear = () => held.clear();
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', clear);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', clear);
        };
    }, []);
}

function step(dx: number, dz: number): boolean {
    const nx = hero.x + dx;
    const nz = hero.z + dz;
    if (isWalkable([nx, nz])) {
        hero.x = nx;
        hero.z = nz;
        return true;
    }
    // Slide along whatever is in the way.
    if (isWalkable([nx, hero.z])) {
        hero.x = nx;
        return true;
    }
    if (isWalkable([hero.x, nz])) {
        hero.z = nz;
        return true;
    }
    return false;
}

function Character({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = useTownPalette();
    const root = useRef<Group>(null);
    const body = useRef<Group>(null);
    const legL = useRef<Group>(null);
    const legR = useRef<Group>(null);
    const armL = useRef<Group>(null);
    const armR = useRef<Group>(null);
    useWalkKeys();

    useFrame(({ clock }, rawDelta) => {
        const delta = Math.min(rawDelta, 0.05);
        let moving = false;

        // Keys first: steering cancels any route.
        let kx = 0;
        let kz = 0;
        if (held.has('w') || held.has('arrowup')) kz -= 1;
        if (held.has('s') || held.has('arrowdown')) kz += 1;
        if (held.has('a') || held.has('arrowleft')) kx -= 1;
        if (held.has('d') || held.has('arrowright')) kx += 1;
        if (kx || kz) {
            hero.route = [];
            const len = Math.hypot(kx, kz);
            moving = step((kx / len) * SPEED * delta, (kz / len) * SPEED * delta);
            hero.yaw = Math.atan2(kx, kz);
        } else if (hero.route.length) {
            const [tx, tz] = hero.route[0];
            const dx = tx - hero.x;
            const dz = tz - hero.z;
            const dist = Math.hypot(dx, dz);
            const move = reducedMotion ? dist : SPEED * delta;
            if (dist <= move + 0.01) {
                hero.x = tx;
                hero.z = tz;
                hero.route.shift();
                // Reduced motion: arrive at once.
                if (reducedMotion) while (hero.route.length) [hero.x, hero.z] = hero.route.shift() as [number, number];
            } else {
                moving = step((dx / dist) * move, (dz / dist) * move);
                hero.yaw = Math.atan2(dx, dz);
                if (!moving) hero.route = [];
            }
        }
        hero.moving = moving;

        // At a door? Tell the overlay, which offers to go in.
        let atDoor = null;
        for (const b of SECTION_BUILDINGS) {
            const [x, z] = doorPoint(b);
            if (Math.hypot(hero.x - x, hero.z - z) < DOOR_REACH) atDoor = b.id;
        }
        if (atDoor !== townStore.get().atDoor) townStore.set({ atDoor });

        const g = root.current;
        if (!g) return;
        g.position.set(hero.x, 0, hero.z);
        let turn = hero.yaw - g.rotation.y;
        while (turn > Math.PI) turn -= Math.PI * 2;
        while (turn < -Math.PI) turn += Math.PI * 2;
        g.rotation.y += reducedMotion ? turn : turn * Math.min(1, delta * TURN);

        // Walk cycle, or a gentle idle breath.
        const t = clock.elapsedTime;
        const swing = moving && !reducedMotion ? Math.sin(t * 11) * 0.6 : 0;
        if (legL.current) legL.current.rotation.x = swing;
        if (legR.current) legR.current.rotation.x = -swing;
        if (armL.current) armL.current.rotation.x = -swing * 0.8;
        if (armR.current) armR.current.rotation.x = swing * 0.8;
        if (body.current) body.current.position.y = reducedMotion ? 0 : moving ? Math.abs(Math.sin(t * 11)) * 0.12 : Math.sin(t * 2) * 0.03;
    });

    const skin = '#f1c7a1';
    const hair = '#2a2230';
    const hoodie = palette.blue;
    const jeans = '#2f3d57';
    return (
        <group ref={root} position={[hero.x, 0, hero.z]}>
            {/* Soft contact shadow. */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <circleGeometry args={[0.75, 20]} />
                <meshBasicMaterial color="#000000" transparent opacity={0.18} depthWrite={false} />
            </mesh>
            <group ref={body}>
                {[
                    [legL, -0.24],
                    [legR, 0.24],
                ].map(([ref, x]) => (
                    <group key={x as number} ref={ref as React.RefObject<Group>} position={[x as number, 1.05, 0]}>
                        <mesh position={[0, -0.45, 0]} castShadow>
                            <capsuleGeometry args={[0.17, 0.6, 4, 8]} />
                            <meshStandardMaterial color={jeans} />
                        </mesh>
                        <mesh position={[0, -0.92, 0.08]} castShadow>
                            <boxGeometry args={[0.32, 0.2, 0.5]} />
                            <meshStandardMaterial color={palette.white} />
                        </mesh>
                    </group>
                ))}
                {/* Hoodie */}
                <mesh position={[0, 1.65, 0]} castShadow>
                    <capsuleGeometry args={[0.45, 0.55, 6, 12]} />
                    <meshStandardMaterial color={hoodie} roughness={0.8} />
                </mesh>
                <mesh position={[0, 1.5, 0.42]}>
                    <boxGeometry args={[0.5, 0.22, 0.06]} />
                    <meshStandardMaterial color="#1d5bbf" />
                </mesh>
                {/* Backpack */}
                <mesh position={[0, 1.7, -0.45]} castShadow>
                    <boxGeometry args={[0.62, 0.72, 0.3]} />
                    <meshStandardMaterial color="#f2c14e" roughness={0.8} />
                </mesh>
                {[
                    [armL, -0.55],
                    [armR, 0.55],
                ].map(([ref, x]) => (
                    <group key={x as number} ref={ref as React.RefObject<Group>} position={[x as number, 2, 0]}>
                        <mesh position={[0, -0.38, 0]} castShadow>
                            <capsuleGeometry args={[0.13, 0.5, 4, 8]} />
                            <meshStandardMaterial color={hoodie} roughness={0.8} />
                        </mesh>
                        <mesh position={[0, -0.78, 0]}>
                            <sphereGeometry args={[0.13, 8, 6]} />
                            <meshStandardMaterial color={skin} />
                        </mesh>
                    </group>
                ))}
                {/* Head */}
                <mesh position={[0, 2.75, 0]} castShadow>
                    <sphereGeometry args={[0.52, 18, 14]} />
                    <meshStandardMaterial color={skin} roughness={0.7} />
                </mesh>
                <mesh position={[0, 2.9, -0.04]} scale={[1.06, 0.85, 1.06]}>
                    <sphereGeometry args={[0.52, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
                    <meshStandardMaterial color={hair} roughness={0.9} />
                </mesh>
                <mesh position={[0.08, 3.08, 0.38]} rotation={[0.6, 0, -0.3]}>
                    <boxGeometry args={[0.6, 0.16, 0.3]} />
                    <meshStandardMaterial color={hair} roughness={0.9} />
                </mesh>
                {[-0.18, 0.18].map((x) => (
                    <mesh key={x} position={[x, 2.75, 0.48]}>
                        <sphereGeometry args={[0.06, 8, 6]} />
                        <meshStandardMaterial color="#1d2235" />
                    </mesh>
                ))}
            </group>
        </group>
    );
}

/** A ring where the player clicked, fading out. */
function ClickMarker({ reducedMotion }: { reducedMotion: boolean }) {
    const marker = useTown((s) => s.marker);
    const walkId = useTown((s) => s.walkId);
    const ring = useRef<Mesh>(null);
    const started = useRef(0);
    useEffect(() => {
        started.current = performance.now();
    }, [walkId]);
    useFrame(() => {
        const m = ring.current;
        if (!m) return;
        const k = (performance.now() - started.current) / 600;
        m.visible = !!marker && k < 1 && !reducedMotion;
        if (!m.visible || !marker) return;
        m.position.set(marker[0], 0.06, marker[1]);
        m.scale.setScalar(0.6 + k * 0.8);
        (m.material as { opacity: number }).opacity = 0.9 * (1 - k);
    });
    return (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
            <ringGeometry args={[0.55, 0.75, 24]} />
            <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
        </mesh>
    );
}

export default function Hero({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <>
            <Character reducedMotion={reducedMotion} />
            <ClickMarker reducedMotion={reducedMotion} />
        </>
    );
}
