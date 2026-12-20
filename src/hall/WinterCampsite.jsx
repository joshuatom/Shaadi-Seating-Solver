import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Stars } from "@react-three/drei";

// small deterministic random so trees stay put between renders
function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function Campfire({ x, z, seed }) {
  const light = useRef();
  const flameA = useRef();
  const flameB = useRef();

  useFrame(({ clock }) => {
    const t = clock.elapsedTime + seed * 3;
    const f = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.08;
    light.current.intensity = 70 * f;
    flameA.current.scale.set(1 + Math.sin(t * 11) * 0.1, f, 1 + Math.cos(t * 13) * 0.1);
    flameB.current.scale.set(1, 1 + Math.sin(t * 17) * 0.25, 1);
  });

  return (
    <group position={[x, 0, z]}>
      {/* stone ring */}
      {Array.from({ length: 10 }).map((_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85]}>
            <dodecahedronGeometry args={[0.18]} />
            <meshStandardMaterial color="#6b6f76" roughness={1} />
          </mesh>
        );
      })}
      {/* logs */}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 0.14, 0]} rotation={[0, (i * Math.PI) / 2, 0.5]}>
          <cylinderGeometry args={[0.08, 0.08, 1.1, 8]} />
          <meshStandardMaterial color="#4a2c17" roughness={1} />
        </mesh>
      ))}
      {/* flames */}
      <mesh ref={flameA} position={[0, 0.65, 0]}>
        <coneGeometry args={[0.38, 1.2, 10]} />
        <meshBasicMaterial color="#ff7a18" transparent opacity={0.9} />
      </mesh>
      <mesh ref={flameB} position={[0, 0.55, 0]}>
        <coneGeometry args={[0.22, 0.8, 10]} />
        <meshBasicMaterial color="#ffd54a" />
      </mesh>
      <pointLight ref={light} position={[0, 1.2, 0]} color="#ff9140" distance={20} decay={2} />
    </group>
  );
}

function Pine({ x, z, s }) {
  return (
    <group position={[x, 0, z]} scale={s}>
      <mesh position={[0, 0.6, 0]}>
        <cylinderGeometry args={[0.2, 0.28, 1.2, 6]} />
        <meshStandardMaterial color="#4a3426" />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0, 1.6 + i * 1.1, 0]}>
          <mesh>
            <coneGeometry args={[1.7 - i * 0.45, 1.8, 8]} />
            <meshStandardMaterial color="#1d4a35" roughness={1} />
          </mesh>
          {/* snow on the branches */}
          <mesh position={[0, 0.35, 0]}>
            <coneGeometry args={[1.5 - i * 0.4, 1.3, 8]} />
            <meshStandardMaterial color="#f2f7fb" roughness={1} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Forest({ inner = 22, outer = 38, count = 90 }) {
  const trees = useMemo(() => {
    const r = rng(42);
    return Array.from({ length: count }).map(() => {
      const a = r() * Math.PI * 2;
      const d = inner + r() * (outer - inner);
      return { x: Math.cos(a) * d, z: Math.sin(a) * d, s: 0.9 + r() * 1.1 };
    });
  }, [inner, outer, count]);
  return trees.map((t, i) => <Pine key={i} {...t} />);
}

function Snowfall({ count = 1500, area = 50, height = 18 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const r = rng(7);
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (r() - 0.5) * area * 2;
      arr[i * 3 + 1] = r() * height;
      arr[i * 3 + 2] = (r() - 0.5) * area * 2;
    }
    return arr;
  }, [count, area, height]);

  useFrame((_, dt) => {
    const p = ref.current.geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      let y = p.array[i * 3 + 1] - dt * (0.8 + (i % 5) * 0.15);
      if (y < 0) y = height;
      p.array[i * 3 + 1] = y;
      p.array[i * 3] += Math.sin(y + i) * dt * 0.15;
    }
    p.needsUpdate = true;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#ffffff" size={0.12} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

// fires = [{ x, z }]. Put them near your warm tables, away from the cold side.
export default function WinterCampsite({
  fires = [
    { x: -3, z: 0.5 },
    { x: 3, z: 0.5 },
    { x: 0, z: -8 },
  ],
}) {
  return (
    <>
      <color attach="background" args={["#0a1325"]} />
      <fog attach="fog" args={["#0a1325", 16, 60]} />
      <Stars radius={90} depth={40} count={2500} factor={4} fade speed={0.5} />

      <ambientLight intensity={0.35} color="#7f9bd1" />
      <directionalLight position={[-20, 30, -10]} intensity={0.6} color="#a9c4ff" />

      {/* snowy ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
        <circleGeometry args={[70, 64]} />
        <meshStandardMaterial color="#dfe9f4" roughness={1} />
      </mesh>
      {/* trampled clearing under the tables */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0.5]}>
        <circleGeometry args={[13, 48]} />
        <meshStandardMaterial color="#b9c6d6" roughness={1} />
      </mesh>

      {fires.map((f, i) => (
        <Campfire key={i} x={f.x} z={f.z} seed={i} />
      ))}

      <Forest />
      <Snowfall />
    </>
  );
}