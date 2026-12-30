/** The medicines as 3D objects, modelled here so no real company's packaging is shown. One unit is roughly 4 cm. */
import {
  CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, SRGBColorSpace, Vector2, Vector3, type BufferGeometry, type Material,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export interface Pack { name: string; generic: string; form: string; color: string; accent: string }

const WHITE = "#f6f7f5", INK = "#14203a";
const gloss = (color: string, extra = {}) => new MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, ...extra });
const foil = () => new MeshStandardMaterial({ color: "#aeb5be", metalness: 1, roughness: 0.3 });
const clear = (color = "#ffffff", opacity = 0.28) => new MeshPhysicalMaterial({ color, roughness: 0.05, clearcoat: 1, transparent: true, opacity, depthWrite: false });

function mesh(g: BufferGeometry, m: Material | Material[], x = 0, y = 0, z = 0) {
  const o = new Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
}

/** A printed face: name, generic name, a colour field and the word DEMO. */
function label(p: Pack, w: number, h: number, wrap = false) {
  const c = document.createElement("canvas"), k = 512 / Math.max(w, h); c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext("2d")!, W = c.width, H = c.height, tall = H > W;
  g.fillStyle = WHITE; g.fillRect(0, 0, W, H);
  g.fillStyle = p.color;
  if (tall) g.fillRect(0, H * 0.62, W, H * 0.38); else { g.beginPath(); g.moveTo(W * 0.66, 0); g.lineTo(W, 0); g.lineTo(W, H); g.lineTo(W * 0.5, H); g.fill(); }
  g.fillStyle = p.accent; g.beginPath(); g.arc(tall ? W * 0.5 : W * 0.83, tall ? H * 0.8 : H * 0.55, Math.min(W, H) * 0.17, 0, 7); g.fill();
  const x = tall && wrap ? W * 0.5 : W * 0.07, max = tall ? W * 0.84 : W * 0.55;
  g.textAlign = tall && wrap ? "center" : "left";
  const write = (text: string, size: number, y: number, weight: number, color: string) => {
    g.fillStyle = color; g.font = `${weight} ${size}px "Schibsted Grotesk Variable"`;
    const wide = g.measureText(text).width; if (wide > max) g.font = `${weight} ${size * max / wide}px "Schibsted Grotesk Variable"`;
    g.fillText(text, x, y);
  };
  const s = tall ? W * 0.2 : H * 0.23;
  write(p.name, s, tall ? H * 0.2 : H * 0.26, 800, INK);
  write(p.generic, s * 0.52, tall ? H * 0.2 + s * 0.85 : H * 0.26 + s * 0.8, 500, INK);
  write("DEMO", s * 0.5, tall ? H * 0.55 : H * 0.88, 700, p.color);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t;
}
const print = (p: Pack, w: number, h: number, wrap = false) => new MeshPhysicalMaterial({ map: label(p, w, h, wrap), roughness: 0.45, clearcoat: 0.35 });

function carton(p: Pack, w: number, h: number, d: number) {
  const g = new Group();
  g.add(mesh(new RoundedBoxGeometry(w, h, d, 3, 0.03), gloss(p.color, { clearcoat: 0.3, roughness: 0.5 })));
  for (const side of [1, -1]) { const f = mesh(new PlaneGeometry(w - 0.05, h - 0.05), print(p, w, h), 0, 0, side * (d / 2 + 0.002)); if (side < 0) f.rotation.y = Math.PI; f.castShadow = false; g.add(f); }
  return g;
}

