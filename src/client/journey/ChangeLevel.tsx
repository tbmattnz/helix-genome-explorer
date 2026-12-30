import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { BDNA, CHANGE_STOP, partner, type HelixLetter } from "../../shared/journey";
import type { ChangeView } from "../../shared/sickle";
import { HelixModel, helixAt } from "./HelixModel";
import { letterTexture, readingSpot } from "./LettersLevel";
import { cssColor } from "./colors";
import { useJourney } from "./store";
import { Level } from "./Level";

// Stop 6, "One letter changes": close beside three codons of HBB on the helix, the changed pair in the middle facing
// the student. Switching the pair swaps its two letters (the strand being read and its partner) and the amino acid.
const MINOR = (BDNA.minorGrooveDeg * Math.PI) / 180;
const TWIST = (2 * Math.PI) / BDNA.lettersPerTurn;
const TILT = -0.16;
const EXTRA = 9; // real letters either side, so the helix carries on into the haze
const PLANE = new THREE.PlaneGeometry(0.3, 0.3);
const PLANE_SMALL = new THREE.PlaneGeometry(0.24, 0.24);

type Tag = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; reading: boolean; k: number };

export function ChangeLevel({ view, stretch }: { view: ChangeView; stretch: HelixLetter[] }) {
  const viewport = useThree((s) => s.viewport);
  const camera = useThree((s) => s.camera);
  const switched = useJourney((s) => s.switched);
  const stop = useJourney((s) => s.hud.stop);
  const s0 = Math.max(0, stretch.findIndex((l) => l.pos === view.letters[0].pos));
  const w0 = Math.max(0, s0 - EXTRA);
  const local = s0 - w0; // index in the shown window of the first of the three codons
  const j = local + view.at; // the changed letter
  const shown = useMemo(() => {
    const w = stretch.slice(w0, s0 + view.letters.length + EXTRA).map((l) => ({ ...l }));
    if (switched && w[j]) w[j] = { ...w[j], base: view.letters[view.at].changedBase };
    return w;
  }, [stretch, w0, s0, view, switched, j]);
  const rest = Math.min((viewport.width * 0.62) / (view.letters.length * BDNA.riseNm), viewport.height / 3.4);
  const centreZ = helixAt(local + 4).z; // middle letter of the middle codon
  const spinZ = Math.PI - j * TWIST; // the changed pair faces the student

  const tags = useMemo<Tag[]>(() => {
    const out: Tag[] = [];
    view.letters.forEach((l, k) => {
      const { th, z } = helixAt(local + k);
      for (const reading of [true, false]) {
        const a = reading ? th : th + MINOR;
        const mat = new THREE.MeshBasicMaterial({ map: letterTexture(reading ? l.base : partner(l.base)), transparent: true, toneMapped: false, depthTest: !reading, depthWrite: false, fog: !reading });
        mat.userData.base = reading ? 1 : 0.5;
        mat.userData.keepDepth = true;
        const mesh = new THREE.Mesh(reading ? PLANE : PLANE_SMALL, mat);
        mesh.position.set(0.5 * Math.cos(a), 0.5 * Math.sin(a), z);
        mesh.userData.home = mesh.position.clone();
        mesh.renderOrder = reading ? 20 : 4;
        out.push({ mesh, mat, reading, k });
      }
    });
    return out;
  }, [view, local]);
  useEffect(() => {
    for (const t of tags) {
      const l = view.letters[t.k];
      const b = switched && l.changed ? l.changedBase : l.base;
      t.mat.map = letterTexture(t.reading ? b : partner(b));
      t.mat.needsUpdate = true;
    }
  }, [tags, switched, view]);

  // A gold ring round the pair that changes, always facing the student (with a label, so it never relies on colour alone).
  const ring = useMemo(() => {
    const { th, z } = helixAt(j);
    const a = new THREE.Vector3(0.9 * Math.cos(th), 0.9 * Math.sin(th), z), b = new THREE.Vector3(0.9 * Math.cos(th + MINOR), 0.9 * Math.sin(th + MINOR), z);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    return { mid: [mid.x, mid.y, mid.z] as [number, number, number], r: a.distanceTo(b) * 0.62 };
  }, [j]);
  const ringMat = useMemo(() => {
    const m = new THREE.MeshBasicMaterial({ color: cssColor("marker"), toneMapped: false, depthTest: false, transparent: true });
    m.userData.keepDepth = true;
    return m;
  }, []);
  const ringRef = useRef<THREE.Mesh>(null!);

  const spin = useRef<THREE.Group>(null!);
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), fwd: new THREE.Vector3(), d: new THREE.Vector3(), inv: new THREE.Matrix4() }), []);
  useFrame(() => {
    const g = spin.current;
    if (!g) return;
    g.updateWorldMatrix(true, false);
    g.getWorldQuaternion(tmp.q).invert().multiply(camera.quaternion);
    camera.getWorldDirection(tmp.fwd);
    tmp.d.copy(tmp.fwd).negate().transformDirection(tmp.inv.copy(g.matrixWorld).invert());
    for (const t of tags) {
      t.mesh.quaternion.copy(tmp.q);
      if (t.reading) readingSpot(t.mesh.userData.home as THREE.Vector3, tmp.d, t.mesh.position);
    }
    if (ringRef.current) ringRef.current.quaternion.copy(tmp.q);
  });

  const x = (k: number) => helixAt(local + k).z - centreZ;
  const show = stop === CHANGE_STOP;
  return (
    <Level k={CHANGE_STOP} rest={rest} centre={[0, 0, 0]} focus={[0, 0, 0]}>
      <group rotation={[0, TILT, 0]}>
        <group position={[-centreZ, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <group ref={spin} rotation={[0, 0, spinZ]}>
            <HelixModel letters={shown} />
            {tags.map((t, k) => <primitive key={k} object={t.mesh} />)}
            <mesh ref={ringRef} position={ring.mid} material={ringMat} renderOrder={19}>
              <torusGeometry args={[ring.r, 0.035, 8, 48]} />
            </mesh>
          </group>
        </group>
        {show ? (
          <Html position={[x(view.at), -ring.r - 0.15, 0]} className="j-pointer-up" zIndexRange={[20, 0]}>
            <span data-testid="label-changed-pair">{switched ? "This pair changed" : "This pair can change"}</span>
          </Html>
        ) : null}
        {show ? view.codons.map((c) => (
          <Html key={c.index} position={[(x(c.from) + x(c.to)) / 2, 1.6, 0]} center zIndexRange={[20, 0]}>
            <span className={c.changed && switched ? "j-codon j-codon-changed" : "j-codon"} data-testid={c.changed ? "change-codon" : "codon-label"}>
              {switched ? c.after : c.before}{c.changed && switched ? ", changed" : ""}
            </span>
          </Html>
        )) : null}
      </group>
    </Level>
  );
}
