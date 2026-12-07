// Fernley Court in real time: a block of 24 homes, each with a room behind the glass.
// Everything is built from code here, so there are no outside models or textures.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Bucket } from "@/lib/duties";

const BAY = 4.4, STOREY = 2.9, BASE = 0.8, DEEP = 4.6, W = 2.05, H = 2.56;
export const FLATS = 24;
const at = (i: number) => ({ x: ((i % 6) - 2.5) * BAY, y: BASE + Math.floor(i / 6) * STOREY });

// Light in a window means something; a home with nothing running is plain warm white.
const LIGHT: Partial<Record<Bucket, [number, number]>> = { decide: [0xd6eaff, 2.5], overdue: [0xff2214, 6.5], soon: [0xffab14, 6], ontime: [0x4fe0b4, 4] };
const DAMP = [8, 14, 17, 21];
const KIND: Record<number, "bed" | "living" | "kitchen" | "hall"> = { 14: "bed", 17: "bed", 8: "bed", 21: "living", 2: "living", 19: "bed", 11: "kitchen", 13: "kitchen", 6: "kitchen", 1: "kitchen", 23: "living", 4: "hall" };

const NOISE = /* glsl */ `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.;a*=.5;}return s;}`;

type Put = { color: number; flat?: number; glow?: number };
const BRICK = 0x8a4a38;
/** Gathers many small shapes into one mesh, so a whole street of rooms is one draw call. */
class Pile {
  p: number[] = []; n: number[] = []; c: number[] = []; f: number[] = []; g: number[] = []; l: number[] = []; ix: number[] = [];
  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, { color, flat = -1, glow = 0 }: Put) {
    const base = this.p.length / 3, P = geo.attributes.position, N = geo.attributes.normal, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), c = new THREE.Color(color);
    const lamp = flat >= 0 ? at(flat) : { x: 0, y: 0 };
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(c.r, c.g, c.b); this.f.push(flat); this.g.push(glow); this.l.push(lamp.x, lamp.y + 2.05, -2.1);
    }
    if (geo.index) for (let i = 0; i < geo.index.count; i++) this.ix.push(base + geo.index.getX(i));
    else for (let i = 0; i < P.count; i++) this.ix.push(base + i);
    geo.dispose();
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number, put: Put, round = 0, ry = 0, rx = 0, rz = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2, h / 2, d / 2) * 0.99) : new THREE.BoxGeometry(w, h, d);
    this.add(g, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)), put);
  }
  rod(x: number, y: number, z: number, r1: number, r2: number, h: number, put: Put, rx = 0, rz = 0, seg = 14) {
    this.add(new THREE.CylinderGeometry(r1, r2, h, seg), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(1, 1, 1)), put);
  }
  ball(x: number, y: number, z: number, r: number, put: Put, sy = 1) {
    this.add(new THREE.SphereGeometry(r, 16, 12), new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z), put);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    const set = (k: string, a: number[], s: number) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    set("position", this.p, 3); set("normal", this.n, 3); set("color", this.c, 3); set("aFlat", this.f, 1); set("aGlow", this.g, 1); set("aLamp", this.l, 3);
    g.setIndex(this.ix);
    return g;
  }
}

