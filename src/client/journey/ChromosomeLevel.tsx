import { useMemo } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { Chromosome } from "../../shared/genome";
import { CHROMATID_WIDTH_UM, bandAt, metaphaseLengthUm } from "../../shared/journey";
import { cssColor, cssValue } from "./colors";
import { useJourney } from "./store";
import { Level, type V3 } from "./Level";
import { GatherFibre } from "./GatherFibre";
import { smoothstep } from "../../shared/journey";

const TILT = new THREE.Euler(0, 0.35, 0.08);
const STAINS = ["gneg", "gpos25", "gpos50", "gpos75", "gpos100", "acen", "gvar", "stalk"];

/** The real bands of the chromosome, from genome-overview.json, painted top (p end) to bottom (q end). */
function bandTexture(c: Chromosome): THREE.CanvasTexture {
  const h = 2048;
  const cv = document.createElement("canvas");
  cv.width = 4; cv.height = h;
  const ctx = cv.getContext("2d")!;
  ctx.fillStyle = cssValue("band-gneg");
  ctx.fillRect(0, 0, 4, h);
  for (const b of c.bands) {
    ctx.fillStyle = cssValue(`band-${STAINS.includes(b.stain) ? b.stain : "unknown"}`);
    const y0 = (b.startBp / c.lengthBp) * h, y1 = (b.endBp / c.lengthBp) * h;
    ctx.fillRect(0, y0, 4, Math.max(1, y1 - y0));
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** One chromatid: a tube pinched at the centromere and rounded at both ends, bowed out from its partner. */
function chromatid(L: number, yc: number, side: number): THREE.BufferGeometry {
  const r0 = CHROMATID_WIDTH_UM / 2;
  const g = new THREE.CylinderGeometry(1, 1, L, 28, 240, true);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let r = r0 * (1 - 0.5 * Math.exp(-(((y - yc) / (0.045 * L)) ** 2)));
    const e = L / 2 - Math.abs(y);
    if (e < r0) r *= Math.sqrt(Math.max(0, 1 - ((r0 - e) / r0) ** 2));
    p.setXYZ(i, x * r + side * (r0 * 0.92 + 0.045 * Math.abs(y - yc)), y, z * r);
  }
  g.computeVertexNormals();
  return g;
}

export function ChromosomeLevel({ c, gene, genePos }: { c: Chromosome; gene: string; genePos: { startBp: number; endBp: number } | null }) {
  const L = metaphaseLengthUm(c.lengthBp);
  const y = (bp: number) => L / 2 - (bp / c.lengthBp) * L;
  const yc = y(c.centromere.midBp);
  const built = useMemo(() => {
    const tex = bandTexture(c);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0, emissive: cssColor("chromo-glow"), emissiveIntensity: 0.18 });
    const ring = new THREE.MeshBasicMaterial({ color: cssColor("marker") });
    return { a: chromatid(L, yc, -1), b: chromatid(L, yc, 1), mat, ring, tex };
  }, [c, L, yc]);
  // The surface forms as the fibre gathers (before that, only the loose fibre shows).
  const onGather = (m: number) => {
    const s = smoothstep(0.7, 1, m);
    built.mat.userData.base = s;
    built.ring.userData.base = s;
  };
  const gy = genePos ? y((genePos.startBp + genePos.endBp) / 2) : null;
  const band = genePos ? bandAt(c, genePos.startBp) : null;
  const r0 = CHROMATID_WIDTH_UM / 2;
  const fv = gy === null ? new THREE.Vector3() : new THREE.Vector3(-(r0 * 0.92 + 0.045 * Math.abs(gy - yc)), gy, r0 * 0.6).applyEuler(TILT);
  const focus: V3 = [fv.x, fv.y, fv.z];
  const stop = useJourney((s) => s.hud.stop);
  const rest = Math.min(2.6, 7 / L);
  return (
    <Level k={1} rest={rest} centre={[0, 0, 0]} focus={focus}>
      <group rotation={TILT}>
        <GatherFibre L={L} yc={yc} onGather={onGather} />
        <mesh geometry={built.a} material={built.mat} />
        <mesh geometry={built.b} material={built.mat} />
        {gy !== null ? (
          <mesh position={[0, gy, 0]} rotation={[Math.PI / 2, 0, 0]} material={built.ring}>
            <torusGeometry args={[r0 * 2.5 + 0.05 * Math.abs(gy - yc), 0.022, 8, 72]} />
          </mesh>
        ) : null}
        {stop === 1 && gy !== null ? (
          <Html position={[r0 * 3.2 + 0.05 * Math.abs(gy - yc), gy, 0]} className="j-label" zIndexRange={[20, 0]}>
            <span data-testid="label-gene-place">{gene}{band ? `, band ${band}` : ""}</span>
          </Html>
        ) : null}
        {stop === 1 ? (
          <Html position={[-r0 * 3.4, yc, 0]} className="j-label j-label-left" zIndexRange={[20, 0]}>
            <span>Centromere</span>
          </Html>
        ) : null}
      </group>
    </Level>
  );
}
