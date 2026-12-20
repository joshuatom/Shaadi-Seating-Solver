// The hall shell: floor, walls, ceiling, door, stage with a mandap, and the cold draught zone.
const WALL = "#7a2e44";
const GOLD = "#d9a42c";

function Box({ p, s, c, e, ei = 0, r = 0.85, m = 0 }) {
  return (
    <mesh position={p}>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} emissive={e || "#000000"} emissiveIntensity={ei} roughness={r} metalness={m} />
    </mesh>
  );
}

function Heater({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.7, 0]}>
        <cylinderGeometry args={[0.28, 0.34, 1.4, 14]} />
        <meshStandardMaterial color="#3a3a46" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 1.45, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.1, 14]} />
        <meshStandardMaterial color="#ff6a00" emissive="#ff6a00" emissiveIntensity={1.2} />
      </mesh>
      <pointLight position={[0, 1.8, 0]} color="#ff7a1a" intensity={8} distance={7} decay={1.6} />
    </group>
  );
}

function Garland({ hall }) {
  const colors = ["#ff9f1c", "#ffbf69", "#e0527a", "#ff9f1c"];
  const n = Math.max(8, Math.floor((hall.width - 2) / 0.6));
  return (
    <group position={[0, 3.9, -hall.depth / 2 + 0.25]}>
      {Array.from({ length: n + 1 }, (_, i) => {
        const x = -((n * 0.6) / 2) + i * 0.6;
        const y = -0.25 * Math.sin((i / n) * Math.PI);
        return (
          <mesh key={i} position={[x, y, 0]}>
            <sphereGeometry args={[0.16, 8, 6]} />
            <meshStandardMaterial color={colors[i % colors.length]} emissive="#ff8a00" emissiveIntensity={0.25} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function Room({ hall }) {
  const W = hall.width;
  const D = hall.depth;
  const hw = W / 2;
  const hd = D / 2;
  const sideW = (W - 3) / 2;
  const stageW = Math.min(12, W * 0.6);
  return (
    <group>
      {/* floor and ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#6a4630" roughness={0.85} />
      </mesh>
      <mesh position={[0, 5, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial color="#2a1a3a" roughness={1} />
      </mesh>

      {/* walls */}
      <Box p={[0, 2.5, -hd]} s={[W + 0.6, 5, 0.3]} c={WALL} />
      <Box p={[-hw, 2.5, 0]} s={[0.3, 5, D]} c={WALL} />
      <Box p={[hw, 2.5, 0]} s={[0.3, 5, D]} c={WALL} />
      {/* entrance wall with a 3 m door */}
      <Box p={[-(1.5 + sideW / 2), 2.5, hd]} s={[sideW, 5, 0.3]} c={WALL} />
      <Box p={[1.5 + sideW / 2, 2.5, hd]} s={[sideW, 5, 0.3]} c={WALL} />
      <Box p={[0, 4.1, hd]} s={[3, 1.8, 0.3]} c={WALL} />
      {/* cold light spilling through the door */}
      <mesh position={[0, 1.6, hd + 0.2]}>
        <planeGeometry args={[3, 3.2]} />
        <meshBasicMaterial color="#9ec5ff" />
      </mesh>

      {/* gold trim */}
      <Box p={[0, 3.7, -hd + 0.18]} s={[W, 0.12, 0.05]} c={GOLD} e="#ffb400" ei={0.3} m={0.6} />
      <Box p={[-hw + 0.18, 3.7, 0]} s={[0.05, 0.12, D]} c={GOLD} e="#ffb400" ei={0.3} m={0.6} />
      <Box p={[hw - 0.18, 3.7, 0]} s={[0.05, 0.12, D]} c={GOLD} e="#ffb400" ei={0.3} m={0.6} />

      {/* stage */}
      <Box p={[0, 0.25, -hd + 1.8]} s={[stageW, 0.5, 3.6]} c="#3b2a55" />
      <Box p={[0, 0.52, -hd + 1.8]} s={[stageW - 0.4, 0.04, 3.2]} c="#8d2b45" />
      <Box p={[0, 2.5, -hd + 0.25]} s={[stageW - 2, 3.6, 0.1]} c="#a4344f" e="#ff4f7a" ei={0.12} />
      <Garland hall={hall} />
      {/* mandap */}
      {[[-2.2, 2.8], [2.2, 2.8], [-2.2, 0.8], [2.2, 0.8]].map(([x, dz]) => (
        <mesh key={`${x}${dz}`} position={[x, 2, -hd + dz]}>
          <cylinderGeometry args={[0.12, 0.12, 3, 12]} />
          <meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} emissive="#ffb400" emissiveIntensity={0.2} />
        </mesh>
      ))}
      <Box p={[0, 3.6, -hd + 1.8]} s={[5, 0.25, 2.6]} c="#ff9f1c" e="#ff8a00" ei={0.35} />
      <Box p={[-0.7, 0.95, -hd + 1.4]} s={[1, 0.9, 0.7]} c="#c9a14a" m={0.4} r={0.5} />
      <Box p={[0.7, 0.95, -hd + 1.4]} s={[1, 0.9, 0.7]} c="#c9a14a" m={0.4} r={0.5} />

      {/* heaters */}
      {(hall.heaters || []).map((h, i) => (
        <Heater key={i} x={h.x} z={h.z} />
      ))}

      {/* draughty zone near the entrance */}
      <mesh position={[0, 1.6, hd - 2]}>
        <boxGeometry args={[W - 0.6, 3.2, 4]} />
        <meshBasicMaterial color="#6ea8ff" transparent opacity={0.07} depthWrite={false} />
      </mesh>
      <pointLight position={[0, 2.6, hd - 1.4]} color="#6ea8ff" intensity={30} distance={10} decay={1.6} />
      <pointLight position={[0, 3, -hd + 3]} color="#ff9ad0" intensity={25} distance={12} decay={1.6} />
    </group>
  );
}
