import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { livePos } from "./layout.js";

const UP = new THREE.Vector3(0, 1, 0);
const RED = new THREE.Color("#ff4d5a");
const GREEN = new THREE.Color("#3ddc97");

// A line between two guests who dislike each other.
// Red while they might share a table, green once they are seated apart.
export default function FeudLine({ a, b, resolved }) {
  const mesh = useRef();
  const mat = useRef();
  const dir = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const A = livePos.get(a);
    const B = livePos.get(b);
    if (!A || !B || !mesh.current) return;
    dir.set(B.x - A.x, 0, B.z - A.z);
    const len = dir.length();
    if (len < 0.01) return;
    mesh.current.position.set((A.x + B.x) / 2, 1.45, (A.z + B.z) / 2);
    mesh.current.scale.set(1, len, 1);
    mesh.current.quaternion.setFromUnitVectors(UP, dir.normalize());
    const green = resolved && A.arrived && B.arrived;
    mat.current.color.copy(green ? GREEN : RED);
  });

  return (
    <mesh ref={mesh}>
      <cylinderGeometry args={[0.025, 0.025, 1, 6]} />
      <meshBasicMaterial ref={mat} color="#ff4d5a" transparent opacity={0.85} />
    </mesh>
  );
}
