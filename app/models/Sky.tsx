import { useGLTF } from '@react-three/drei';
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const skyScene = '/assets/3d/sky.glb'

const Sky = ({ isRotating }: { isRotating: boolean }) => {
    const sky = useGLTF(skyScene);
    const skyRef = useRef<THREE.Group>(null);

    useFrame((_, delta) => {
        if (isRotating && skyRef.current) {
            skyRef.current.rotation.y += 0.25 * delta;
        }
    });

    return (
        <mesh>
            <primitive object={sky.scene} ref={skyRef} />
        </mesh>
    )
}

export default Sky;