import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { BDNA, partner, type HelixLetter, type LetterCodon } from "../../shared/journey";
import { HELIX_SIDE_ANGLE, HelixModel, helixAt } from "./HelixModel";
import { cssValue } from "./colors";
import { flight, useJourney } from "./store";
import { Level } from "./Level";

const MINOR = (BDNA.minorGrooveDeg * Math.PI) / 180;
export const TILT = -0.32; // the helix lies a little turned, so it reads as 3D
// The start of the helix is turned a little, and reading letters are a little narrower than one letter's spacing.
export const START_TURN = 0.55;
export const READ_SCALE = 0.76;
export const READ_FRONT = 1.15; // reading letters sit this far in front of the helix's axis (just outside the backbones)

/**
 * Where a reading letter sits: at its own place along the helix and across it, but brought forward onto one plane
 * facing the student (dir = toward the student, in the helix's own units). Letters round the back of the helix then
 * never slide sideways over their neighbours in perspective, so every letter can be read.
 */
export function readingSpot(home: THREE.Vector3, dir: THREE.Vector3, out: THREE.Vector3) {
  const dx = dir.x, dy = dir.y, n = Math.hypot(dx, dy) || 1;
  const ux = dx / n, uy = dy / n;
  const along = home.x * ux + home.y * uy;
  return out.set(home.x - ux * along + ux * READ_FRONT, home.y - uy * along + uy * READ_FRONT, home.z);
}
const PLANE = new THREE.PlaneGeometry(0.34, 0.34);
const PLANE_SMALL = new THREE.PlaneGeometry(0.27, 0.27);

/** A letter written on its block colour (dark ink on the light letter colours keeps it readable). */
const textures = new Map<string, THREE.CanvasTexture>();
export function letterTexture(b: string) {
  const key = "ACGT".includes(b) ? b : "N";
  const hit = textures.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = cssValue(`base-${key.toLowerCase()}`);
  g.beginPath();
  g.roundRect(4, 4, 120, 120, 18);
  g.fill();
  g.lineWidth = 6;
  g.strokeStyle = cssValue("letter-ink");
  g.stroke();
  g.fillStyle = cssValue("letter-ink");
  g.font = "700 92px ui-monospace, Menlo, Consolas, monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(key, 64, 70);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(key, t);
  return t;
}

type Tag = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; reading: boolean; i: number };

/**
 * Stop 5: inside the helix, beside the gene's own letters. Each letter is written on its own block between the
 * backbones and turns to face the student; the partner letter fades when it sits right behind its pair.
 */
