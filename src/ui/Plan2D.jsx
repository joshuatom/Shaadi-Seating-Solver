import { useRef, useState } from "react";
import { familyColor, warmthColor, seatPosition, crowdPosition, initials, TABLE_RADIUS } from "../hall/layout.js";

// Top-down chart of the hall. Works with touch and mouse. In edit mode tables can be dragged.
export default function Plan2D({ hall, tables, guests, plan, seats, selectedId, highlight, onSelect, editable, onMoveTable }) {
  const svg = useRef(null);
  const [drag, setDrag] = useState(null);
  const W = hall.width;
  const D = hall.depth;

  const toWorld = (e) => {
    const el = svg.current;
    const pt = el.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(el.getScreenCTM().inverse());
    return { x: p.x, z: p.y };
  };

  const onMove = (e) => {
    if (!drag) return;
    const p = toWorld(e);
    const snap = (v) => Math.round(v * 2) / 2;
    const x = Math.max(-W / 2 + 2.4, Math.min(W / 2 - 2.4, snap(p.x - drag.dx)));
    const z = Math.max(-D / 2 + 4.2, Math.min(D / 2 - 2.4, snap(p.z - drag.dz)));
    onMoveTable(drag.id, x, z);
  };

  const byTable = {};
  for (const g of guests) {
    const s = seats[g.id];
    if (s) (byTable[s.tableId] ||= []).push(g);
  }
  const waiting = guests.filter((g) => !seats[g.id]);

  return (
    <div className="chart-wrap">
      <svg
        ref={svg}
        className="chart"
        viewBox={`${-W / 2 - 0.5} ${-D / 2 - 0.5} ${W + 1} ${D + 1}`}
        onPointerMove={onMove}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
        onClick={() => onSelect(null)}
        role="img"
        aria-label="Top-down seating chart"
      >
        <rect x={-W / 2} y={-D / 2} width={W} height={D} rx="0.4" fill="#2a1a3a" stroke="#d9a42c" strokeWidth="0.12" />
        <rect x={-Math.min(6, W * 0.3)} y={-D / 2} width={Math.min(12, W * 0.6)} height="3.4" fill="#8d2b45" />
        <text x="0" y={-D / 2 + 2.1} textAnchor="middle" fontSize="0.9" fill="#ffe9d0">STAGE</text>
        <rect x="-1.5" y={D / 2 - 0.15} width="3" height="0.3" fill="#9ec5ff" />
        <text x="0" y={D / 2 - 0.6} textAnchor="middle" fontSize="0.7" fill="#9ec5ff">ENTRANCE · cold</text>

        {(hall.heaters || []).map((h, i) => (
          <g key={i} transform={`translate(${h.x} ${h.z})`}>
            <circle r="0.5" fill="#ff6a00" opacity="0.85" />
            <circle r="1.6" fill="#ff6a00" opacity="0.12" />
            <title>Heater</title>
          </g>
        ))}

        {tables.map((t) => (
          <g
            key={t.id}
            transform={`translate(${t.x} ${t.z})`}
            style={{ cursor: editable ? "grab" : "default", touchAction: "none" }}
            onPointerDown={(e) => {
              if (!editable) return;
              e.stopPropagation();
              e.currentTarget.setPointerCapture?.(e.pointerId);
              const p = toWorld(e);
              setDrag({ id: t.id, dx: p.x - t.x, dz: p.z - t.z });
            }}
          >
            <circle r="2.7" fill={t.warmth >= 3 ? "#ff8a1f" : "#5a86d6"} opacity={0.07 + t.warmth * 0.03} />
            <circle r={TABLE_RADIUS} fill={warmthColor(t.warmth)} stroke={editable ? "#ffd23f" : "#00000055"} strokeWidth="0.08" />
            <text y="-0.1" textAnchor="middle" fontSize="0.55" fontWeight="700" fill="#1a1030">{t.name.replace("Table ", "T")}</text>
            <text y="0.5" textAnchor="middle" fontSize="0.38" fill="#1a1030">
              {`${(byTable[t.id] || []).length}/${t.capacity}${t.diet === "veg" ? " veg" : ""}`}
            </text>
            {t.accessible === false && <text y="1.4" textAnchor="middle" fontSize="0.45">🚫♿</text>}
            {Array.from({ length: t.capacity }, (_, i) => {
              const s = seatPosition({ x: 0, z: 0, capacity: t.capacity }, i);
              return <circle key={i} cx={s.x} cy={s.z} r="0.34" fill="none" stroke="#ffffff33" strokeWidth="0.05" />;
            })}
          </g>
        ))}

        {guests.map((g) => {
          const s = seats[g.id];
          if (!s) return null;
          const t = tables.find((x) => x.id === s.tableId);
          if (!t) return null;
          const p = seatPosition(t, s.seat);
          const x = t.x + (p.x - t.x);
          const z = t.z + (p.z - t.z);
          const sel = selectedId === g.id;
          const hi = highlight.includes(g.id);
          return (
            <g
              key={g.id}
              transform={`translate(${x} ${z})`}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(g.id);
              }}
              style={{ cursor: "pointer" }}
            >
              {g.wheelchair ? (
                <rect x="-0.38" y="-0.38" width="0.76" height="0.76" rx="0.12" fill={familyColor(g.familyId)} stroke={sel ? "#ffd23f" : "#fff"} strokeWidth={sel ? 0.14 : 0.06} />
              ) : (
                <circle r="0.4" fill={familyColor(g.familyId)} stroke={hi ? "#ffd23f" : sel ? "#ffffff" : g.elderly ? "#e6e6e6" : "#00000066"} strokeWidth={hi || sel ? 0.16 : g.elderly ? 0.1 : 0.04} />
              )}
              <text y="0.14" textAnchor="middle" fontSize="0.34" fontWeight="700" fill="#1a1030" pointerEvents="none">{initials(g.name)}</text>
              <title>{g.name}</title>
            </g>
          );
        })}

        {waiting.map((g, i) => {
          const p = crowdPosition(i, hall);
          return (
            <g key={g.id} transform={`translate(${p.x} ${p.z - 0.2})`} onClick={(e) => { e.stopPropagation(); onSelect(g.id); }} style={{ cursor: "pointer" }}>
              <circle r="0.3" fill={familyColor(g.familyId)} opacity="0.75" stroke={selectedId === g.id ? "#ffd23f" : "none"} strokeWidth="0.12" />
              <title>{g.name} (waiting)</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