const rand = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
const smooth = (x: number, a = 0, b = 1) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function furnish(pile: Pile, i: number) {
  const { x, y } = at(i), r = rand(i * 977 + 13);
  const b = (dx: number, dy: number, dz: number, w: number, h: number, d: number, color: number, round = 0.03, o: { ry?: number; rx?: number; rz?: number; glow?: number } = {}) => pile.box(x + dx, y + dy, dz, w, h, d, { color, flat: i, glow: o.glow ?? 0 }, round, o.ry ?? 0, o.rx ?? 0, o.rz ?? 0);
  const rod = (dx: number, dy: number, dz: number, r1: number, r2: number, h: number, color: number, o: { rx?: number; rz?: number; glow?: number } = {}) => pile.rod(x + dx, y + dy, dz, r1, r2, h, { color, flat: i, glow: o.glow ?? 0 }, o.rx ?? 0, o.rz ?? 0);
  const ball = (dx: number, dy: number, dz: number, rr: number, color: number, sy = 1, glow = 0) => pile.ball(x + dx, y + dy, dz, rr, { color, flat: i, glow }, sy);
  const kind = KIND[i] ?? (["living", "bed", "living", "kitchen"] as const)[Math.floor(r() * 4)];
  const wall = [0xcfc6b4, 0xb9c4bd, 0xd6bfae, 0xc3c8d0, 0xd8cfb2, 0xc9b7bd][Math.floor(r() * 6)];

  // Shell
  b(0, H / 2, -DEEP - 0.05, W * 2 + 0.2, H, 0.1, wall, 0);
  for (const s of [-1, 1]) b(s * (W + 0.05), H / 2, -DEEP / 2, 0.1, H, DEEP, wall, 0);
  b(0, -0.05, -DEEP / 2, W * 2, 0.1, DEEP, kind === "kitchen" ? 0x8d8a80 : 0x7a5c42, 0);
  b(0, H + 0.05, -DEEP / 2, W * 2, 0.1, DEEP, 0xe6e2d8, 0);
  for (const s of [-1, 1]) b(s * (W - 0.02), 0.06, -DEEP / 2, 0.04, 0.12, DEEP, 0xe9e4da, 0);
  b(0, 0.06, -DEEP + 0.02, W * 2, 0.12, 0.04, 0xe9e4da, 0);
  // Pendant lamp
  rod(0, 2.36, -2.1, 0.012, 0.012, 0.4, 0x333333);
  rod(0, 2.12, -2.1, 0.11, 0.25, 0.2, 0xf3ead6, { glow: 0.9 });
  // Curtains
  const cloth = [0x8a4b3f, 0x4c6b66, 0xb58b4c, 0x5b5f82, 0xa9a296][Math.floor(r() * 5)], folds = 4 + Math.floor(r() * 6);
  for (const s of [-1, 1]) for (let k = 0; k < folds; k++) rod(s * (1.86 - k * 0.085), 1.62, -0.3 - (k % 2) * 0.05, 0.06, 0.07, 1.75, cloth);
  // Door in the back wall
  b(W - 0.75, 1, -DEEP + 0.03, 0.82, 2, 0.05, 0xe8e1d2, 0.01); ball(W - 1.08, 1, -DEEP + 0.09, 0.035, 0xb79a5b);

  const picture = (dx: number, dy: number, w: number, h: number, c: number) => { b(dx, dy, -DEEP + 0.03, w + 0.08, h + 0.08, 0.04, 0x3a2c22, 0.01); b(dx, dy, -DEEP + 0.055, w, h, 0.02, c, 0); };
  const plant = (dx: number, dz: number, s = 1) => { rod(dx, 0.16 * s, dz, 0.16 * s, 0.11 * s, 0.32 * s, 0xb5633f); for (let k = 0; k < 9; k++) { const a = k * 2.4; b(dx + Math.cos(a) * 0.14 * s, (0.56 + (k % 3) * 0.13) * s, dz + Math.sin(a) * 0.14 * s, 0.09 * s, 0.5 * s, 0.02, 0x3f6f4e, 0.01, { ry: a, rz: Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 }); } };
  const radiator = (dx: number, dz: number, ry = 0) => { for (let k = 0; k < 9; k++) b(dx + (ry ? 0 : (k - 4) * 0.1), 0.42, dz + (ry ? (k - 4) * 0.1 : 0), ry ? 0.08 : 0.08, 0.55, ry ? 0.08 : 0.08, 0xdedbd2, 0.03); };

  if (kind === "bed") {
    const child = i === 14;
    b(-1.0, 0.24, -3.2, 1.15, 0.28, 2.3, 0x9c7652); b(-1.0, 0.65, -4.4, 1.15, 0.9, 0.08, 0x8a6544);
    b(-1.0, 0.46, -3.2, 1.08, 0.2, 2.2, 0xf1ece0, 0.08);
    b(-1.0, 0.53, -2.85, 1.16, 0.16, 1.5, child ? 0xd9a441 : 0x6f87a0, 0.08); b(-1.0, 0.6, -4.1, 0.75, 0.14, 0.42, 0xf7f3ea, 0.07);
    b(0.02, 0.27, -4.2, 0.5, 0.54, 0.42, 0xa07a55); rod(0.02, 0.63, -4.2, 0.05, 0.08, 0.18, 0x6b5a48); rod(0.02, 0.83, -4.2, 0.1, 0.17, 0.22, 0xffe9c4, { glow: 1.4 });
    b(1.7, 0.95, -2.3, 0.6, 1.9, 1.3, 0xb39067); b(1.39, 0.95, -2.3, 0.02, 1.8, 0.02, 0x5c4530, 0);
    b(0.1, 0.005, -2.7, 1.5, 0.02, 1.3, child ? 0x9db7a4 : 0x9b6f64, 0.01);
    if (child) {
      // A small girl's things. Nobody needs to be shown.
      ball(-0.75, 0.74, -3.85, 0.13, 0xa8744a, 1.1); ball(-0.75, 0.93, -3.85, 0.1, 0xa8744a); for (const s of [-1, 1]) ball(-0.75 + s * 0.08, 1.02, -3.85, 0.04, 0xa8744a);
      for (const [dx, dy, c] of [[-1.5, 1.55, 0xf2b8a0], [-1.12, 1.4, 0xf5e6a8], [0.15, 1.5, 0xb5d4e0]] as const) b(dx, dy, -DEEP + 0.02, 0.3, 0.24, 0.02, c, 0, { rz: dx * 0.06 });
      for (let k = 0; k < 4; k++) b(0.55 + (k % 2) * 0.18, 0.09 + Math.floor(k / 2) * 0.17, -3.0 + (k % 3) * 0.03, 0.16, 0.16, 0.16, [0xc8553d, 0x3f7d9c, 0xe0b040, 0x5d8a5a][k], 0.02, { ry: k * 0.4 });
    } else picture(-1, 1.6, 0.7, 0.5, 0x6c8f9a);
  } else if (kind === "living") {
    const old = i === 2;
    b(-0.55, 0.28, -3.7, 2.1, 0.36, 0.85, 0x7b6a58, 0.1); b(-0.55, 0.65, -4.08, 2.1, 0.62, 0.26, 0x7b6a58, 0.12); for (const s of [-1, 1]) b(-0.55 + s * 1.0, 0.46, -3.7, 0.24, 0.45, 0.85, 0x6f5f4f, 0.1);
    b(-1.05, 0.62, -3.85, 0.42, 0.36, 0.16, 0xc88a3e, 0.08, { rx: -0.3 }); b(-0.1, 0.62, -3.85, 0.42, 0.36, 0.16, 0x4e7472, 0.08, { rx: -0.3 });
    b(-0.4, 0.005, -2.6, 2.2, 0.02, 1.4, 0x86543f, 0.01); b(-0.4, 0.3, -2.6, 0.95, 0.06, 0.5, 0x9b7346); for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(-0.4 + sx * 0.4, 0.14, -2.6 + sz * 0.18, 0.02, 0.02, 0.28, 0x6b4e30);
    rod(-0.25, 0.37, -2.55, 0.05, 0.04, 0.1, 0xe7e2d5);
    picture(-0.9, 1.65, 0.55, 0.42, 0x8aa27b); picture(-0.1, 1.7, 0.4, 0.52, 0xb0886a);
    rod(1.6, 0.75, -4.2, 0.02, 0.02, 1.5, 0x4a4036); rod(1.6, 1.58, -4.2, 0.15, 0.26, 0.28, 0xffe7bd, { glow: i % 2 ? 1.1 : 0 });
    plant(1.65, -1.5); radiator(-1.96, -2.2, 1);
    b(1.75, 0.34, -2.9, 0.4, 0.5, 1.0, 0x5a4534); b(1.8, 0.92, -2.9, 0.06, 0.56, 0.95, 0x10151c, 0.01, { glow: i === 10 || i === 20 ? 0.5 : 0 });
    if (old) {
      // Flat 3: no heating. Coat and blanket on the chair, a small electric heater, two mugs.
      b(0.75, 0.3, -2.4, 0.85, 0.4, 0.8, 0x5f6f5a, 0.1, { ry: -0.5 }); b(0.92, 0.75, -2.68, 0.85, 0.85, 0.22, 0x5f6f5a, 0.1, { ry: -0.5 });
      b(0.72, 0.53, -2.36, 0.8, 0.1, 0.72, 0xa8574a, 0.05, { ry: -0.4 }); b(0.5, 0.3, -2.02, 0.75, 0.5, 0.08, 0xa8574a, 0.04, { ry: -0.5, rx: 0.15 });
      b(-0.6, 0.22, -1.7, 0.6, 0.4, 0.14, 0xb8b4aa, 0.03); for (const k of [-1, 0, 1]) rod(-0.6, 0.22 + k * 0.1, -1.61, 0.014, 0.014, 0.5, 0xff7a2a, { rz: Math.PI / 2, glow: 2.5 });
    }
  } else if (kind === "kitchen") {
    for (let k = 0; k < 4; k++) { const dx = -1.55 + k * 0.62; const cook = k === 2; b(dx, 0.43, -4.25, 0.6, 0.86, 0.6, cook ? 0xd9d7d0 : 0xa9b59f, 0.02); if (cook) { b(dx, 0.4, -3.94, 0.46, 0.4, 0.03, 0x23272a, 0.02); for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(dx + sx * 0.14, 0.91, -4.25 + sz * 0.13, 0.09, 0.09, 0.02, 0x25282b); } else b(dx, 0.7, -3.94, 0.16, 0.02, 0.02, 0x6d6d66, 0); }
    b(-0.62, 0.89, -4.25, 2.52, 0.05, 0.64, 0xcfc6b2, 0.01); for (const k of [0, 1, 3]) b(-1.55 + k * 0.62, 1.85, -4.4, 0.6, 0.65, 0.34, 0xa9b59f, 0.02);
    for (let k = 0; k < 12; k++) for (let j = 0; j < 2; j++) b(-1.75 + k * 0.21, 1.06 + j * 0.21, -DEEP + 0.01, 0.2, 0.2, 0.02, (k + j) % 5 ? 0xe4e6df : 0x9fbcb3, 0.01);
    rod(-1.5, 1.02, -4.3, 0.09, 0.1, 0.2, 0xb84a3a); b(1.0, 0.72, -2.3, 1.0, 0.05, 0.75, 0xb58d5f); for (const sx of [-1, 1]) for (const sz of [-1, 1]) rod(1.0 + sx * 0.42, 0.35, -2.3 + sz * 0.3, 0.025, 0.025, 0.7, 0x8a6a45);
    for (const s of [-1, 1]) { b(1.0 + s * 0.1, 0.42, -2.3 + s * 0.75, 0.4, 0.05, 0.4, 0x8a6a45); b(1.0 + s * 0.1, 0.72, -2.3 + s * 0.94, 0.4, 0.6, 0.05, 0x8a6a45); }
    rod(1.05, 0.8, -2.25, 0.1, 0.06, 0.1, 0xd8a14a);
    if (i === 11) {
      // Flat 12: the cooker pulled out, bare wires behind it.
      for (const [dx, c, z] of [[-0.28, 0x7a4a2a, 0.15], [-0.2, 0x2f5fb0, -0.1], [-0.12, 0xc9b23a, 0.35]] as const) { rod(dx, 1.32, -4.5, 0.014, 0.014, 0.5, c, { rz: z }); ball(dx + Math.sin(z) * 0.25, 1.07, -4.5, 0.022, 0xd98a4a, 1, 1.2); }
      b(-0.2, 1.62, -DEEP + 0.04, 0.34, 0.24, 0.05, 0x2c2a28, 0.01);
    }
    if (i === 6) { b(-1.85, 0.75, -3.2, 0.36, 1.5, 0.9, 0xe1ddd0, 0.02); b(-1.66, 0.95, -3.0, 0.03, 0.9, 0.42, 0xd2cdbd, 0.01, { ry: 0.6 }); b(-1.72, 0.95, -3.25, 0.16, 0.42, 0.36, 0x8f9497, 0.03); rod(-1.72, 0.45, -3.25, 0.03, 0.03, 0.9, 0xb8862f); }
    if (i === 13) { rod(1.55, 0.14, -4.56, 0.1, 0.1, 0.03, 0x0c0a09, { rx: Math.PI / 2 }); for (let k = 0; k < 9; k++) b(1.2 + r() * 0.6, 0.015, -4.2 + r() * 0.5, 0.03, 0.02, 0.015, 0x17120f, 0); }
  } else {
    for (let k = 0; k < 10; k++) { b(-1.4 + k * 0.3, 0.11 + k * 0.22, -3.5, 0.34, 0.08, 1.2, 0x8c6a48, 0.01, { rz: k === 2 ? -0.28 : 0 }); b(-1.55 + k * 0.3, 0.02 + k * 0.22, -3.5, 0.04, 0.22, 1.2, 0xd8d0c0, 0); }
    rod(-0.1, 1.25, -2.8, 0.03, 0.03, 2.6, 0xb08a5c, { rz: -Math.PI / 2 + 0.36 }); for (let k = 0; k < 6; k++) rod(-1.3 + k * 0.36, 0.55 + k * 0.18, -2.8, 0.018, 0.018, 0.95, 0xe3dccd, { rz: k > 3 ? 0.35 : 0 });
    b(1.2, 0.005, -2, 1.2, 0.02, 0.8, 0x7a4f3c, 0.01); picture(-1.2, 1.9, 0.4, 0.5, 0x7a94a0);
  }
}

