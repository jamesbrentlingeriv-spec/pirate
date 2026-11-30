import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '../../stores/useGameStore';

export const SkyAndLighting: React.FC = () => {
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const sunRef = useRef<THREE.DirectionalLight>(null);
  const skyRef = useRef<THREE.Mesh>(null);

  const shadowSize = graphicsQuality === 'low' ? 512 : graphicsQuality === 'medium' ? 1024 : 2048;

  // Procedural stylized Caribbean sky gradient dome
  const skyMat = useMemo(() => {
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#0E3B66') },
        uMidColor: { value: new THREE.Color('#4FA3C7') },
        uHorizonColor: { value: new THREE.Color('#CBE7F0') },
      },
      vertexShader: /* glsl */ `
        varying vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        varying vec3 vPos;
        void main() {
          float h = normalize(vPos).y;
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.25, h));
          col = mix(col, uTopColor, smoothstep(0.25, 0.85, h));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  useFrame((state) => {
    if (skyRef.current) {
      skyRef.current.position.copy(state.camera.position);
    }
    if (sunRef.current) {
      const [px, , pz] = useGameStore.getState().playerPos;
      sunRef.current.position.set(px + 90, 110, pz + 75);
      sunRef.current.target.position.set(px, 0, pz);
      sunRef.current.target.updateMatrixWorld();
    }
  });

  return (
    <>
      <color attach="background" args={['#CBE7F0']} />
      <fog attach="fog" args={['#A6D5E6', 560, 1450]} />
      <ambientLight intensity={0.48} />
      <hemisphereLight args={['#B8ECFF', '#183C4A', 0.95]} />
      <directionalLight
        ref={sunRef}
        position={[90, 110, 75]}
        intensity={2.1}
        color="#FFF1D0"
        castShadow={graphicsQuality !== 'low'}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-near={10}
        shadow-camera-far={300}
        shadow-camera-left={-75}
        shadow-camera-right={75}
        shadow-camera-top={75}
        shadow-camera-bottom={-75}
        shadow-bias={-0.0005}
      />

      {/* Sky Dome */}
      <mesh ref={skyRef} material={skyMat} scale={[1600, 1600, 1600]} frustumCulled={false}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
    </>
  );
};
