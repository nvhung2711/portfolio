'use client';

import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { MathUtils, type Group, type Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';
import { usePalette } from '../../map/theme';
import HealthBar from '../../map/scene/HealthBar';
import { HATCHET, MAX_HP, yawOf, type FighterId } from '../rules';
import { session } from '../session';
import { HatchetModel } from './Hatchets';

const FLASH_SECONDS = 0.18;

/** Turn `from` towards `to` the short way round. */
function dampAngle(from: number, to: number, lambda: number, dt: number) {
    const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return from + delta * (1 - Math.exp(-lambda * dt));
}

/**
 * One duellist: the round little scout from MOBA enjoyer, in their side's colours, with a hatchet
 * in hand while it is ready to throw. Rings at the feet show slow (frosty) and haste (amber), and a
 * strip on the ground warns where a throw is about to fly.
 */
export default function Fighter({ id, reducedMotion }: { id: FighterId; reducedMotion: boolean }) {
    const palette = usePalette();
    const colors =
        id === 'you'
            ? { main: palette.blue, dark: palette.blueDark, light: palette.blueLight }
            : { main: palette.rival, dark: palette.rivalDark, light: palette.rivalLight };
    const root = useRef<Group>(null);
    const body = useRef<Group>(null);
    const arm = useRef<Group>(null);
    const handAxe = useRef<Group>(null);
    const slowRing = useRef<Mesh>(null);
    const hasteRing = useRef<Mesh>(null);
    const telegraph = useRef<Group>(null);
    const telegraphMaterial = useRef<MeshBasicMaterial>(null);
    const skin = useRef<MeshStandardMaterial>(null);
    const memory = useRef({ hp: MAX_HP, flashUntil: -1, yaw: 0, placed: false });

    useFrame((state, delta) => {
        const group = root.current;
        if (!group || !body.current) return;
        const dt = Math.min(delta, 0.1);
        const duel = session.duel;
        const f = duel.fighters[id];
        const t = duel.time;
        const clock = state.clock.elapsedTime;
        const m = memory.current;

        group.position.set(f.x, 0, f.z);
        m.yaw = !m.placed || reducedMotion ? f.facing : dampAngle(m.yaw, f.facing, 14, dt);
        m.placed = true;
        body.current.rotation.y = m.yaw;

        // Hop while walking; breathe while standing; topple when the round is lost.
        const moving = f.vx !== 0 || f.vz !== 0;
        const down = f.hp <= 0;
        if (!reducedMotion) {
            const hop = moving ? Math.abs(Math.sin(clock * 14)) * 0.35 : Math.sin(clock * 2.4) * 0.06;
            body.current.position.y = down ? MathUtils.damp(body.current.position.y, -0.35, 6, dt) : hop;
            body.current.rotation.z = MathUtils.damp(body.current.rotation.z, down ? 1.35 : 0, 6, dt);
        } else {
            body.current.position.y = down ? -0.35 : 0;
            body.current.rotation.z = down ? 1.35 : 0;
        }

        // The throwing arm comes back over the shoulder during the wind-up.
        if (arm.current) arm.current.rotation.x = f.windUp ? -2.3 : MathUtils.damp(arm.current.rotation.x, 0, 10, dt);
        if (handAxe.current) handAxe.current.visible = !down && (f.windUp !== null || t >= f.throwReadyAt);

        // Hit flash.
        if (f.hp < m.hp) m.flashUntil = clock + FLASH_SECONDS;
        m.hp = f.hp;
        if (skin.current) skin.current.emissiveIntensity = clock < m.flashUntil ? 1.4 : 0;

        if (slowRing.current) slowRing.current.visible = !down && t < f.slowUntil;
        if (hasteRing.current) {
            hasteRing.current.visible = !down && t < f.hasteUntil;
            if (!reducedMotion) hasteRing.current.rotation.z = clock * 4;
        }

        if (telegraph.current && telegraphMaterial.current) {
            telegraph.current.visible = f.windUp !== null;
            if (f.windUp) {
                telegraph.current.rotation.y = yawOf(f.windUp.target.x - f.x, f.windUp.target.z - f.z);
                const k = 1 - Math.max(0, f.windUp.endsAt - t) / HATCHET.windUp;
                telegraphMaterial.current.opacity = 0.18 + k * 0.3;
            }
        }
    });

    return (
        <group ref={root}>
            {/* Where the throw will fly: the length of its range, the width of the hatchet's reach. */}
            <group ref={telegraph} visible={false}>
                <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, HATCHET.range / 2]}>
                    <planeGeometry args={[HATCHET.radius * 2, HATCHET.range]} />
                    <meshBasicMaterial ref={telegraphMaterial} color={colors.light} transparent opacity={0.2} depthWrite={false} />
                </mesh>
            </group>
            {/* Soft contact shadow */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
                <circleGeometry args={[1.15, 20]} />
                <meshBasicMaterial color={palette.ink} transparent opacity={0.22} depthWrite={false} />
            </mesh>
            <mesh ref={slowRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]} visible={false}>
                <ringGeometry args={[1.15, 1.45, 28]} />
                <meshBasicMaterial color="#9fe7ff" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
            </mesh>
            <mesh ref={hasteRing} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} visible={false}>
                <ringGeometry args={[1.5, 1.75, 6]} />
                <meshBasicMaterial color={palette.flame} transparent opacity={0.9} depthWrite={false} toneMapped={false} />
            </mesh>
            <HealthBar
                side={id === 'you' ? 'home' : 'rival'}
                health={1}
                live={() => session.duel.fighters[id].hp / MAX_HP}
                width={2.6}
                y={5.6}
                segments={5}
            />
            <group ref={body} scale={1.75}>
                <mesh position={[0, 1.05, 0]} castShadow>
                    <capsuleGeometry args={[0.62, 0.5, 6, 12]} />
                    <meshStandardMaterial ref={skin} color={colors.main} emissive="#ffffff" emissiveIntensity={0} roughness={0.5} />
                </mesh>
                {/* Hood */}
                <mesh position={[0, 1.95, 0]} castShadow>
                    <sphereGeometry args={[0.56, 14, 10]} />
                    <meshStandardMaterial color={palette.white} roughness={0.6} />
                </mesh>
                <mesh position={[0, 2.55, -0.1]} rotation={[-0.35, 0, 0]} castShadow>
                    <coneGeometry args={[0.32, 0.6, 8]} />
                    <meshStandardMaterial color={colors.light} />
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
                    <meshStandardMaterial color={colors.dark} />
                </mesh>
                {/* Throwing arm, pivoting at the shoulder, with the hatchet while it is ready. */}
                <group ref={arm} position={[0.62, 1.45, 0.05]}>
                    <mesh position={[0.08, -0.3, 0]} castShadow>
                        <capsuleGeometry args={[0.13, 0.4, 4, 8]} />
                        <meshStandardMaterial color={colors.main} />
                    </mesh>
                    <group ref={handAxe} position={[0.1, -0.62, 0.25]} rotation={[0, Math.PI / 2, -Math.PI / 2]} scale={0.7}>
                        <HatchetModel tint={colors.light} />
                    </group>
                </group>
            </group>
        </group>
    );
}