function tree(pile: Pile, x: number, z: number, h: number, seed: number) {
  const r = rand(seed), up = new THREE.Vector3(0, 1, 0);
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, rad: number, depth: number) => {
    const to = from.clone().addScaledVector(dir, len), mid = from.clone().add(to).multiplyScalar(0.5);
    pile.add(new THREE.CylinderGeometry(rad * 0.68, rad, len, depth > 4 ? 8 : 4, 1, true), new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(up, dir), new THREE.Vector3(1, 1, 1)), { color: 0x2c2a28 });
    if (!depth) return;
    for (let k = 0, n = depth > 4 ? 3 : 2 + Math.round(r()); k < n; k++) {
      const d = dir.clone().add(new THREE.Vector3((r() - 0.5) * 1.5, r() * 0.35, (r() - 0.5) * 1.5)).normalize();
      grow(to.clone().addScaledVector(dir, -len * 0.06), d, len * (0.66 + r() * 0.2), rad * 0.62, depth - 1);
    }
  };
  grow(new THREE.Vector3(x, 0, z), new THREE.Vector3(0.04, 1, 0.02).normalize(), h * 0.26, h * 0.022, 6);
}

// hour, sky top, horizon, sun colour, sun strength, ambient, exposure
const SKY: [number, number, number, number, number, number, number][] = [
  [0, 0x07110f, 0x16271f, 0xa9cdb8, 0.45, 0.42, 1.1], [6.3, 0x0c1a17, 0x2b4036, 0xa9cdb8, 0.45, 0.46, 1.1], [7.2, 0x4f6f66, 0xf0a882, 0xff9a62, 1.5, 0.7, 1.05], [8.2, 0x86a498, 0xffc9a2, 0xffb27a, 2.8, 1.05, 1],
  [10, 0x7f9f92, 0xd8e0cf, 0xffe6c4, 2.7, 1.2, 0.95], [13.8, 0x7a9a8e, 0xcfdacb, 0xfff0dc, 2.8, 1.25, 0.95], [15.3, 0x4f7267, 0xc3cbb0, 0xffd9ab, 1.8, 1, 1],
  [16.2, 0x1e3a35, 0x86a48f, 0xd9ead8, 0.55, 0.85, 1.15], [16.9, 0x162d29, 0x5d7d6c, 0xc4dccb, 0.5, 0.66, 1.15], [18.2, 0x0a1815, 0x233a31, 0xa9cdb8, 0.45, 0.46, 1.1], [24, 0x07110f, 0x16271f, 0xa9cdb8, 0.45, 0.42, 1.1],
];

type Pose = { p: THREE.Vector3; l: THREE.Vector3; fov: number; sx: number; sy: number };
const mixPose = (a: Pose, b: Pose, t: number): Pose => ({ p: a.p.clone().lerp(b.p, t), l: a.l.clone().lerp(b.l, t), fov: a.fov + (b.fov - a.fov) * t, sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t });

export type Pin = { flat: number; x: number; y: number; show: number };
export type CourtState = {
  /** Light of day to show, in hours. May run past 24 so a drag can pass several days. */
  hour: number;
  /** Null for a home with nothing reported; undefined for no home at all, which stays dark. */
  status: (Bucket | null | undefined)[];
  hover: number | null;
  /** The flat being visited, or null for outside. */
  flat: number | null;
  /** Progress through the scroll story, 0 to 1. */
  story: number;
  /** How bad the mould is, 0 to 1. */
  mould: number; rain: number; held: boolean;
  /** Turns the visited room's own lamp off, so the torch has work to do. */
  dark: number;
  /** Homes relit, one after another, 0 to 1. */
  warm: number;
  /** Puts the other homes' lights out, 0 to 1. */
  dim: number;
  /** Stop at the window. Only the demo's rooms are furnished to match their cases. */
  peek: boolean;
};

