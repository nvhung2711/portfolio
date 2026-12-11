'use client';

import { usePalette } from '../theme';
import { HomeBase, RivalBase } from './Base';
import ClickMarker from './ClickMarker';
import Combat from './Combat';
import Hero from './Hero';
import Minions from './Minions';
import Scenery from './Scenery';
import Structures from './Structures';
import TallGrass from './TallGrass';
import Terrain from './Terrain';

function Lights() {
    const palette = usePalette();
    return (
        <>
            <hemisphereLight args={[palette.sky, palette.groundLight, palette.hemiIntensity]} />
            {/* Fog near/far follow the camera distance; see CameraRig. */}
            <fog attach="fog" args={[palette.fog, 80, 260]} />
            <directionalLight
                position={[-45, 55, 30]}
                color={palette.sun}
                intensity={palette.sunIntensity}
                castShadow
                shadow-mapSize={[2048, 2048]}
                shadow-camera-left={-62}
                shadow-camera-right={62}
                shadow-camera-top={62}
                shadow-camera-bottom={-62}
                shadow-camera-near={10}
                shadow-camera-far={180}
                shadow-bias={-0.0004}
                shadow-normalBias={0.04}
            />
        </>
    );
}

export default function World({ reducedMotion }: { reducedMotion: boolean }) {
    return (
        <>
            <Lights />
            <Terrain reducedMotion={reducedMotion} />
            <Scenery />
            <TallGrass reducedMotion={reducedMotion} />
            <HomeBase reducedMotion={reducedMotion} />
            <RivalBase reducedMotion={reducedMotion} />
            <Structures reducedMotion={reducedMotion} />
            <Minions reducedMotion={reducedMotion} />
            <Hero reducedMotion={reducedMotion} />
            <ClickMarker reducedMotion={reducedMotion} />
            {/* Skillshots need real motion; with reduced motion the map stays a calm, browsable board. */}
            {!reducedMotion && <Combat />}
        </>
    );
}