/** Half a capsule shell; two of them, one a hair wider, make the two-tone capsule. */
export function capsule(a: Material, b: Material, r = 0.11, len = 0.2) {
  const half = (rad: number, l: number) => { const pts = [new Vector2(rad, 0)]; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI / 2; pts.push(new Vector2(Math.cos(t) * rad, l + Math.sin(t) * rad)); } return new LatheGeometry(pts, 24); };
  const g = new Group(), low = mesh(half(r * 0.96, len * 0.8), b); low.rotation.x = Math.PI;
  g.add(mesh(half(r, len * 0.7), a), low); return g;
}
export function tabletShape(r = 0.15, h = 0.075) {
  const pts = [new Vector2(0, -h * 0.72), new Vector2(r * 0.7, -h * 0.6), new Vector2(r * 0.96, -h * 0.3), new Vector2(r, 0), new Vector2(r * 0.96, h * 0.3), new Vector2(r * 0.7, h * 0.6), new Vector2(0, h * 0.72)];
  return new LatheGeometry(pts, 32);
}

function instanced(g: BufferGeometry, m: Material, at: Matrix4[], shadow = true) {
  const o = new InstancedMesh(g, m, at.length); at.forEach((x, i) => o.setMatrixAt(i, x)); o.castShadow = shadow; o.receiveShadow = shadow; return o;
}

function strip(p: Pack, caps: boolean) {
  const g = new Group(), cols = 5, rows = 2, w = 1.62, h = 0.92, at: Matrix4[] = [];
  g.add(mesh(new RoundedBoxGeometry(w, h, 0.03, 2, 0.014), foil()));
  const q = new Quaternion(), one = new Vector3(1, 1, 1);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at.push(new Matrix4().compose(new Vector3((c - 2) * 0.3, (r - 0.5) * 0.42, 0.045), q, one));
  if (caps) {
    const top = new CapsuleGeometry(0.075, 0.1, 6, 16).translate(0, 0.06, 0.02), low = new CapsuleGeometry(0.072, 0.1, 6, 16).translate(0, -0.06, 0.02);
    g.add(instanced(top, gloss(p.color), at), instanced(low, gloss(p.accent), at), instanced(new CapsuleGeometry(0.105, 0.2, 8, 20), clear(), at, false));
  } else {
    g.add(instanced(tabletShape(0.1, 0.09).rotateX(Math.PI / 2), gloss(p.accent), at), instanced(new SphereGeometry(0.128, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0, -0.03), clear(), at, false));
  }
  return g;
}

function tube(p: Pack) {
  const g = new Group(), h = 1.55, r = 0.3, geo = new CylinderGeometry(r, r, h, 48, 24, true), pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) + h / 2) / h, k = Math.pow(t, 1.6); pos.setZ(i, pos.getZ(i) * (1 - k * 0.97)); pos.setX(i, pos.getX(i) * (1 + k * 0.42)); }
  geo.computeVertexNormals();
  const m = print(p, Math.PI * r * 1.0, h, true); m.side = DoubleSide; m.map!.repeat.set(2, 1); m.map!.wrapS = 1000; m.map!.offset.x = 0.5;
  g.add(mesh(geo, m, 0, 0.18), mesh(new RoundedBoxGeometry(r * 2.86, 0.13, 0.035, 2, 0.012), gloss(p.color), 0, h / 2 + 0.18), mesh(new CylinderGeometry(r * 0.8, r * 0.72, 0.3, 40), gloss(p.color), 0, -h / 2 + 0.02));
  return g;
}

function inhaler(p: Pack) {
  const g = new Group(), body = gloss(p.color), pale = gloss(p.accent);
  g.add(mesh(new RoundedBoxGeometry(0.56, 1.2, 0.5, 6, 0.2), body, 0, 0.1), mesh(new CylinderGeometry(0.2, 0.2, 0.7, 36), new MeshStandardMaterial({ color: "#d9dde2", metalness: 0.9, roughness: 0.28 }), 0, 0.75), mesh(new CylinderGeometry(0.205, 0.205, 0.05, 36), pale, 0, 1.1));
  const mouth = new Group(); mouth.position.set(0, -0.4, 0.3); mouth.rotation.x = 0.28;
  mouth.add(mesh(new RoundedBoxGeometry(0.54, 0.42, 0.62, 6, 0.16), body), mesh(new RoundedBoxGeometry(0.6, 0.47, 0.34, 6, 0.15), pale, 0, 0, 0.3)); g.add(mouth);
  const face = mesh(new PlaneGeometry(0.4, 0.62), print(p, 0.4, 0.62, true), 0, 0.26, 0.254); face.castShadow = false; g.add(face);
  return g;
}

