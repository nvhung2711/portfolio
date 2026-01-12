import { useAnimations, useGLTF } from '@react-three/drei'
import { useRef, useEffect } from 'react'

interface PlaneProps {
    isRotating: boolean;
    [key: string]: any;
}

const planeScene = '/assets/3d/plane.glb';

const Plane = ({ isRotating, ...props }: PlaneProps) => {
    const ref = useRef(null);
    const { scene, animations } = useGLTF(planeScene);
    const { actions } = useAnimations(animations, ref);

    useEffect(() => {
        if (isRotating) {
            actions['Take 001']?.play();
        } else {
            actions['Take 001']?.stop();
        }
    }, [actions, isRotating]);

    return (
        <mesh {...props} ref={ref}>
            <primitive object={scene} />
        </mesh>
    )
}

export default Plane