export function LettersLevel({ letters, codons, gene, stretch, focusIndex = null }: { letters: HelixLetter[]; codons: LetterCodon[]; gene: string; stretch: HelixLetter[]; focusIndex?: number | null }) {
  const viewport = useThree((s) => s.viewport);
  const camera = useThree((s) => s.camera);
  const len = Math.max(1, letters.length - 1) * BDNA.riseNm;
  const rest = Math.min(1.8, (viewport.width * 0.86) / (len + 0.9), viewport.height / 5.2);
  // The gene's letters, then the real letters that follow, so the helix carries on into the haze.
  const shown = useMemo(() => [...letters, ...stretch.slice(letters.length, letters.length + 24)], [letters, stretch]);
  const spin = useRef<THREE.Group>(null!);
  const tags = useMemo<Tag[]>(() => {
    const out: Tag[] = [];
    letters.forEach((l, i) => {
      const { th, z } = helixAt(i);
      for (const reading of [true, false]) {
        const a = reading ? th : th + MINOR;
        const base = reading ? l.base : partner(l.base);
        // The strand being read is drawn last and over everything (never hidden by a backbone), at full brightness.
        const mat = new THREE.MeshBasicMaterial({ map: letterTexture(base), transparent: true, toneMapped: false, depthTest: !reading, depthWrite: false, fog: !reading });
        mat.userData.base = reading ? 1 : 0.5;
        mat.userData.keepDepth = true;
        const mesh = new THREE.Mesh(reading ? PLANE : PLANE_SMALL, mat);
        mesh.position.set(0.5 * Math.cos(a), 0.5 * Math.sin(a), z);
        mesh.userData.home = mesh.position.clone();
        mesh.renderOrder = reading ? 20 : 4;
        if (reading) mesh.scale.setScalar(READ_SCALE);
        out.push({ mesh, mat, reading, i });
      }
    });
    return out;
  }, [letters]);

  // Arriving from the double helix: this helix starts lying the same way the double helix lay (which has gone by
  // now), through the middle of the view, and the view turns along it until it lies side on in front of you.
  const turnRef = useRef<THREE.Group>(null!);
  const START = HELIX_SIDE_ANGLE - Math.PI / 2;
  useFrame(() => {
    const g = turnRef.current;
    if (!g) return;
    const t = flight.p < 4 ? 1 - THREE.MathUtils.smoothstep(flight.p, 3.32, 3.95) : 0;
    g.rotation.set(0, TILT + t * (START - TILT), 0);
  });
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), fwd: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), inv: new THREE.Matrix4() }), []);
  useFrame((st) => {
    const g = spin.current;
    if (!g) return;
    g.rotation.z = START_TURN + (useJourney.getState().calm ? 0 : Math.sin(st.clock.elapsedTime * 0.25) * 0.2);
    g.updateWorldMatrix(true, false);
    g.getWorldQuaternion(tmp.q).invert().multiply(camera.quaternion);
    camera.getWorldDirection(tmp.fwd);
    // Toward the student, in the helix's own units: reading letters sit on the near side of their block.
    tmp.d.copy(tmp.fwd).negate().transformDirection(tmp.inv.copy(g.matrixWorld).invert());
    for (const t of tags) {
      t.mesh.quaternion.copy(tmp.q);
      if (t.reading) { readingSpot(t.mesh.userData.home as THREE.Vector3, tmp.d, t.mesh.position); continue; }
      const { th, z } = helixAt(t.i);
      // The other strand stays quiet, and fades further when it sits right behind its partner.
      tmp.c.set(Math.cos(th + MINOR) - Math.cos(th), Math.sin(th + MINOR) - Math.sin(th), 0).transformDirection(g.matrixWorld);
      const along = Math.abs(tmp.c.dot(tmp.fwd));
      t.mesh.getWorldPosition(tmp.p);
      tmp.c.set(0, 0, z).applyMatrix4(g.matrixWorld);
      const behind = tmp.p.sub(tmp.c).dot(tmp.fwd) > 0;
      t.mat.userData.base = (behind ? 0.35 : 0.55) * (1 - THREE.MathUtils.smoothstep(along, 0.55, 0.85));
    }
  });

  const stop = useJourney((s) => s.hud.stop);
  const x = (i: number) => i * BDNA.riseNm - len / 2;
  const show = stop === 4 && letters.length > 0;
  // Flying on to "One letter changes", the view closes in on the changed letters (further along the same helix).
  const focus = useMemo<[number, number, number]>(() => {
    if (focusIndex === null) return [0, 0, 0];
    const fx = x(focusIndex);
    return [fx * Math.cos(TILT), 0, -fx * Math.sin(TILT)];
  }, [focusIndex, len]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Level k={4} rest={rest} centre={[0, 0, 0]} focus={focus}>
      <group ref={turnRef} rotation={[0, TILT, 0]}>
        <group position={[-len / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <group ref={spin}>
            <HelixModel letters={shown} />
            {tags.map((t, k) => <primitive key={k} object={t.mesh} />)}
          </group>
        </group>
        {show ? (
          <>
            {codons.map((c) => (
              <Html key={`c${c.index}`} position={[(x(c.from) + x(c.to)) / 2, 1.55, 0]} center zIndexRange={[20, 0]}>
                <span className="j-codon" data-testid="codon-label">{c.label}</span>
              </Html>
            ))}
            <Html position={[x(0) - 0.2, 2.2, 0]} zIndexRange={[20, 0]}>
              <span className="j-label-plain" data-testid="reading-direction">{gene}, read this way &#8594;</span>
            </Html>
          </>
        ) : null}
      </group>
    </Level>
  );
}
