/**
 * Shelf: a pharmacy shelf with seven cartons and one empty place. The carton
 * under the pointer slides forward to be read, and its neighbours follow a
 * little. At rest one carton already stands proud beside the gap.
 */
const {
  Cam, clamp, facing, fit, poly, prism, proj, rings, rrect, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, reflect, register, solid,
} = HL;

const PITCH = 14, W = 11.6, D = 30, GAP = 4, PULL = 19, REST = 8;
/** Slot, height: slot 4 is the empty place, sold out. */
const BOXES = [[0, 50], [1, 42], [2, 56], [3, 47], [5, 53], [6, 40], [7, 48]];
const RESTING = 3, X1 = 8 * PITCH, Y1 = D + 9;

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let follow = value, act = -1;
  const C = Cam(45, 0.5, 2.05);
  fit(C, [[-4, -7, 0], [X1 + 3, -7, 0], [X1 + 3, Y1 + PULL, 0], [-4, Y1 + PULL, 0], [-4, -7, 70], [X1 + 3, -7, 70]], 200, 162);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [base, baseIn] = rings(-4, -7, X1 + 3, Y1, 4, 1.6);
  reflect(svg, g, P, front, base, -5, 14);
  put(solid(g), prism(P, front, base, baseIn, -5, 0));
  const [wall, wallIn] = rings(-4, -7, X1 + 3, -3, 1.8, 0.8);
  put(solid(g), prism(P, front, wall, wallIn, 0, 66));
  // the price rail's inner edge, along the front of the board
  mk("path", { d: seg(P(0, Y1 - 3, 0), P(X1 - 1, Y1 - 3, 0)), class: "nf lo" }, g);

  const boxes = BOXES.map(([slot, h], i) => {
    const s = solid(g), x = slot * PITCH + 1;
    const flap = mk("path", { class: "nf lo" }, s.g), label = mk("path", { class: "nf lo" }, s.g), line = mk("path", { class: "nf lo" }, s.g);
    s.sil.classList.add("sil");
    return { ...s, slot, h, x, flap, label, line, y: tween(i === RESTING ? REST : 0), last: null };
  });

  function draw(b, y) {
    if (b.last === y) return;
    b.last = y;
    const [ring, inner] = rings(b.x, y, b.x + W, y + D, 1.4, 0.8), f = y + D;
    put(b, prism(P, front, ring, inner, 0, b.h));
    // the tuck flap across the lid, and the printed panel on the face
    b.flap.setAttribute("d", seg(P(b.x + 1.2, f - 6, b.h), P(b.x + W - 1.2, f - 6, b.h)));
    b.label.setAttribute("d", poly(rrect(b.x + 2.2, b.h * 0.34, b.x + W - 2.2, b.h * 0.8, 1.2, 4).map((q) => P(q.u, f, q.v))));
    b.line.setAttribute("d", seg(P(b.x + 2.2, f, b.h * 0.2), P(b.x + W - 2.2, f, b.h * 0.2)));
  }

  // the resting front faces never move: pick by their screen x, inside the shelf's own band
  const mids = boxes.map((b) => P(b.x + W / 2, D, b.h / 2));
  function hit([x, y]) {
    let best = -1, near = PITCH * 0.9;
    mids.forEach((m, i) => { const d = Math.abs(m[0] - x); if (d < near && Math.abs(m[1] - y) < 70) { near = d; best = i; } });
    return best;
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    boxes.forEach((b) => { draw(b, tval(b.y, now)); if (!tdone(b.y, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  function pose(from) {
    const now = performance.now(), lit = act < 0 ? RESTING : act;
    boxes.forEach((b, i) => {
      const away = act < 0 ? 0 : Math.abs(b.slot - boxes[act].slot);
      const to = act < 0 ? (i === RESTING ? REST : 0) : away === 0 ? PULL : clamp(PULL * follow ** away, 0, PULL * 0.6);
      tset(b.y, to, now, Math.abs(i - from) * 40);
      b.sil.classList.toggle("hi", i === lit);
      b.label.classList.toggle("lo", i !== lit);
    });
    read.textContent = act < 0 ? "rest" : `carton ${act + 1}`;
    B.wake();
  }
  function choose(a) { if (a === act) return; const from = a >= 0 ? a : act; act = a; pose(from); }
  pose(RESTING);

  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(-1) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { follow = v; pose(act < 0 ? RESTING : act); }, destroy: bag.dispose };
}

hairline({
  name: "shelf",
  means: "A shelf of cartons with one place empty: the one you point at slides forward to be read.",
  rules: [1, 2, 5, 9],
  range: [0, 0.3, 0.55],
  tour: [[120, 130], [200, 170], [285, 205], null],
  mount,
});
