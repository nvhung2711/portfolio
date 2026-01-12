'use client';

import { useState, useEffect, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import Island from './models/Island';
import Sky from './models/Sky';
import Bird from './models/Bird';
import Plane from './models/Plane';
import Loader from './components/Loader';
import HomeInfo from './components/HomeInfo';

export default function Home() {
  const [isRotating, setIsRotating] = useState(false);

  const adjustIslandForScreenSize = () => {
    let screenScale = null;
    const screenPosition = [0, -6.5, -43];
    const rotation = [0.1, 4.7, 0];

    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      screenScale = [0.9, 0.9, 0.9];
    } else {
      screenScale = [1, 1, 1];
    }

    return [screenScale, screenPosition, rotation];
  }

  const adjustPlaneForScreenSize = () => {
    let screenScale, screenPosition;

    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      screenScale = [1.5, 1.5, 1.5];
      screenPosition = [0, -1.5, 0];
    } else {
      screenScale = [3, 3, 3];
      screenPosition = [0, -4, -4];
    }

    return [screenScale, screenPosition];
  }

  const [islandScale, setIslandScale] = useState(() => adjustIslandForScreenSize()[0]);
  const [islandPosition, setIslandPosition] = useState(() => adjustIslandForScreenSize()[1]);
  const [islandRotation, setIslandRotation] = useState(() => adjustIslandForScreenSize()[2]);
  const [planeScale, setPlaneScale] = useState(() => adjustPlaneForScreenSize()[0]);
  const [planePosition, setPlanePosition] = useState(() => adjustPlaneForScreenSize()[1]);
  const [currentStage, setCurrentStage] = useState<number | null>(1);

  useEffect(() => {
    const handleResize = () => {
      const [islandScale, islandPosition, islandRotation] = adjustIslandForScreenSize();
      setIslandScale(islandScale);
      setIslandPosition(islandPosition);
      setIslandRotation(islandRotation);

      const [planeScale, planePosition] = adjustPlaneForScreenSize();
      setPlaneScale(planeScale);
      setPlanePosition(planePosition);
    }

    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return (
    <section className="w-full h-screen relative">
      <div className="absolute top-28 left-0 right-0 z-10 flex items-center justify-center">
        {currentStage && <HomeInfo currentStage={currentStage} />}
      </div>
      <Canvas
        className={`w-full h-screen bg-transparent ${isRotating ? 'cursor-grabbing' : 'cursor-grab'}`}
        camera={{ near: 0.1, far: 1000 }}
      >
        <Suspense fallback={<Loader />}>
          <directionalLight position={[1, 1, 1]} intensity={2} />
          <ambientLight intensity={0.5} />
          {/* <pointLight /> */}
          {/* <spotLight /> */}
          <hemisphereLight color="#b1e1ff" groundColor="#000000" intensity={1} />

          <Bird />
          <Sky isRotating={isRotating} />
          <Island
            isRotating={isRotating}
            setIsRotating={setIsRotating}
            setCurrentStage={setCurrentStage}
            position={islandPosition}
            scale={islandScale}
            rotation={islandRotation}
          />
          <Plane
            scale={planeScale}
            position={planePosition}
            isRotating={isRotating}
            rotation={[0, 20, 0]}
          />
        </Suspense>
      </Canvas>
    </section>
  );
}
