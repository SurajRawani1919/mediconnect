import { CylinderGeometry, Group, MathUtils, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, Scene, TorusGeometry, type Object3D } from "three";
import { studio } from "./light";
import { capsule, free, serving, tabletShape, tint, type Pack } from "./models";

const TURN = Math.PI * 2;
interface Loose { o: Object3D; x: number; y: number; z: number; s: number; phase: number; push: number }

/** The hero: servings on an oval tray that turns, with loose doses drifting around it. */
export class Stage {
  private scene = new Scene(); private cam = new PerspectiveCamera(28, 1, 0.1, 60); private studio; private ring = new Group(); private items: Group[]; private loose: Loose[] = [];
  private shellA = new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8 }); private shellB = new MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.8 });
  private pos = 0; private vel = 0; private target = 0; private base = 0; private spin = 0; private px = 0; private py = 0; private frame = 0; private last = 0; private time = 0; private seen = true;
  private watch: IntersectionObserver; private size: ResizeObserver; private wide = true;
  still = false;

  constructor(private canvas: HTMLCanvasElement, private packs: Pack[], private reduced: boolean) {
    this.studio = studio(canvas, this.scene);
    const tray = new Mesh(new CylinderGeometry(1, 0.985, 0.12, 128), new MeshPhysicalMaterial({ color: "#0a0b0e", roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 }));
    tray.scale.set(4.75, 1, 2.75); tray.position.y = -0.08; tray.receiveShadow = true;
    const gold = new MeshStandardMaterial({ color: "#c79a4b", metalness: 1, roughness: 0.28 });
    const rim = (r: number, w: number) => { const m = new Mesh(new TorusGeometry(r, w, 10, 160), gold); m.rotation.x = Math.PI / 2; m.scale.set(4.75, 2.75, 1.6); m.position.y = -0.015; return m; };
    this.scene.add(tray, rim(0.995, 0.007), rim(0.72, 0.0022), this.ring);
    this.items = packs.map((p) => { const g = serving(p); this.ring.add(g); return g; });
    const disc = tabletShape(0.17, 0.09);
    for (let i = 0; i < 26; i++) {
      const o = i % 5 < 3 ? capsule(this.shellA, this.shellB, 0.1, 0.18) : new Mesh(disc, i % 2 ? this.shellA : this.shellB);
      const side = i % 2 ? 1 : -1, near = i % 6 === 0;
      this.scene.add(o); this.loose.push({ o, x: side * (near ? 4.2 + (i % 4) * 0.35 : 1.4 + ((i * 0.618) % 1) * 5.2), y: near ? 1.9 + ((i * 0.31) % 1) * 1.1 : 0.4 + ((i * 0.382) % 1) * 3.3, z: near ? 3.8 : -2.4 + ((i * 0.271) % 1) * 4.4, s: near ? 1.7 : 0.75 + ((i * 0.77) % 1) * 0.8, phase: i * 1.7, push: 0 });
    }
    this.shellA.color.copy(tint(packs[0]!.accent)); this.shellB.color.copy(tint(packs[0]!.color));
    this.watch = new IntersectionObserver(([e]) => { this.seen = !!e?.isIntersecting; this.wake(); }); this.watch.observe(canvas);
    this.size = new ResizeObserver(() => this.resize()); this.size.observe(canvas);
    document.addEventListener("visibilitychange", this.wake); this.resize();
  }

  /** Turn to a serving the short way round. */
  go(index: number) {
    const n = this.packs.length, at = Math.round(this.target), step = MathUtils.euclideanModulo(index - at + n / 2, n) - n / 2;
    if (!step && this.target === at) return;
    this.target = at + step; this.spin = this.reduced ? 0 : TURN * Math.sign(step || 1) * 0.5; this.loose.forEach((l) => { l.push = 1; });
    this.wake();
  }
  grab() { this.base = Math.round(this.target); }
  drag(steps: number) { this.pos = this.target = this.base + MathUtils.clamp(steps, -1, 1); this.wake(); }
  /** Let go: settle on the nearest serving and say which it is. */
  drop() { const n = this.packs.length; this.target = Math.round(this.target); this.wake(); return MathUtils.euclideanModulo(this.target, n); }
  look(x: number, y: number) { this.px = x; this.py = y; this.wake(); }
  wake = () => { if (!this.frame && this.seen && !document.hidden) { this.last = performance.now(); this.frame = requestAnimationFrame(this.tick); } };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas; if (!w || !h) return;
    this.studio.gl.setPixelRatio(Math.min(devicePixelRatio, 1.75)); this.studio.gl.setSize(w, h, false);
    const a = w / h, dist = 13.6; this.wide = a > 1.05; this.cam.aspect = a;
    const half = this.wide ? Math.max(7.3, 4.05 * a) : 2.75;
    this.cam.fov = MathUtils.radToDeg(2 * Math.atan(half / a / dist)); this.cam.updateProjectionMatrix(); this.wake();
  }

  private tick = (now: number) => {
    this.frame = 0; const dt = Math.min(0.04, (now - this.last) / 1000), n = this.packs.length; this.last = now;
    if (this.reduced) { this.pos = this.target; this.vel = 0; }
    else { this.vel += ((this.target - this.pos) * 34 - this.vel * 9.5) * dt; this.pos += this.vel * dt; this.spin *= Math.exp(-dt * 3.2); }
    const calm = this.still || this.reduced; if (!calm) this.time += dt;
    this.items.forEach((g, i) => {
      const t = ((i - this.pos) / n) * TURN, front = Math.pow((Math.cos(t) + 1) / 2, 2.6);
      g.position.set(Math.sin(t) * 3.35, 0.02 + front * 0.12, Math.cos(t) * 1.75 + front * 0.35);
      g.scale.setScalar(0.56 + front * 0.72);
      g.rotation.y = -t * 0.25 + (Math.sin(this.time * 0.7) * 0.2 + this.px * 0.25 - this.spin) * front;
    });
    const k = 1 - Math.exp(-dt * 4), p = this.packs[MathUtils.euclideanModulo(Math.round(this.pos), n)]!;
    this.shellA.color.lerp(tint(p.accent), this.reduced ? 1 : k); this.shellB.color.lerp(tint(p.color), this.reduced ? 1 : k);
    for (const l of this.loose) {
      l.push *= Math.exp(-dt * 1.8); const t = this.time * 0.55 + l.phase, out = 1 + l.push * 0.55, depth = 0.12 + (l.z + 3) * 0.05, w = this.wide ? 1 : 0.5;
      l.o.position.set((l.x * out + Math.sin(t) * 0.22) * w - this.px * depth, l.y + Math.cos(t * 0.8) * 0.28 + l.push * 0.8 + this.py * depth, l.z);
      l.o.rotation.set(t * 0.7 + l.push * 5, t * 0.45, l.phase + t * 0.3); l.o.scale.setScalar(l.s * (this.wide ? 1 : 0.62));
    }
    this.cam.position.set(this.px * 0.5, 5.1 + this.py * 0.25, 13); this.cam.lookAt(0, this.wide ? 0.25 : 1.05, 0);
    this.studio.gl.render(this.scene, this.cam);
    const settling = Math.abs(this.target - this.pos) > 0.001 || Math.abs(this.vel) > 0.001 || this.spin > 0.002 || this.loose[0]!.push > 0.004;
    if ((!calm || settling) && this.seen && !document.hidden) this.frame = requestAnimationFrame(this.tick);
  };

  dispose() { cancelAnimationFrame(this.frame); this.frame = -1; this.watch.disconnect(); this.size.disconnect(); document.removeEventListener("visibilitychange", this.wake); free(this.scene as unknown as Group); this.studio.dispose(); }
}
