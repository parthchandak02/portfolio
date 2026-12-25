import * as THREE from 'three';
import { forwardRef, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { lerpC } from '../util';
import { BOX_SCALE } from '../hooks/modeShift';

const w = 1;
const h = 1;
const r = 0.1;
const depth = 1;
const s = new THREE.Shape();
s.moveTo(-w / 2, -h / 2 + r);
s.lineTo(-w / 2, h / 2 - r);
s.absarc(-w / 2 + r, h / 2 - r, r, 1 * Math.PI, 0.5 * Math.PI, true);
s.lineTo(w / 2 - r, h / 2);
s.absarc(w / 2 - r, h / 2 - r, r, 0.5 * Math.PI, 0 * Math.PI, true);
s.lineTo(w / 2, -h / 2 + r);
s.absarc(w / 2 - r, -h / 2 + r, r, 2 * Math.PI, 1.5 * Math.PI, true);
s.lineTo(-w / 2 + r, -h / 2);
s.absarc(-w / 2 + r, -h / 2 + r, r, 1.5 * Math.PI, 1 * Math.PI, true);

const boxGeometry = new THREE.BoxGeometry();
const roundedBoxGeometry = new THREE.ExtrudeGeometry(s, {
  depth: 1,
  bevelEnabled: false,
});
roundedBoxGeometry.translate(0, 0, -depth / 2);
roundedBoxGeometry.computeVertexNormals();

export const Box = forwardRef((props, ref) => {
  const [hovered, hover] = useState(false);
  const inner = useRef(null);
  useFrame(() => {
    lerpC(inner.current.material.emissive, hovered ? 'white' : '#2a2a2c', 0.1); // dimmer at rest (cook round 6)
  });
  return (
    <group scale={BOX_SCALE} ref={ref} {...props}>
      {/* about two thirds the old size (cook round 6) */}
      <mesh
        visible={false}
        onRayOver={() => hover(true)}
        onRayOut={() => hover(false)}
        geometry={boxGeometry}
      />
      <mesh ref={inner} geometry={roundedBoxGeometry}>
        <meshStandardMaterial
          color="#262628"
          toneMapped={false}
          emissiveIntensity={2}
        />
      </mesh>
    </group>
  );
});
