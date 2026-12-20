import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { avoidTables } from "./layout.js";

const dir = new THREE.Vector3();
const right = new THREE.Vector3();

// Camera rig: first-person walking (WASD / arrows) and a top-down view (T).
export default function Rig({ mode, active, controlsRef, onPick, tables, hall }) {
  const { camera, gl, scene } = useThree();
  const keys = useRef({});
  const saved = useRef(null);
  const ray = useMemo(() => new THREE.Raycaster(), []);
  const hallRef = useRef(hall);
  hallRef.current = hall;
  const activeRef = useRef(active);
  const modeRef = useRef(mode);
  activeRef.current = active;
  modeRef.current = mode;

  // Start at the stage end, looking down the hall toward the entrance.
  useEffect(() => {
    camera.position.set(0, 1.6, -hallRef.current.depth / 2 + 5.8);
    camera.rotation.set(0, Math.PI, 0);
  }, [camera]);

  // Switch between first-person and top-down.
  useEffect(() => {
    if (mode === "top") {
      saved.current = { p: camera.position.clone(), q: camera.quaternion.clone() };
      document.exitPointerLock?.();
      camera.up.set(0, 0, -1); // stage at the top of the screen
      const h = hallRef.current;
      camera.position.set(0, Math.max(h.depth * 1.15, h.width * 1.05), 0);
      camera.lookAt(0, 0, 0);
    } else if (saved.current) {
      camera.up.set(0, 1, 0);
      camera.position.copy(saved.current.p);
      camera.quaternion.copy(saved.current.q);
      saved.current = null;
    }
  }, [mode, camera]);

  // Keyboard state.
  useEffect(() => {
    const typing = (e) => ["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName);
    const down = (e) => {
      if (typing(e)) return;
      keys.current[e.key.toLowerCase()] = true;
    };
    const up = (e) => {
      keys.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // Click: lock the mouse if it is free; if it is locked, pick the guest under the crosshair.
  useEffect(() => {
    const el = gl.domElement;
    const onClick = () => {
      if (!activeRef.current || modeRef.current !== "fps") return;
      if (!document.pointerLockElement) {
        controlsRef.current?.lock?.();
        return;
      }
      ray.setFromCamera(new THREE.Vector2(0, 0), camera);
      ray.far = 14;
      const hits = ray.intersectObjects(scene.children, true);
      for (const h of hits) {
        let o = h.object;
        while (o) {
          if (o.userData?.guestId) {
            onPick(o.userData.guestId);
            return;
          }
          o = o.parent;
        }
      }
      onPick(null);
    };
    el.addEventListener("click", onClick);
    return () => el.removeEventListener("click", onClick);
  }, [gl, camera, scene, ray, onPick, controlsRef]);

  // Walking.
  useFrame((_, dt) => {
    if (modeRef.current !== "fps" || !activeRef.current) return;
    const k = keys.current;
    const f = (k["w"] || k["arrowup"] ? 1 : 0) - (k["s"] || k["arrowdown"] ? 1 : 0);
    const s = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0);
    if (!f && !s) {
      camera.position.y = 1.6;
      return;
    }
    camera.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    right.crossVectors(dir, camera.up).normalize();
    const speed = 3.2 * Math.min(dt, 0.05);
    const mx = dir.x * f + right.x * s;
    const mz = dir.z * f + right.z * s;
    const len = Math.hypot(mx, mz) || 1;
    const p = { x: camera.position.x + (mx / len) * speed, z: camera.position.z + (mz / len) * speed };
    // walls, stage edge, and tables
    const h = hallRef.current;
    p.x = Math.max(-h.width / 2 + 0.7, Math.min(h.width / 2 - 0.7, p.x));
    p.z = Math.max(-h.depth / 2 + 4.4, Math.min(h.depth / 2 - 0.7, p.z));
    avoidTables(p, tables, 2.3);
    camera.position.set(p.x, 1.6, p.z);
  });

  return null;
}