function pen(p: Pack) {
  const g = new Group(), body = gloss(WHITE), hue = gloss(p.color);
  g.add(mesh(new CylinderGeometry(0.13, 0.13, 1.1, 36), body, 0, -0.35), mesh(new CylinderGeometry(0.145, 0.135, 0.85, 36), hue, 0, 0.6), mesh(new CylinderGeometry(0.1, 0.12, 0.2, 36), gloss(p.accent), 0, -0.98));
  const l = print(p, 0.42, 0.7, true); l.map!.repeat.set(2, 1); l.map!.wrapS = 1000; l.map!.offset.x = 0.5;
  g.add(mesh(new CylinderGeometry(0.133, 0.133, 0.7, 36, 1, true), l, 0, -0.3)); return g;
}
function cartridge(p: Pack) {
  const g = new Group();
  g.add(mesh(new CylinderGeometry(0.135, 0.135, 0.62, 32), new MeshPhysicalMaterial({ color: "#e9f3fb", roughness: 0.05, transparent: true, opacity: 0.6 }), 0, 0.02), mesh(new CylinderGeometry(0.16, 0.16, 0.95, 32), clear("#ffffff", 0.32), 0, 0.1),
    mesh(new CylinderGeometry(0.14, 0.14, 0.13, 32), gloss(p.color), 0, -0.34), mesh(new CylinderGeometry(0.11, 0.15, 0.1, 32), clear("#ffffff", 0.5), 0, 0.62), mesh(new CylinderGeometry(0.12, 0.12, 0.14, 32), foil(), 0, 0.73), mesh(new CylinderGeometry(0.162, 0.162, 0.22, 32, 1, true), gloss(p.accent), 0, 0.02));
  return g;
}

function drops(p: Pack) {
  const g = new Group(), pts = [[0, -0.55], [0.36, -0.55], [0.4, -0.5], [0.4, 0.2], [0.36, 0.33], [0.2, 0.42], [0.18, 0.5]].map(([x, y]) => new Vector2(x!, y!));
  g.add(mesh(new LatheGeometry(pts, 48), gloss(WHITE)), mesh(new CylinderGeometry(0.13, 0.24, 0.5, 40), gloss(p.color), 0, 0.72), mesh(new CylinderGeometry(0.25, 0.25, 0.06, 40), gloss(p.color), 0, 0.48));
  const l = print(p, 0.58, 0.6, true); l.map!.repeat.set(4, 1); l.map!.wrapS = 1000; l.map!.offset.x = 0.5;
  g.add(mesh(new CylinderGeometry(0.405, 0.405, 0.6, 48, 1, true), l, 0, -0.16)); return g;
}

function sachet(p: Pack) {
  const w = 1.05, h = 1.4, g = new Group(), geo = (s: number) => {
    const o = new PlaneGeometry(w, h, 28, 36), a = o.attributes.position!;
    for (let i = 0; i < a.count; i++) { const u = a.getX(i) / (w / 2), v = a.getY(i) / (h / 2), e = Math.max(0, 1 - Math.pow(Math.abs(u) / 0.94, 4)) * Math.max(0, 1 - Math.pow(Math.abs(v) / 0.88, 4)); a.setZ(i, 0.005 + 0.15 * Math.sqrt(e) + 0.008 * Math.sin(u * 9 + v * 5) * e); }
    o.computeVertexNormals(); if (s < 0) o.rotateY(Math.PI); return o;
  };
  g.add(mesh(geo(1), print(p, w, h)), mesh(geo(-1), foil())); return g;
}

