import { Billboard, Text } from "@react-three/drei";
import { SEAT_RADIUS, TABLE_RADIUS, seatPosition, warmthColor } from "./layout.js";

function Chair({ x, z, angle, hidden }) {
  // chair faces the table centre; its back is on the outer side
  const rot = Math.atan2(-Math.cos(angle), -Math.sin(angle));
  return (
    <group position={[x, 0, z]} rotation={[0, rot, 0]} visible={!hidden}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.46, 0.06, 0.46]} />
        <meshStandardMaterial color="#5b2333" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.74, -0.21]}>
        <boxGeometry args={[0.46, 0.5, 0.05]} />
        <meshStandardMaterial color="#5b2333" roughness={0.8} />
      </mesh>
      {[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.22, lz]}>
          <boxGeometry args={[0.04, 0.44, 0.04]} />
          <meshStandardMaterial color="#c9a14a" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

// A round banquet table with 8 chairs. Cloth colour and glow follow the warmth level.
export default function Table({ table, wheelchairSeats = [] }) {
  const color = warmthColor(table.warmth);
  const glow = 0.12 * (table.warmth - 0.5);
  return (
    <group position={[table.x, 0, table.z]}>
      {/* floor glow */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.7, 40]} />
        <meshBasicMaterial
          color={table.warmth >= 3 ? "#ff8a1f" : "#5a86d6"}
          transparent
          opacity={0.04 + table.warmth * 0.03}
          depthWrite={false}
        />
      </mesh>
      {/* pedestal and cloth */}
      <mesh position={[0, 0.375, 0]}>
        <cylinderGeometry args={[0.28, 0.45, 0.75, 20]} />
        <meshStandardMaterial color="#6e1f33" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[TABLE_RADIUS, TABLE_RADIUS, 0.07, 40]} />
        <meshStandardMaterial color={color} emissive="#ff7a00" emissiveIntensity={glow} roughness={0.6} />
      </mesh>
      {/* centrepiece: marigold bowl with a candle */}
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.18, 14, 10]} />
        <meshStandardMaterial color="#ffb400" emissive="#ff8a00" emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[0, 1.12, 0]}>
        <sphereGeometry args={[0.05, 8, 8]} />
        <meshBasicMaterial color="#fff3b0" />
      </mesh>
      <pointLight position={[0, 3.2, 0]} color="#ff9a3c" intensity={6 + table.warmth * 6} distance={8} decay={1.6} />

      {Array.from({ length: table.capacity }, (_, i) => {
        const s = seatPosition({ x: 0, z: 0, capacity: table.capacity }, i);
        return <Chair key={i} x={s.x} z={s.z} angle={s.angle} hidden={wheelchairSeats.includes(i)} />;
      })}

      <Billboard position={[0, 2.35, 0]}>
        <Text fontSize={0.3} color="#fff3d6" outlineWidth={0.025} outlineColor="#1a1030" anchorY="bottom">
          {table.name}
        </Text>
        <Text position={[0, -0.06, 0]} fontSize={0.17} color={color} outlineWidth={0.015} outlineColor="#1a1030" anchorY="top">
          {`warmth ${table.warmth} of 5${table.diet === "veg" ? " · veg" : ""}${table.accessible === false ? " · no wheelchair" : ""}`}
        </Text>
      </Billboard>
    </group>
  );
}

export { SEAT_RADIUS };