export function createCourt(canvas: HTMLCanvasElement, opts: { still: boolean; onFrame: (pins: Pin[], inside: number) => void; /** The board: the whole block, straight on, with no text to leave room for. */ app?: boolean; sign?: string; /** Even the plainest picture is too slow here. */ onSlow: () => void }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  // Drawn by the processor instead of a graphics chip, this would freeze the page.
  const gl = renderer.getContext(), chip = gl.getExtension("WEBGL_debug_renderer_info");
  if (chip && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(chip.UNMASKED_RENDERER_WEBGL)))) { renderer.dispose(); throw new Error("no graphics chip"); }
  const small = innerWidth < 760;
  let ratio = Math.min(devicePixelRatio, small ? 1.6 : 1.75);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.08, 260);
  scene.fog = new THREE.FogExp2(0x22382f, 0.0125);
  const state: CourtState = { hour: 16.35, status: Array(FLATS).fill(null), hover: null, flat: null, story: 0, mould: 0.75, rain: 1, held: false, dim: 0, dark: 0, warm: 0, peek: false };
  const U = {
    time: { value: 0 }, day: { value: 0 }, hover: { value: -1 }, mould: { value: 0.75 }, rain: { value: 1 }, grey: { value: 0 },
    lamp: { value: Array.from({ length: FLATS }, () => new THREE.Color(0, 0, 0)) }, top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, fog: { value: new THREE.Color() }, inside: { value: 0 }, flat: { value: -1 }, torch: { value: new THREE.Vector3() }, beam: { value: 0 }, ray: { value: new THREE.Vector3() }, pane: { value: 0 }, aspect: { value: 1.6 },
  };

  // --- Sky -----------------------------------------------------------------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { time: U.time, top: U.top, hor: U.hor, sun: U.sun, day: U.day },
    vertexShader: `varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 d;uniform float time,day;uniform vec3 top,hor,sun;${NOISE}
      void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(-.02,.62,h),.62));
      float g=pow(max(dot(v,normalize(vec3(-.62,.05,-.78))),0.),7.);c+=sun*g*.24*(1.-h);
      vec2 q=v.xz/(h+.16);float n=fbm(q*.85+vec2(time*.012,time*.004)),n2=fbm(q*1.9+vec2(time*.02,3.));float cl=smoothstep(.42,.78,n*.72+n2*.36)*smoothstep(0.,.14,h);
      vec3 lit=mix(hor*.8+sun*.1,vec3(.84,.86,.8),day*.75);c=mix(c,mix(top*.55,lit,smoothstep(.35,.8,n2)),cl*.62);
      gl_FragColor=vec4(c,1.);}`,
  }));
  scene.add(sky);

  // --- Rooms ---------------------------------------------------------------
  const rooms = new Pile();
  for (let i = 0; i < FLATS; i++) furnish(rooms, i);
  const ROOM_LIGHT = `
    vec3 L=vLamp-vW;float dl=length(L);vec3 n=normalize(vN);float nl=dot(n,L/dl)*.5+.5;
    vec3 rel=vW-vLamp;float ax=2.05-abs(rel.x),ay0=rel.y+2.05,ay1=.51-rel.y,az=rel.z+2.5;
    float ao=mix(1.,smoothstep(-.1,.8,ax),(1.-abs(n.x))*.55)*mix(1.,smoothstep(-.15,.7,min(ay0,ay1+.2)),(1.-abs(n.y))*.5)*mix(1.,smoothstep(-.1,.9,az),(1.-abs(n.z))*.5);
    vec3 lampC=lamp[int(vFlat+.5)];vec3 lightR=lampC*(nl*nl)*(1.7/(1.+dl*dl*.42))*ao+lampC*.075*ao;
    lightR+=mix(vec3(.016,.026,.022),hor*1.3+vec3(.28),day)*ao*(.35+.65*smoothstep(-4.6,0.,vW.z))*(.6+.4*max(n.z,0.));
    vec2 wp=vW.xy-vW.z*ray.xy-vLamp.xy;vec2 ax2=abs(vec2(wp.x,wp.y+.33));float pane=smoothstep(1.8,1.74,ax2.x)*smoothstep(.78,.73,ax2.y)*smoothstep(.04,.08,abs(ax2.x-.62))*smoothstep(.02,.05,abs(wp.y-.07));lightR+=sun*ray.z*pane*max(dot(n,normalize(vec3(ray.xy,1.))),0.)*1.5;
    vec2 td=vW.xy-torch.xy;lightR+=vec3(1.,.95,.84)*beam*exp(-dot(td,td)*torch.z)*(.35+.65*max(n.z,0.));`;
  const roomVert = `attribute float aFlat,aGlow;attribute vec3 aLamp;varying vec3 vW,vN,vC,vLamp;varying float vFlat,vGlow;void main(){vC=color;vFlat=aFlat;vGlow=aGlow;vLamp=aLamp;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
  const roomMat = new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ray: U.ray, sun: U.sun, torch: U.torch, beam: U.beam, lamp: U.lamp, hor: U.hor, day: U.day }, vertexShader: roomVert,
    fragmentShader: `varying vec3 vW,vN,vC,vLamp;varying float vFlat,vGlow;uniform vec3 lamp[${FLATS}],hor,torch,ray,sun;uniform float beam,day;${NOISE}
      void main(){${ROOM_LIGHT} vec3 a=vC*(.93+.14*noise(vW.xy*9.+vW.zz*7.));vec3 c=a*lightR;float on=clamp(length(lampC)*.3,0.06,1.);c+=vC*vGlow*1.5*on;gl_FragColor=vec4(c,1.);}`,
  });
  const roomMesh = new THREE.Mesh(rooms.geo(), roomMat);
  scene.add(roomMesh);

  // Mould: spreads from the top corner of the back wall and along the ceiling line.
  for (const i of DAMP) {
    const { x, y } = at(i), g = new THREE.PlaneGeometry(W * 2, H, 1, 1), N = g.attributes.position.count;
    g.setAttribute("aFlat", new THREE.Float32BufferAttribute(Array(N).fill(i), 1)); g.setAttribute("aGlow", new THREE.Float32BufferAttribute(Array(N).fill(0), 1)); g.setAttribute("color", new THREE.Float32BufferAttribute(Array(N * 3).fill(1), 3));
    g.setAttribute("aLamp", new THREE.Float32BufferAttribute(Array(N).fill([x, y + 2.05, -2.1]).flat(), 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { ray: U.ray, sun: U.sun, torch: U.torch, beam: U.beam, lamp: U.lamp, hor: U.hor, day: U.day, mould: U.mould }, vertexShader: roomVert,
      fragmentShader: `varying vec3 vW,vN,vC,vLamp;varying float vFlat,vGlow;uniform vec3 lamp[${FLATS}],hor,torch,ray,sun;uniform float beam,day,mould;${NOISE}
        void main(){${ROOM_LIGHT} vec2 p=vec2(vW.x-vLamp.x,vW.y-vLamp.y);
        float corner=length((p-vec2(-2.05,.5))*vec2(.62,.9));float edge=fbm(p*2.2+vFlat)*.9;float reach=.35+mould*1.75;
        float stain=smoothstep(reach+.25,reach-.55,corner+edge*.55);float ring=smoothstep(.22,0.,abs(corner+edge*.55-reach+.12))*.7;
        float big=smoothstep(.5,.66,fbm(p*6.5+3.));float spots=0.;
        for(int k=0;k<3;k++){float s=9.+float(k)*9.;vec2 q=p*s+float(k)*7.+vFlat,id=floor(q),f=fract(q)-.5;float r=hash(id);vec2 o=vec2(hash(id+3.),hash(id+9.))-.5;spots=max(spots,smoothstep(.34*r,.1*r,length(f-o*.55))*step(.42,r));}
        float m=stain*(.22+big*.45+spots*.75);vec3 col=mix(vec3(.16,.115,.06),vec3(.018,.026,.021),clamp(big*.6+spots,0.,1.));
        float al=clamp(m+ring*.3*mould,0.,.93)*smoothstep(0.,.12,mould);gl_FragColor=vec4(col*(lightR*.55+.004),al);}`,
    }));
    m.position.set(x, y + H / 2, -DEEP + 0.012); scene.add(m);
  }

  // --- The block -----------------------------------------------------------
  const CONCRETE = 0x8e9490, DARK = 0x59615e, RENDER = BRICK;
  const shell = new Pile(), B = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, round = 0, ry = 0) => shell.box(x, y, z, w, h, d, { color, glow: color === BRICK ? 1 : 0 }, round, ry);
  const left = -3 * BAY, top = BASE + 4 * STOREY;
  B(0, BASE / 2, -4.2, 6 * BAY + 0.6, BASE, 9, DARK); B(0, top / 2 + BASE / 2, -7.4, 6 * BAY, top - BASE, 5.2, RENDER); B(0, top + 0.2, -4.2, 6 * BAY + 1.1, 0.45, 10.4, CONCRETE); B(0, top + 0.65, 0.6, 6 * BAY + 1.1, 0.45, 0.14, CONCRETE);
  for (let f = 0; f <= 4; f++) B(0, BASE + f * STOREY - 0.17, 0.12, 6 * BAY + 0.6, 0.34, 1.35, CONCRETE, 0.03);
  for (let k = 0; k <= 6; k++) B(left + k * BAY, BASE / 2 + top / 2, 0.05, 0.32, top - BASE, 1.15, RENDER, 0.04);
  for (const s of [-1, 1]) B(s * (3 * BAY + 0.1), (top + BASE) / 2, -5, 0.4, top - BASE, 10, BRICK);
  for (let i = 0; i < FLATS; i++) {
    const { x, y } = at(i);
    for (const s of [-1, 1]) B(x + s * 1.92, y + 1.65, -0.02, 0.22, 1.85, 0.2, RENDER); // reveals
    B(x, y + 0.86, 0.06, 4.1, 0.1, 0.34, 0xd5d7d0, 0.02); // sill
    const white = 0xe6e7e1; B(x, y + 2.5, 0.0, 3.8, 0.08, 0.1, white); B(x, y + 0.95, 0.0, 3.8, 0.08, 0.1, white); for (const dx of [-1.8, -0.62, 0.62, 1.8]) B(x + dx, y + 1.72, 0, 0.07, 1.55, 0.1, white); B(x, y + 2.12, 0, 3.6, 0.05, 0.08, white);
    const col = i % 6;
    if (col === 1 || col === 4) { // balconies
      B(x, y - 0.1, 1.2, 4.0, 0.16, 1.5, CONCRETE, 0.03); B(x, y + 1.02, 1.9, 4.0, 0.07, 0.07, 0x2c3a36); for (let k = 0; k <= 22; k++) shell.rod(x - 1.96 + k * 0.178, y + 0.5, 1.9, 0.016, 0.016, 1.04, { color: 0x2c3a36 }, 0, 0, 6);
      for (const s of [-1, 1]) B(x + s * 1.97, y + 1.02, 1.4, 0.06, 0.06, 1.05, 0x2c3a36);
      if (i % 4 === 0) { shell.rod(x - 1.5, y + 0.2, 1.55, 0.17, 0.12, 0.34, { color: 0xa85a3a }); for (let k = 0; k < 8; k++) shell.box(x - 1.5 + Math.cos(k) * 0.12, y + 0.55, 1.55 + Math.sin(k) * 0.12, 0.05, 0.5, 0.05, { color: 0x3c6a4a }, 0, k, 0.3); }
      if (i % 5 === 1) for (let k = 0; k < 4; k++) B(x + 0.2 + k * 0.42, y + 0.72, 1.75, 0.34, 0.5 + (k % 2) * 0.16, 0.02, [0xc9d2d8, 0x9c5f52, 0x5d7b8c, 0xe2dccb][k]);
    }
    if (i % 7 === 3) { shell.rod(x + 1.95, y + 2.2, 0.75, 0.3, 0.3, 0.04, { color: 0xc9cbc6 }, 1.2); }
  }
  // Stair tower
  const tx = 3 * BAY + 2.4, th = top + 2.6;
  for (const s of [-1, 1]) B(tx + s * 2.0, th / 2, -2.2, 0.5, th, 5.4, BRICK); B(tx, th / 2, -4.8, 4, th, 0.4, BRICK); B(tx, th, -2.2, 4.8, 0.4, 5.8, CONCRETE);
  for (let k = 1; k < 12; k++) B(tx, (k * th) / 12, 0.3, 3.6, 0.07, 0.07, 0x2f3d39); for (const dx of [-0.9, 0.9]) B(tx + dx, th / 2, 0.3, 0.07, th, 0.07, 0x2f3d39);
  B(tx, 2.95, 1.2, 4.2, 0.2, 2.4, CONCRETE, 0.03); B(tx, 1.15, 0.2, 2.2, 2.3, 0.08, 0x0d5a45); for (const s of [-1, 1]) shell.rod(tx + s * 1.8, 1.45, 2.2, 0.07, 0.07, 2.9, { color: 0x2f3d39 });
  // Roof: tank room, aerials, flues
  B(-5, top + 1.5, -5, 5, 2.2, 3.4, RENDER); B(4.5, top + 1.1, -4, 2.2, 1.4, 2.2, DARK); for (const [x, h] of [[-9, 2.6], [1, 3.2], [8.5, 2.2]]) { shell.rod(x, top + h / 2 + 0.4, -2, 0.035, 0.035, h, { color: 0x2b2f30 }, 0, 0, 6); for (let k = 0; k < 4; k++) B(x, top + h - k * 0.22 + 0.2, -2, 0.9 - k * 0.14, 0.03, 0.03, 0x2b2f30); }
  // Low wall, railings, path, bins, bench
  for (let k = 0; k < 44; k++) { const x = -27 + k * 0.5; if (Math.abs(x + 8.5) > 1.1) shell.rod(x, 0.75, 9.4, 0.02, 0.02, 1.1, { color: 0x22302c }, 0, 0, 6); }
  B(-21, 0.2, 9.4, 12, 0.4, 0.3, 0x7d5f50); B(-6.3, 0.2, 9.4, 2.2, 0.4, 0.3, 0x7d5f50); B(-21, 1.28, 9.4, 12, 0.05, 0.06, 0x22302c);
  for (let k = 0; k < 4; k++) B(tx + 4.2 + k * 1.1, 0.62, -0.5, 0.75, 1.2, 0.85, [0x2c4a3e, 0x34383a, 0x2c4a3e, 0x3d4f66][k], 0.06);
  B(-9.6, 0.46, 5.2, 2.2, 0.07, 0.5, 0x6b4c32); for (const s of [-1, 1]) B(-9.6 + s * 0.9, 0.22, 5.2, 0.1, 0.44, 0.45, 0x2b2f30); B(-9.6, 0.82, 4.98, 2.2, 0.3, 0.05, 0x6b4c32);
  const concreteMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  concreteMat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float aGlow;varying float vBrick;varying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBrick=aGlow;vWp=(modelMatrix*vec4(position,1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vBrick;varying vec3 vWp;${NOISE}`).replace("#include <color_fragment>", `#include <color_fragment>
      {vec2 q=vec2(vWp.x+vWp.z,vWp.y);float g=fbm(q*1.6)*.5+fbm(q*9.)*.28;float streak=fbm(vec2(q.x*5.,q.y*.35));if(vBrick>.5){vec2 b=q/vec2(.46,.15);b.x+=.5*mod(floor(b.y),2.);vec2 id=floor(b),bf=abs(fract(b)-.5);float far=smoothstep(34.,14.,length(vWp-cameraPosition));float mortar=max(smoothstep(.44,.48,bf.x),smoothstep(.36,.46,bf.y));diffuseColor.rgb*=mix(1.,.72+.56*hash(id),.35+.65*far);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.21,.18),mortar*.75*far);}diffuseColor.rgb*=.68+.5*g;diffuseColor.rgb*=1.-.36*smoothstep(.52,.85,streak);}`);
  };
  const block = new THREE.Mesh(shell.geo(), concreteMat); block.castShadow = block.receiveShadow = true; scene.add(block);

  // The panel under each window carries the home's status, as painted enamel lit from within.
  const panels = Array.from({ length: FLATS }, (_, i) => {
    const { x, y } = at(i), m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.86, 0.08), new THREE.MeshStandardMaterial({ color: 0x0f5844, roughness: 0.35, emissive: 0x000000 }));
    m.position.set(x, y + 0.42, 0.06); m.receiveShadow = true; scene.add(m); return m;
  });
  // Glass
  const glassMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: U.time, hor: U.hor, top: U.top, hover: U.hover, rain: U.rain, inside: U.inside, flat_: U.flat, day: U.day },
    vertexShader: `varying vec3 vW;varying vec2 vUv;attribute float aI;varying float vI;void main(){vUv=uv;vI=aI;vec4 w=instanceMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 vW;varying vec2 vUv;varying float vI;uniform float time,hover,rain,inside,flat_,day;uniform vec3 hor,top;${NOISE}
      void main(){vec3 v=normalize(cameraPosition-vW);float fr=pow(1.-max(v.z,0.),2.6);vec3 refl=mix(hor,top,clamp(.35+.5*vUv.y-v.y,0.,1.));float a=.07+fr*.5+day*.12;
      vec2 g=vUv*vec2(26.,11.);g.y+=time*.12*hash(vec2(floor(g.x),vI));float dr=smoothstep(.3,.05,length(fract(g)-.5))*step(.82,hash(floor(g)+vI))*rain;vec3 c=refl+dr*.25;a+=dr*.16;
      vec2 e=min(vUv,1.-vUv)*vec2(3.6,1.55);float rim=smoothstep(.09,0.,min(e.x,e.y));if(abs(vI-hover)<.5){c+=rim*2.2;a+=rim*.8+.03;}
      if(abs(vI-flat_)<.5)a*=1.-inside;gl_FragColor=vec4(c,a);}`,
  });
  const glassGeo = new THREE.PlaneGeometry(3.6, 1.55); glassGeo.setAttribute("aI", new THREE.InstancedBufferAttribute(new Float32Array(FLATS).map((_, i) => i), 1));
  const glass = new THREE.InstancedMesh(glassGeo, glassMat, FLATS);
  for (let i = 0; i < FLATS; i++) { const { x, y } = at(i); glass.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y + 1.72, 0.03)); }
  glass.computeBoundingSphere(); scene.add(glass);
  // A bigger invisible target than the glass alone, for fingers.
  const hit = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.2, 2.6), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }), FLATS);
  for (let i = 0; i < FLATS; i++) { const { x, y } = at(i); hit.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y + 1.3, 0.1)); }
  hit.computeBoundingSphere(); scene.add(hit);

  // Lit stairwell and sign
  const glowMat = (c: number, k: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: true });
  const stairs = new Pile(); for (let k = 0; k < 10; k++) stairs.box(tx, 0.9 + k * 1.35, -2.4 - (k % 2) * 1.2, 3.2, 0.16, 1.2, { color: 0x8a8478 }, 0, 0, 0, k % 2 ? 0.42 : -0.42);
  const stairMesh = new THREE.Mesh(stairs.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); scene.add(stairMesh);
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.14), glowMat(0xd8f2e4, 2.2)); l.position.set(tx, 2.4 + k * 2.75, -4.4); scene.add(l); }
  const stairLight = new THREE.PointLight(0xcfeee0, 60, 18, 1.8); stairLight.position.set(tx, 7, -2.2); scene.add(stairLight);
  const sign = document.createElement("canvas"); sign.width = 512; sign.height = 96;
  const sg = sign.getContext("2d")!; sg.fillStyle = "#0b4636"; sg.fillRect(0, 0, 512, 96); sg.fillStyle = "#f4f1e6"; sg.font = "bold 56px 'Gill Sans', 'Atkinson Hyperlegible Next', sans-serif"; sg.textAlign = "center"; sg.textBaseline = "middle"; sg.fillText((opts.sign ?? "FERNLEY COURT"), 256, 50);
  const signTex = new THREE.CanvasTexture(sign); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.78, 0.1), new THREE.MeshStandardMaterial({ map: signTex, emissiveMap: signTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.4 })); signMesh.position.set(tx, 3.5, 2.36); scene.add(signMesh);

  // Street lamps
  const lampPile = new Pile(), lampAt: [number, number][] = [[-16.5, 6.6], [7.5, 8.2]];
  for (const [x, z] of lampAt) { lampPile.rod(x, 3, z, 0.06, 0.09, 6, { color: 0x25302d }); lampPile.box(x + 0.5, 6, z, 1.1, 0.08, 0.1, { color: 0x25302d }); }
  const trees = new Pile(); tree(trees, -21, 3.5, 13, 5); tree(trees, 21.5, 2, 12, 23); tree(trees, -26, -9, 15, 41); tree(trees, 25, -10, 15, 77); if (!small) tree(trees, -24, 11, 10, 99);
  const treeMesh = new THREE.Mesh(trees.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); treeMesh.castShadow = true; scene.add(treeMesh, new THREE.Mesh(lampPile.geo(), concreteMat));
  const bulbs: THREE.Mesh[] = [], bulbLights: THREE.PointLight[] = [];
  for (const [x, z] of lampAt) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.07, 0.2), glowMat(0xffb765, 9)); m.position.set(x + 0.85, 5.93, z); scene.add(m); bulbs.push(m);
    const l = new THREE.PointLight(0xffa958, 150, 22, 2); l.position.set(x + 0.85, 5.7, z); scene.add(l); bulbLights.push(l);
  }

  // Town beyond, fading into the weather
  const far = new Pile(), fr = rand(7), lightsFar: number[] = [];
  for (let k = 0; k < 46; k++) { const z = -32 - fr() * 75, x = (fr() - 0.5) * 190, h = 5 + fr() * (z < -60 ? 30 : 12), w = 7 + fr() * 12; far.box(x, h / 2, z, w, h, 8, { color: 0x33433b }); for (let j = 0; j < 9; j++) if (fr() > 0.35) lightsFar.push(x + (fr() - 0.5) * w * 0.86, 1.5 + fr() * (h - 2.5), z + 4.05); }
  scene.add(new THREE.Mesh(far.geo(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
  const farLights = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.46), glowMat(0xffc98a, 1.5), lightsFar.length / 3);
  for (let k = 0; k < lightsFar.length / 3; k++) farLights.setMatrixAt(k, new THREE.Matrix4().makeTranslation(lightsFar[k * 3], lightsFar[k * 3 + 1], lightsFar[k * 3 + 2])); scene.add(farLights);

  // The rest of the estate
  const kin = new Pile(), panes: THREE.Matrix4[] = [], kr = rand(19);
  for (const [bx, bz, ry, n, fl] of [[-36, -20, 0.5, 6, 5], [30, -30, -0.35, 7, 6], [-9, -46, 0, 8, 7], [-58, -44, 0.2, 5, 11], [52, -14, -0.9, 5, 4]] as const) {
    const m = new THREE.Matrix4().makeRotationY(ry).setPosition(bx, 0, bz), w = n * 3.8, hh = fl * 2.9 + 1;
    const part = (x: number, y: number, z: number, ww: number, h2: number, d: number, color: number) => kin.add(new THREE.BoxGeometry(ww, h2, d), m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z)), { color, glow: color === BRICK ? 1 : 0 });
    part(0, hh / 2, -4, w, hh, 8, BRICK); part(0, hh + 0.2, -4, w + 0.8, 0.5, 8.8, CONCRETE);
    for (let f = 0; f < fl; f++) { part(0, 1 + f * 2.9, 0.1, w + 0.2, 0.3, 0.5, CONCRETE); for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * 3.8; part(x, 2.5 + f * 2.9, 0.02, 2.5, 1.5, 0.06, 0x1a211d); if (kr() > 0.45) for (const dx of [-0.6, 0.6]) if (kr() > 0.25) panes.push(m.clone().multiply(new THREE.Matrix4().makeTranslation(x + dx, 2.5 + f * 2.9, 0.08))); } }
  }
  scene.add(new THREE.Mesh(kin.geo(), concreteMat));
  const estateMat = new THREE.MeshBasicMaterial({ color: 0xffb27e }), estate = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.08, 1.36), estateMat, panes.length);
  panes.forEach((m, k) => { estate.setMatrixAt(k, m); estate.setColorAt(k, new THREE.Color().setHSL(0.07 + kr() * 0.03, 0.8, 0.25 + kr() * 0.35)); }); estate.computeBoundingSphere(); scene.add(estate);

  // --- Wet ground: a real mirror, broken up by tarmac ----------------------
  const mirror = new Reflector(new THREE.PlaneGeometry(260, 170), {
    textureWidth: small ? 512 : 1024, textureHeight: small ? 512 : 1024, clipBias: 0.002, multisample: 0,
    shader: {
      name: "wet", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 }, day: { value: 0 }, rain: { value: 1 }, fogD: { value: 0.0125 }, hor: { value: new THREE.Color() }, fogC: { value: new THREE.Color() } },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 vW;void main(){vUv=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float time,day,rain,fogD;uniform vec3 hor,fogC;varying vec4 vUv;varying vec3 vW;${NOISE}
        void main(){float dist=length(cameraPosition-vW);float grass=smoothstep(8.9,9.2,vW.z)*0.;float pud=smoothstep(.4,.66,fbm(vW.xz*.2+4.));float grain=noise(vW.xz*26.)*.5+noise(vW.xz*61.)*.5;
        vec2 rp=vW.xz*2.6;vec2 id=floor(rp),f=fract(rp)-.5;float t=fract(time*.9+hash(id));float ring=sin((length(f)-t*.5)*42.)*smoothstep(.09,0.,abs(length(f)-t*.45))*(1.-t)*rain*pud*smoothstep(38.,10.,dist);
        vec2 j=(vec2(noise(vW.xz*3.1+time*.15),noise(vW.zx*3.1-time*.15))-.5)*mix(.085,.014,pud)+(grain-.5)*mix(.03,.003,pud)+ring*.012;
        vec2 uv=vUv.xy/vUv.w;vec3 r=vec3(0.);float ws=0.;for(int k=-3;k<=3;k++){float w=1.-abs(float(k))*.2;r+=texture2D(tDiffuse,uv+j+vec2(0.,float(k)*mix(.013,.0025,pud))).rgb*w;ws+=w;}r/=ws;
        vec3 tar=mix(vec3(.012,.015,.02),vec3(.105,.11,.112),day)*(.65+.7*grain);
        for(int i=0;i<2;i++){vec2 lp=i==0?vec2(-15.65,6.6):vec2(8.35,8.2);float d=length(vW.xz-lp);tar+=vec3(1.,.55,.22)*.22/(1.+d*d*.14)*(1.-day)*(.5+grain);}
        vec3 v=normalize(cameraPosition-vW);float fres=.12+.88*pow(1.-max(v.y,0.),4.);vec3 c=tar+r*fres*mix(.34,.95,pud)*mix(1.,.62,day);
        c=mix(c,fogC,1.-exp(-pow(dist*fogD,2.)));gl_FragColor=vec4(c,1.);}`,
    },
  });
  mirror.rotation.x = -Math.PI / 2; mirror.position.z = -20; scene.add(mirror);
  const wet = (mirror.material as THREE.ShaderMaterial).uniforms;

  // --- Rain ----------------------------------------------------------------
  const drops = small ? 900 : 2200, rp: number[] = [], rk: number[] = [], rr = rand(91);
  for (let k = 0; k < drops; k++) { const x = (rr() - 0.5) * 66, y = rr() * 24, z = -4 + rr() * 36, s = 0.7 + rr() * 0.6; rp.push(x, y, z, x, y, z); rk.push(0, s, 1, s); }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3)); rainGeo.setAttribute("k", new THREE.Float32BufferAttribute(rk, 2));
  const rain = new THREE.LineSegments(rainGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time, rain: U.rain, hor: U.hor, inside: U.inside },
    vertexShader: `attribute vec2 k;uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(p.y-time*11.*k.y,24.)+k.x*.62*k.y;p.x+=(24.-p.y)*.07;a=.35+.65*k.x;vec4 w=viewMatrix*vec4(p,1.);a*=smoothstep(60.,14.,-w.z)*smoothstep(.5,3.,-w.z)*step(0.6,p.z);gl_Position=projectionMatrix*w;}`,
    fragmentShader: `varying float a;uniform float rain,inside;uniform vec3 hor;void main(){gl_FragColor=vec4((hor*.5+.25)*a*.22*rain*(1.-inside),1.);}`,
  }));
  rain.frustumCulled = false; scene.add(rain);

  // --- Sun and sky light ---------------------------------------------------
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 24, bottom: -12, near: 1, far: 110 }); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2a2f2c, 1); scene.add(hemi);

  // --- Finish ----------------------------------------------------------------
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.7, 0.95); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  // A material, not a plain object: ShaderPass copies a plain object's uniforms, and they'd never change again.
  const grade = new ShaderPass(new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, time: U.time, grey: U.grey, pane: U.pane, aspect: U.aspect }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float time,grey,pane,aspect;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      // Drops: each cell holds one; big ones slide and leave a trail, and all of them bend what's behind.
      vec3 slide(vec2 u,float sz){u*=vec2(sz,sz*.36);float col=floor(u.x);u.y+=time*(.1+.16*h(vec2(col,3.)))+h(vec2(col,7.))*9.;vec2 id=floor(u);vec2 f=fract(u);float n=h(id);float x=.5+(n-.5)*.5+sin(u.y*7.+n*6.)*.04;vec2 d=(f-vec2(x,.35))*vec2(1.,2.8);float b=smoothstep(.2,.02,length(d))*step(.35,n);float tr=smoothstep(.07,0.,abs(f.x-x))*smoothstep(.35,.45,f.y)*smoothstep(1.,.5,f.y)*step(.35,n);return vec3(d*b,b+tr*.55);}
      vec3 bead(vec2 u,float sz){u*=sz;vec2 id=floor(u),f=fract(u)-.5;float n=h(id);vec2 d=f-(vec2(h(id+4.),h(id+8.))-.5)*.5;float rr=.08+.2*n;float b=smoothstep(rr,rr*.2,length(d))*step(.45,h(id+2.));return vec3(d*b,b);}
      void main(){vec3 c;if(pane>.01){vec2 u=vec2(v.x*aspect,v.y);vec3 w=slide(u,9.)+slide(u+3.7,15.)*.8;vec3 e=bead(u,34.)+bead(u+9.,60.)*.6;vec2 off=-(w.xy*.16+e.xy*.07)*pane;float clear=clamp(w.z+e.z,0.,1.);vec2 q=v+off;c=vec3(0.);float k=.0085*pane*(1.-clear);for(int i=0;i<12;i++){float a=float(i)*2.4,rd=sqrt(float(i)/12.)*k;c+=texture2D(tDiffuse,q+vec2(cos(a)/aspect,sin(a))*rd).rgb;}c/=12.;c+=w.z*.035*pane;}else c=texture2D(tDiffuse,v).rgb;float l=dot(c,vec3(.3,.59,.11));float sat=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));c=mix(c,vec3(l)*vec3(.93,.98,1.04),grey*(1.-smoothstep(.3,.6,sat)));c*=1.-.3*pow(length((v-.5)*vec2(1.05,1.)),2.6);c+=(h(v*1000.+fract(time))-.5)*.016;gl_FragColor=vec4(c,1.);}` }));
  composer.addPass(grade);

  // --- Camera ----------------------------------------------------------------
  let w = 1, h = 1, port = false;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const wide = (): Pose => opts.app ? { p: V(9, 5, 17.5 / (0.335 * camera.aspect)), l: V(1.9, 6.6, -2), fov: 37, sx: 0, sy: camera.aspect > 1.2 ? 0 : -0.03 } : port ? { p: V(-11, 3.4, 37), l: V(0.6, 6.4, -2), fov: 50, sx: 0, sy: -0.05 } : { p: V(16, 2.5, 31), l: V(-0.6, 6.4, -3), fov: 40, sx: -0.03, sy: -0.11 };
  const close = (i: number): Pose => { const { x, y } = at(i); return { p: V(x - 2.2, y + 1.4, port ? 8.5 : 8), l: V(x, y + 1.35, -1.5), fov: 42, sx: port || opts.app ? 0 : 0.17, sy: port && !opts.app ? 0.18 : 0 }; };
  const inside = (i: number): Pose => { const { x, y } = at(i); return { p: V(x + 0.12, y + 1.5, port ? 0.5 : 0.05), l: V(x - 0.05, y + 1.22, -4.6), fov: port ? 74 : 56, sx: port || opts.app ? 0 : 0.17, sy: port && !opts.app ? 0.2 : 0 }; };
  /** 0 outside, 1 in the room, curving in through the window. */
  const visit = (i: number, t: number): Pose => { const a = wide(), b = close(i), c = inside(i); const u = t * 2; if (u < 1) return mixPose(a, b, smooth(u)); return mixPose(b, c, smooth(u - 1)); };
  const STORY = 14;
  const whole = (): Pose => port ? { p: V(14, 17, 60), l: V(0, 5, -6), fov: 52, sx: 0, sy: 0.16 } : { p: V(22, 15, 50), l: V(-3, 4.6, -8), fov: 40, sx: 0.17, sy: 0 };
  /** One move: in through the rain and the glass, then back out to the whole estate. */
  const storyPose = (s: number): Pose => {
    if (s < 0.82) return visit(STORY, smooth(s, 0.15, 0.24) * 0.5 + smooth(s, 0.27, 0.34) * 0.5);
    const u = (s - 0.82) / 0.12; return u < 0.35 ? mixPose(inside(STORY), close(STORY), smooth(u / 0.35)) : mixPose(close(STORY), whole(), smooth((u - 0.35) / 0.65));
  };
  const cur: Pose = wide(); const look = cur.l.clone(); let flight = 0, flightFlat = 14, hourNow = state.hour, shadowHour = -99, par = { x: 0, y: 0 };
  const point = { x: 0, y: 0 }, spot = V(0, 0, 0); let pan = 0, panNow = 0, held = false; // held: a mouse is here, so there's a torch to point
  const torch = new THREE.PointLight(0xfff0d8, 0, 9, 1.6); scene.add(torch);

  function resize() {
    const r = canvas.getBoundingClientRect(); w = Math.max(1, r.width); h = Math.max(1, r.height); port = w / h < 0.85;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); composer.setPixelRatio(ratio); composer.setSize(w, h); camera.aspect = w / h;
  }
  let warmNow = 0; const FROM = at(14), TURN = Array.from({ length: FLATS }, (_, i) => Math.hypot(at(i).x - FROM.x, (at(i).y - FROM.y) * 1.4) / 4.4); // outward from Flat 15
  const tmp = V(0, 0, 0), ca = new THREE.Color(), cb = new THREE.Color(), WARM = new THREE.Color(0xffb27e);
  const base = Array.from({ length: FLATS }, (_, i) => { const r = rand(i * 31 + 7)(); return i % 5 === 0 && !KIND[i] ? 0.03 : 0.5 + r * 0.8; });

  function light(hr: number) {
    const x = ((hr % 24) + 24) % 24; let k = 0; while (k < SKY.length - 2 && SKY[k + 1][0] <= x) k++;
    const a = SKY[k], b = SKY[k + 1], t = smooth(x, a[0], b[0]), mx = (j: number) => ca.setHex(a[j]).lerp(cb.setHex(b[j]), t);
    U.top.value.copy(mx(1)); U.hor.value.copy(mx(2)); U.sun.value.copy(mx(3)); const strength = a[4] + (b[4] - a[4]) * t;
    const amb = a[5] + (b[5] - a[5]) * t; U.day.value = smooth(amb, 0.5, 1.25); renderer.toneMappingExposure = a[6] + (b[6] - a[6]) * t;
    sun.color.copy(U.sun.value); sun.intensity = strength; hemi.intensity = amb * 1.25; hemi.color.copy(U.hor.value).lerp(U.top.value, 0.35 + 0.35 * (1 - U.day.value)).lerp(cb.set(0xa8bfb0), 0.35);
    U.fog.value.copy(U.hor.value).lerp(U.top.value, 0.45 + 0.3 * (1 - U.day.value)); (scene.fog as THREE.FogExp2).density = wet.fogD.value = 0.0045 + 0.005 * U.rain.value; (scene.fog as THREE.FogExp2).color.copy(U.fog.value); wet.fogC.value.copy(U.fog.value); wet.hor.value.copy(U.hor.value); wet.day.value = U.day.value;
    const ang = ((x - 12) / 4.4) * 1.25; sun.position.set(Math.sin(x > 6 && x < 17.5 ? ang : -0.6) * -34, 14 + Math.max(0, Math.cos(ang)) * 24, 34); sun.target.position.set(0, 4, 0);
    U.ray.value.set(Math.max(-0.14, Math.min(0.14, sun.position.x / 34)), Math.min(0.34, sun.position.y / 60), smooth(U.day.value, 0.1, 0.7) * (1 - 0.85 * U.rain.value));
    if (Math.abs(hr - shadowHour) > 0.12) { shadowHour = hr; renderer.shadowMap.needsUpdate = true; }
    const night = 1 - U.day.value; for (const l of bulbLights) l.intensity = 60 * night; for (const m of bulbs) (m.material as THREE.MeshBasicMaterial).color.set(0xffb765).multiplyScalar(0.6 + 8 * night); stairLight.intensity = 60 * night + 6; (farLights.material as THREE.MeshBasicMaterial).color.set(0xffc98a).multiplyScalar(0.25 + 1.25 * night);
  }

  let last = 0, raf = 0, again = 2, running = false, slow = 0, frames = 0;
  const pins: Pin[] = Array.from({ length: FLATS }, (_, flat) => ({ flat, x: 0, y: 0, show: 0 }));
  function frame(ms: number) {
    raf = 0;
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016), real = (ms - last) / 1000; last = ms;
    const snap = opts.still, ease = (k: number) => (snap ? 1 : 1 - Math.exp(-dt * k));
    if (!snap) { U.time.value += dt; wet.time.value = U.time.value; }
    if (!snap && ++frames > 12) { slow = real > 0.15 ? slow + 12 : real > 0.03 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45) { slow = 0; if (real > 0.15 && !bloom.enabled) { running = false; opts.onSlow(); return; } if (ratio > 1) { ratio = Math.max(1, ratio - 0.35); resize(); } else bloom.enabled = false; } }

    // Light follows the drag, but never faster than the eye finds comfortable: no flashing.
    const gap = state.hour - hourNow; hourNow += snap ? gap : Math.sign(gap) * Math.min(Math.abs(gap), Math.max(Math.abs(gap) * ease(3.2), dt * 1.5), dt * 22);
    while (Math.abs(state.hour - hourNow) > 30) hourNow += 24 * Math.sign(state.hour - hourNow); // the same light, a day nearer
    light(hourNow); warmNow += (state.warm - warmNow) * ease(4); const ember = (1 - 0.93 * state.dim) * (1 - warmNow) * (1 - 0.6 * U.day.value) + warmNow * 1.5; estateMat.color.setHex(0xffb27e).multiplyScalar(0.75 * ember);
    U.mould.value += (state.mould - U.mould.value) * ease(2.5); U.rain.value += (state.rain - U.rain.value) * ease(1.2); wet.rain.value = U.rain.value; U.grey.value += ((state.held ? 0.72 : 0) - U.grey.value) * ease(4); U.hover.value = state.hover ?? -1;
    for (let i = 0; i < FLATS; i++) {
      const s = state.status[i], lit = s ? LIGHT[s] : undefined, c = U.lamp.value[i], nightK = 0.55 + 0.45 * (1 - U.day.value), hov = state.hover === i ? 1.35 : 1;
      const lit01 = smooth(warmNow * 1.35 - TURN[i] * 0.3, 0, 0.12);
      let power = (lit ? lit[1] : (s === undefined ? 0.03 : base[i]) * 2.1 * (1 - 0.95 * state.dim * (1 - lit01)) + 1.6 * lit01) * nightK * hov; if (s === "decide" && !snap) power *= 0.8 + 0.2 * Math.sin(U.time.value * 2.2 + i); if (!lit && (i === 10 || i === 20) && !snap) power *= 0.85 + 0.15 * Math.sin(U.time.value * 7 + i) * Math.sin(U.time.value * 3.1);
      ca.copy(WARM); if (lit) { ca.setHex(lit[0]); const here = U.flat.value === i ? 0.82 : 0.1; ca.lerp(cb.setHex(0xffd9ad), here * smooth(U.inside.value) + 0.06); if (U.flat.value === i) power += (Math.min(power, 1.5) - power) * U.inside.value; }
      if (i === STORY && s) power *= 1 + 1.6 * state.dim * (1 - U.pane.value) * (1 - U.inside.value); // the one light left on
      if (U.flat.value === i) power *= 1 - 0.985 * state.dark * U.inside.value;
      c.lerp(ca.multiplyScalar(power), ease(5));
      const m = panels[i].material as THREE.MeshStandardMaterial; ca.setHex(s === "decide" ? 0x7f948e : lit ? lit[0] : 0x0f5844); m.color.lerp(ca, ease(5)); cb.setHex(lit && s !== "decide" ? lit[0] : 0x000000).multiplyScalar(lit ? 0.14 + 0.2 * (1 - U.day.value) : 0); m.emissive.lerp(cb, ease(5));
    }

    if (state.flat !== null && state.flat !== flightFlat && flight < 0.02) flightFlat = state.flat;
    const goal = state.flat !== null && state.flat === flightFlat ? 1 : 0; flight = snap ? goal : flight + Math.sign(goal - flight) * Math.min(Math.abs(goal - flight), dt / 2.3);
    if (snap && state.flat !== null) { flightFlat = state.flat; flight = 1; }
    const aim = state.story > 0 && flight < 0.01 ? storyPose(state.story) : visit(flightFlat, (smooth(flight) * 0.35 + flight * 0.65) * (state.peek ? 0.5 : 1));
    const k = ease(state.story > 0 ? 5 : flight > 0 ? 14 : 4); cur.p.lerp(aim.p, k); cur.l.lerp(aim.l, k); cur.fov += (aim.fov - cur.fov) * k; cur.sx += (aim.sx - cur.sx) * k; cur.sy += (aim.sy - cur.sy) * k;
    par = { x: par.x + (point.x - par.x) * ease(2.2), y: par.y + (point.y - par.y) * ease(2.2) };
    panNow += (pan * (state.story > 0.02 ? 0 : 1 - smooth(flight, 0, 0.3)) - panNow) * ease(9);
    const z = cur.p.z, sway = Math.min(1, Math.max(0.07, z / 24)), t = U.time.value; camera.position.copy(cur.p).add(tmp.set(panNow + par.x * 2.2 * sway + Math.sin(t * 0.21) * 0.18 * sway, par.y * 0.9 * sway + Math.sin(t * 0.27) * 0.08 * sway, 0));
    look.copy(cur.l); look.x += panNow; camera.lookAt(look); camera.fov = cur.fov; camera.setViewOffset(w, h, cur.sx * w, cur.sy * h, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    U.inside.value = smooth(camera.position.z, 4, 0.8); U.flat.value = state.story > 0 && flight < 0.01 ? STORY : flightFlat; glass.visible = true; mirror.visible = camera.position.z > 1.2;
    const outside = 1 - smooth(flight, 0, 0.15); for (const p of pins) { const { x, y } = at(p.flat); tmp.set(x, y + 2.05, 0.4).project(camera); p.x = (tmp.x * 0.5 + 0.5) * w; p.y = (-tmp.y * 0.5 + 0.5) * h; p.show = outside * (state.story > 0.03 ? 0 : 1); }
    const searching = state.dark > 0.05 && U.inside.value > 0.5;
    if ((!snap && held) || searching) {
      if (held) tmp.set(point.x, point.y, 0.5); else tmp.set(-0.45 + Math.sin(t * 0.5) * 0.4, 0.35 + Math.sin(t * 0.37) * 0.28, 0.5);
      tmp.unproject(camera).sub(camera.position); const near = U.inside.value > 0.5, d = ((near ? -DEEP : 0) - camera.position.z) / tmp.z;
      spot.set(camera.position.x + tmp.x * d, camera.position.y + tmp.y * d, near ? 1.1 : 0.16); U.torch.value.lerp(spot, ease(9)); U.beam.value += ((near ? 0.5 + 0.9 * state.dark : 0.9) * (1 - 0.8 * U.day.value) - U.beam.value) * ease(3);
      torch.position.set(U.torch.value.x, U.torch.value.y + 0.6, 4.5); torch.intensity = near ? 0 : U.beam.value * 55;
    }
    U.pane.value = smooth(camera.position.z, 17, 7.5) * (1 - smooth(camera.position.z, 2.4, 1)) * U.rain.value; U.aspect.value = w / h;
    bloom.strength = 0.42 - 0.24 * U.inside.value;
    composer.render(dt); opts.onFrame(pins, flight);
    if (running && (!snap || again-- > 0)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { again = 2; // a still picture takes a couple of frames to settle
    if (!raf && running) raf = requestAnimationFrame(frame); };
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
  renderer.shadowMap.needsUpdate = true; resize();
  const ro = new ResizeObserver(() => { resize(); kick(); }); ro.observe(canvas);

  return {
    set(next: Partial<CourtState>) { Object.assign(state, next); if (opts.still) kick(); },
    pointer(x: number, y: number, mouse: boolean) { point.x = x; point.y = y; held = mouse; },
    /** A finger sliding the view along the block, by a share of the screen's width. */
    pan(dx: number) { pan = Math.max(-6, Math.min(6.5, pan - dx * 14)); if (opts.still) kick(); },
    pick(cx: number, cy: number): number | null {
      const r = canvas.getBoundingClientRect(); nd.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(nd, camera);
      return ray.intersectObject(hit)[0]?.instanceId ?? null;
    },
    run(on: boolean) { if (on === running) return; running = on; if (on) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (raf) { cancelAnimationFrame(raf); raf = 0; } },
      dispose() { running = false; cancelAnimationFrame(raf); ro.disconnect(); scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); for (const x of [m.material].flat()) x?.dispose(); }); mirror.dispose(); signTex.dispose(); sun.shadow.dispose(); for (const p of composer.passes) p.dispose(); composer.dispose(); renderer.dispose(); },
  };
}
export type Court = ReturnType<typeof createCourt>;
