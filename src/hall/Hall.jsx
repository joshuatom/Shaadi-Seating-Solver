import { Canvas } from "@react-three/fiber";
import { PointerLockControls } from "@react-three/drei";
import WinterCampsite from "./WinterCampsite.jsx";
import Table from "./Table.jsx";
import GuestFigure from "./GuestFigure.jsx";
import FeudLine from "./FeudLine.jsx";
import Rig from "./Rig.jsx";
import { familyColor, crowdPosition } from "./layout.js";

// Campfires sit between the two table rows and behind the warmest table.
const FIRES = [
  { x: -3, z: 0.5 },
  { x: 3, z: 0.5 },
  { x: 0, z: -8 },
];

export default function Hall({
  hall,
  tables,
  guests,
  anims,
  seats,
  feuds,
  plan,
  selectedId,
  highlight,
  mode,
  active,
  controlsRef,
  onSelect,
}) {
  const tableById = Object.fromEntries(tables.map((t) => [t.id, t]));
  const hidden = mode === "chart";
  const byId = Object.fromEntries(guests.map((g) => [g.id, g]));

  // wheelchair guests use their own space instead of a chair
  const wheelSeats = {};
  for (const g of guests) {
    const s = seats[g.id];
    if (s && g.wheelchair) (wheelSeats[s.tableId] ||= []).push(s.seat);
  }

  return (
    <Canvas
      className="hall-canvas"
      frameloop={hidden ? "never" : "always"}
      style={{ visibility: hidden ? "hidden" : "visible" }}
      camera={{ fov: 65, near: 0.1, far: 120, position: [0, 1.6, -6.2] }}
      dpr={[1, 1.75]}
      onPointerMissed={mode === "top" ? () => onSelect(null) : undefined}
    >
      {/* sky, fog, stars, snow, pines, campfires and their lights */}
      <WinterCampsite fires={FIRES} />

      {/* soft warm fill so guests and labels stay readable at night */}
      <hemisphereLight args={["#ffd9a8", "#3a4a63", 0.45]} />

      {tables.map((t) => (
        <Table key={t.id} table={t} wheelchairSeats={wheelSeats[t.id] || []} />
      ))}

      {guests.map((g, gi) => {
        const s = seats[g.id];
        const t = s ? tableById[s.tableId] : null;
        return (
          <GuestFigure
            key={g.id}
            guest={g}
            anim={anims[g.id] || { path: [[crowdPosition(gi, hall).x, crowdPosition(gi, hall).z]], start: 0, dur: 0, fromSeated: false }}
            color={familyColor(g.familyId)}
            facing={t ? { x: t.x, z: t.z } : null}
            highlighted={highlight.includes(g.id)}
            selected={selectedId === g.id}
            tables={tables}
            onSelect={onSelect}
          />
        );
      })}

      {feuds.map(([a, b]) =>
        byId[a] && byId[b] ? (
          <FeudLine key={`${a}-${b}`} a={a} b={b} resolved={!!plan && plan[a] !== plan[b]} />
        ) : null
      )}

      {mode === "fps" && <PointerLockControls ref={controlsRef} />}
      <Rig mode={mode} active={active} controlsRef={controlsRef} onPick={onSelect} tables={tables} hall={hall} />
    </Canvas>
  );
}