function respules(p: Pack) {
  const g = new Group(), shell = clear("#ffffff", 0.45), fluid = gloss(p.accent, { transparent: true, opacity: 0.75 }), tab = gloss(p.color);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.27; g.add(mesh(new CapsuleGeometry(0.12, 0.5, 8, 24), shell, x), mesh(new CapsuleGeometry(0.1, 0.25, 8, 24), fluid, x, -0.12), mesh(new RoundedBoxGeometry(0.2, 0.34, 0.05, 3, 0.02), tab, x, 0.55)); }
  g.add(mesh(new RoundedBoxGeometry(1.34, 0.16, 0.04, 2, 0.015), tab, 0, 0.66)); return g;
}

const DISH = [[0, 0], [1.12, 0], [1.3, 0.05], [1.46, 0.17], [1.5, 0.2], [1.47, 0.22], [1.4, 0.2], [1.24, 0.09], [1.08, 0.06], [0, 0.06]].map(([x, y]) => new Vector2(x!, y!));
const put = (o: Group, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; };

/** One medicine arranged on a dark dish: the pack, what is in it, and two or three loose doses. */
export function serving(p: Pack, dish = true) {
  const g = new Group(), f = p.form.toLowerCase(), y = 0.06;
  if (dish) g.add(mesh(new LatheGeometry(DISH, 72), new MeshPhysicalMaterial({ color: "#07080a", roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.3, side: DoubleSide })));
  const box = (w: number, h: number, x: number, z: number, ry: number) => g.add(put(carton(p, w, h, 0.36), x, y + h / 2, z, 0, ry));
  const a = gloss(p.color), b = gloss(p.accent);
  if (f.startsWith("tablet") || f.startsWith("capsule")) {
    const caps = f.startsWith("capsule");
    box(1.8, 1.42, -0.05, -0.42, 0.14);
    g.add(put(strip(p, caps), 0.2, y + 0.42, 0.18, -0.42, -0.14));
    [[-0.78, 0.52, 0.5], [-0.42, 0.82, 1.9], [0.05, 0.92, 0.9]].forEach(([x, z, r]) => {
      if (caps) g.add(put(capsule(a, b), x!, y + 0.11, z!, Math.PI / 2, 0, r!));
      else { const t = mesh(tabletShape(), b, x, y + 0.05, z); t.rotation.set(0.05, r!, 0.04); g.add(t); }
    });
  } else if (f.startsWith("gel") || f.startsWith("cream")) { box(1.95, 0.95, -0.1, -0.5, 0.12); g.add(put(tube(p), 0.12, y + 0.84, 0.18, -0.16, -0.1, -0.24)); }
  else if (f.startsWith("inhaler")) { box(0.85, 1.35, -0.62, -0.38, 0.3); g.add(put(inhaler(p), 0.34, y + 0.62, 0.12, 0, -0.42)); }
  else if (f.startsWith("cartridge")) { box(1.5, 1.2, -0.3, -0.5, 0.2); g.add(put(pen(p), 0.55, y + 0.98, -0.05, -0.12, 0, -0.32), put(cartridge(p), -0.45, y + 0.17, 0.55, Math.PI / 2, 0, 1.2), put(cartridge(p), 0.1, y + 0.17, 0.85, Math.PI / 2, 0, 1.45)); }
  else if (f.startsWith("sachet")) g.add(put(sachet(p), -0.42, y + 0.72, -0.22, -0.18, 0.3, 0.08), put(sachet(p), 0.36, y + 0.68, 0.18, -0.24, -0.18, -0.1));
  else if (f.startsWith("respule")) { box(1.5, 1.5, -0.1, -0.48, 0.18); g.add(put(respules(p), 0.1, y + 0.56, 0.3, -0.3, -0.12)); }
  else { box(0.8, 1.3, -0.55, -0.38, 0.32); g.add(put(drops(p), 0.38, y + 0.55, 0.18, 0, -0.3)); }
  return g;
}

export function free(root: Group) {
  root.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as MeshStandardMaterial[]) { m.map?.dispose(); m.dispose(); } } });
}
export const tint = (hex: string) => new Color(hex);
