'use client';

import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, ShaderMaterial, Vector2 } from 'three';
import { walkTo } from '../mapStore';
import { usePalette } from '../theme';
import { LANE_WIDTH, MAP_SIZE, RIVER_PATH, RIVER_WIDTH, distance } from '../world';
import { paintGround } from './groundPaint';

const HALF = MAP_SIZE / 2;

/** The painted ground: grass, dirt lanes and ledges, drawn into one texture per theme. */
function usePaintedGround() {
    const palette = usePalette();
    const gl = useThree((s) => s.gl);
    const texture = useMemo(() => paintGround(palette, gl.capabilities.getMaxAnisotropy()), [palette, gl]);
    useEffect(() => () => texture.dispose(), [texture]);
    return texture;
}

function Ground() {
    const palette = usePalette();
    const texture = usePaintedGround();

    const onClick = (event: ThreeEvent<MouseEvent>) => {
        // Ignore the end of a drag or a pinch.
        if (event.delta > 6) return;
        event.stopPropagation();
        const x = Math.max(-HALF + 2, Math.min(HALF - 2, event.point.x));
        const z = Math.max(-HALF + 2, Math.min(HALF - 2, event.point.z));
        walkTo([x, z]);
    };

    return (
        <group>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow onClick={onClick} onContextMenu={onClick}>
                <planeGeometry args={[MAP_SIZE, MAP_SIZE]} />
                <meshStandardMaterial map={texture} roughness={1} />
            </mesh>
            {/* The board's soil edge, so the map reads as a floating tabletop tile. */}
            <mesh position={[0, -2.64, 0]}>
                <boxGeometry args={[MAP_SIZE, 5.2, MAP_SIZE]} />
                <meshStandardMaterial color={palette.earth} roughness={1} />
            </mesh>
            <mesh position={[0, -5.7, 0]}>
                <boxGeometry args={[MAP_SIZE - 3, 1, MAP_SIZE - 3]} />
                <meshStandardMaterial color={palette.earthDark} roughness={1} />
            </mesh>
        </group>
    );
}

const riverVertex = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

// Both strips are capsules: straight banks with rounded pools at each end.
const capsule = /* glsl */ `
    uniform vec2 uSize;
    float capsuleEdge() {
        vec2 p = (vUv - 0.5) * uSize;
        float r = uSize.x * 0.5;
        float d = length(vec2(p.x, max(abs(p.y) - (uSize.y * 0.5 - r), 0.0)));
        if (d > r) discard;
        return d / r;
    }
`;

const riverFragment = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uFoam;
    varying vec2 vUv;
    ${capsule}
    void main() {
        float edge = capsuleEdge();
        vec3 color = mix(uDeep, uShallow, smoothstep(0.1, 0.95, edge));
        float ripple = sin(vUv.y * 90.0 - uTime * 1.2 + sin(vUv.x * 8.0 + uTime * 0.5) * 1.4);
        color = mix(color, uFoam, smoothstep(0.97, 1.0, ripple) * (1.0 - edge) * 0.35);
        color = mix(color, uFoam, smoothstep(0.88, 0.98, edge) * 0.7);
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
    }
`;

const bankFragment = /* glsl */ `
    uniform vec3 uColor;
    varying vec2 vUv;
    ${capsule}
    void main() {
        capsuleEdge();
        gl_FragColor = vec4(uColor, 1.0);
        #include <colorspace_fragment>
    }
`;

function River({ reducedMotion }: { reducedMotion: boolean }) {
    const palette = usePalette();
    const [a, b] = RIVER_PATH;
    const length = distance(a, b);
    const bankWidth = RIVER_WIDTH + 3.4;
    const water = useRef<ShaderMaterial>(null);

    const waterUniforms = useMemo(
        () => ({
            uTime: { value: 4 },
            uSize: { value: new Vector2(RIVER_WIDTH, length + RIVER_WIDTH) },
            uDeep: { value: new Color() },
            uShallow: { value: new Color() },
            uFoam: { value: new Color() },
        }),
        [length],
    );
    const bankUniforms = useMemo(
        () => ({ uSize: { value: new Vector2(bankWidth, length + bankWidth) }, uColor: { value: new Color() } }),
        [bankWidth, length],
    );

    // Recolour in place on theme change, so the ripple animation does not restart.
    useLayoutEffect(() => {
        waterUniforms.uDeep.value.set(palette.waterDeep);
        waterUniforms.uShallow.value.set(palette.water);
        waterUniforms.uFoam.value.set(palette.foam);
        bankUniforms.uColor.value.set(palette.sand);
    }, [palette, waterUniforms, bankUniforms]);

    useFrame((_, delta) => {
        if (!reducedMotion && water.current) water.current.uniforms.uTime.value += delta;
    });

    return (
        <group
            position={[(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2]}
            rotation={[0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0]}
        >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 0]} receiveShadow>
                <planeGeometry args={[bankWidth, length + bankWidth]} />
                <shaderMaterial vertexShader={riverVertex} fragmentShader={bankFragment} uniforms={bankUniforms} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]}>
                <planeGeometry args={[RIVER_WIDTH, length + RIVER_WIDTH]} />
                <shaderMaterial ref={water} vertexShader={riverVertex} fragmentShader={riverFragment} uniforms={waterUniforms} />
            </mesh>
        </group>
    );
}

/** A plank bridge carrying the mid lane over the river. */
function Bridge() {
    const palette = usePalette();
    const planks = 9;
    return (
        <group rotation={[0, Math.atan2(1, -1), 0]} position={[0, 0.2, 0]}>
            {Array.from({ length: planks }, (_, i) => (
                <mesh key={i} position={[0, 0.18, (i - (planks - 1) / 2) * 1.55]} castShadow receiveShadow>
                    <boxGeometry args={[LANE_WIDTH + 0.6, 0.32, 1.35]} />
                    <meshStandardMaterial color={i % 2 ? palette.wood : '#cf9a66'} roughness={0.9} />
                </mesh>
            ))}
            {[-1, 1].map((side) => (
                <group key={side} position={[side * (LANE_WIDTH / 2 + 0.5), 0, 0]}>
                    <mesh position={[0, 0.9, 0]} castShadow>
                        <boxGeometry args={[0.3, 0.3, planks * 1.55]} />
                        <meshStandardMaterial color={palette.white} />
                    </mesh>
                    {[-1, 0, 1].map((k) => (
                        <mesh key={k} position={[0, 0.55, k * 5.6]} castShadow>
                            <boxGeometry args={[0.45, 0.9, 0.45]} />
                            <meshStandardMaterial color={palette.blue} />
                        </mesh>
                    ))}
                </group>
            ))}
        </group>
    );
}

export default function Terrain({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <group>
            <Ground />
            <River reducedMotion={reducedMotion} />
            <Bridge />
        </group>
    );
}
