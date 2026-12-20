import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard, Text } from "@react-three/drei";
import { pathPoint, avoidTables, livePos } from "./layout.js";

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h % 1000) / 100;
}

// One guest: torso, head, optional hair/wheelchair, name label.
// anim = { path, start, dur, fromSeated }  (times in seconds, from performance.now()/1000)
export default function GuestFigure({ guest, anim, color, facing, highlighted, selected, tables, onSelect }) {
  const root = useRef();
  const turn = useRef();
  const legs = useRef();
  const torso = useRef();
  const ring = useRef();
  const phase = useMemo(() => hash(guest.id), [guest.id]);

  useFrame(() => {
    const now = performance.now() / 1000;
    const p = anim.dur > 0 ? Math.min(1, Math.max(0, (now - anim.start) / anim.dur)) : 1;
    const [x, z] = pathPoint(anim.path, p);
    const q = avoidTables({ x, z }, tables);
    const moving = p > 0 && p < 1;
    const seated = (p >= 1 && !!facing) || (p <= 0 && anim.fromSeated);

    root.current.position.set(q.x, moving && !guest.wheelchair ? Math.abs(Math.sin(now * 8 + phase)) * 0.05 : 0, q.z);

    let heading = Math.PI; // standing guests face the hall
    if (moving) {
      const [x2, z2] = pathPoint(anim.path, Math.min(1, p + 0.01));
      heading = Math.atan2(x2 - x, z2 - z);
    } else if (seated && facing) {
      heading = Math.atan2(facing.x - q.x, facing.z - q.z);
    }
    turn.current.rotation.y = heading;

    legs.current.visible = !seated && !guest.wheelchair;

    const m = torso.current.material;
    if (highlighted) {
      m.emissive.set("#ffd23f");
      m.emissiveIntensity = 0.5 + 0.5 * Math.sin(now * 7);
    } else if (selected) {
      m.emissive.set("#ffffff");
      m.emissiveIntensity = 0.3;
    } else {
      m.emissiveIntensity = 0;
    }
    ring.current.visible = selected || highlighted;

    let lp = livePos.get(guest.id);
    if (!lp) {
      lp = { x: 0, z: 0 };
      livePos.set(guest.id, lp);
    }
    lp.x = q.x;
    lp.z = q.z;
    lp.arrived = p >= 1;
  });

  return (
    <group
      ref={root}
      userData={{ guestId: guest.id }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(guest.id);
      }}
    >
      <group ref={turn}>
        <mesh ref={torso} position={[0, 0.85, 0]}>
          <cylinderGeometry args={[0.2, 0.22, 0.75, 14]} />
          <meshStandardMaterial color={color} roughness={0.7} />
        </mesh>
        <mesh position={[0, 1.42, 0]}>
          <sphereGeometry args={[0.17, 16, 12]} />
          <meshStandardMaterial color="#e0b08a" roughness={0.8} />
        </mesh>
        {guest.elderly && (
          <mesh position={[0, 1.45, 0]}>
            <sphereGeometry args={[0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#e6e6e6" roughness={0.9} />
          </mesh>
        )}
        <group ref={legs}>
          <mesh position={[-0.09, 0.23, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.46, 8]} />
            <meshStandardMaterial color="#2b2b3a" />
          </mesh>
          <mesh position={[0.09, 0.23, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.46, 8]} />
            <meshStandardMaterial color="#2b2b3a" />
          </mesh>
        </group>
        {guest.wheelchair && (
          <group>
            <mesh position={[0, 0.4, 0]}>
              <boxGeometry args={[0.42, 0.06, 0.42]} />
              <meshStandardMaterial color="#444a5a" />
            </mesh>
            {[-0.3, 0.3].map((sx) => (
              <mesh key={sx} position={[sx, 0.3, 0]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.3, 0.3, 0.04, 20]} />
                <meshStandardMaterial color="#222" />
              </mesh>
            ))}
          </group>
        )}
      </group>
      <mesh ref={ring} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.38, 0.5, 28]} />
        <meshBasicMaterial color="#ffd23f" transparent opacity={0.9} />
      </mesh>
      <Billboard position={[0, 1.72, 0]}>
        <Text
          fontSize={0.17}
          color="#ffffff"
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.018}
          outlineColor="#1a1030"
        >
          {guest.name}
        </Text>
      </Billboard>
    </group>
  );
}
