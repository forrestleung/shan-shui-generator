// The sky for the landscapes in shan-shui.js: clouds, rain, snow, sun, moon, stars, meteors, planes, geese and
// hot air balloons, drawn with the same kind of noise and brushes. It needs nothing else, so it also works alone:
//
//   const sky = ShanShuiSky(document.querySelector(".sky"), { seed: 42, weather: "fair", ink: "#646464", paper: "#fff" });
//   sky.set({ weather: "rain", planes: false });   sky.pause(true);
//
// Set --h on the element to the height of the landscape strip below it: every size here follows it.
// The whole thing is one function because index.html copies its source into the website code it exports.
function ShanShuiSky(root, options = {}) {
  // Units: the landscape strip is 200 tall and 1200 long, and drifts by once in 160s = 7.5 units a second. So does this.
  // On the page 1em = the strip's height, so a new window size rescales everything and nothing starts over.
  const SPEED = 7.5, CHUNK = 300, STEP = 10, GAP = 20;   // GAP: a peak must top everything this many steps either side
  // Sprite sizes against the landscape. True scale would lose the geese, so this only keeps the order believable.
  const SIZE = { orb: .8, plane: .9, geese: .8, balloon: .85 };
  const PAPER = "var(--ss-paper, #fff)";
  // low / high = cloud cover, rain / snow = how hard, all 0 to 1. hour = sun time, 12 = noon
  const WEATHER = {
    clear: { low: .05, high: .25, day: true, hour: 9 },
    fair: { low: .45, high: .3, day: true, hour: 10 },
    overcast: { low: 1, high: .5, day: true, hour: 12 },
    rain: { low: 1, high: 1, rain: .7, day: true, hour: 12 },
    snow: { low: .9, high: 1, snow: .7, day: true, hour: 12 },
    night: { low: .12, high: .1, day: false, hour: 22 },
  };
  const opt = { seed: 0, weather: "fair", planes: true, geese: true, balloons: true, ink: "#646464", paper: "#ffffff", ...options };
  // Live weather only: latitude, longitude. The visitor's own once find() has it, else this
  let PLACE = [43.7, -72.29];
  let W = { rain: 0, snow: 0, ...WEATHER.fair };
  const hour = () => W.hour ?? (Date.now() / 36e5 + PLACE[1] / 15 + 24) % 24;
  // How high a field must rise (they run from about .25 to .75) before it grows something, in this weather
  const LEVEL = {
    cloud: () => .67 - .25 * W.low,
    veil: () => W.rain || W.snow || W.low > .8 ? 1 : .68 - .24 * W.high,   // hidden behind overcast
    stars: () => W.day || W.low > .8 ? 1 : .4 + .15 * max(W.low, W.high / 2),
    snow: () => W.snow ? .5 - .3 * W.snow : 1,
    meteors: () => W.day || W.low > .6 ? 1 : .56,
  };
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seed, rand, T, reg, chunk, t0, x0, h, w, timer, next, last;

  const { sin, cos, PI, max, min, floor, abs, pow, hypot, sqrt } = Math;
  const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const r = (a, b) => a + (b - a) * rand(), clamp = v => max(0, min(1, v)), many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const bend = (a, b, c, n = 8) => many(n + 1, i => { const t = i / n, u = 1 - t; return [0, 1].map(k => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k]); });
  let off = 0, lost = 0;                            // off = when the sky was paused, lost = how long it has been paused in all
  const now = () => (off || performance.now()) / 1000 - lost, seen = () => x0 + (still ? 0 : (now() - t0) * SPEED);
  const ease = v => .5 - cos(v * PI) / 2;
  function noise(x, y = 0) {                        // the generator's Perlin noise: four octaves, cosine blended
    let v = 0, amp = .5;
    for (let o = 0; o < 4; o++, x *= 2, y *= 2, amp /= 2) {
      const i = floor(x), j = floor(y), u = ease(x - i), at = (a, b) => T[a + b * 57 & 4095];
      const p = at(i, j) + u * (at(i + 1, j) - at(i, j)), q = at(i, j + 1) + u * (at(i + 1, j + 1) - at(i, j + 1));
      v += amp * (p + ease(y - j) * (q - p));
    }
    return v;
  }

  // ---- brushes
  const fill = (p, a) => `<path opacity="${a.toFixed(2)}" d="M${p.map(q => q[0].toFixed(1) + " " + q[1].toFixed(1)).join("L")}z"/>`;
  const taper = t => pow(1 - t, .7), swell = t => sin(t * PI), even = () => 1;
  function stroke(p, wid, a, fun = swell, noi = .5) {
    const n0 = r(0, 10), up = [], dn = [];
    for (let i = 1; i < p.length - 1; i++) {
      const s = wid * fun(i / p.length) * (1 - noi + noi * noise(i * .5, n0)), dx = p[i + 1][0] - p[i - 1][0], dy = p[i + 1][1] - p[i - 1][1], l = hypot(dx, dy) || 1;
      up.push([p[i][0] - dy / l * s, p[i][1] + dx / l * s]); dn.push([p[i][0] + dy / l * s, p[i][1] - dx / l * s]);
    }
    return fill([p[0], ...up, p[p.length - 1], ...dn.reverse()], a);
  }
  const blob = (x, y, d, a, sq = .85) => { const n0 = r(0, 10), t = r(0, 3); return fill(many(14, i => {
    const q = i * PI / 7, k = d / 2 * (.55 + .9 * noise(1 + cos(q), n0 + sin(q) + 1)), u = cos(q) * k, v = sin(q) * k * sq;
    return [x + u * cos(t) - v * sin(t), y + u * sin(t) + v * cos(t)]; }), a); };
  const seg = (a, b, n = 6) => many(n + 1, i => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
  const soft = s => `<g filter="url(#ss-soft)">${s}</g>`;

  // ---- things in the sky. Each returns { w, h, art } drawn from 0,0
  // Cloud: staggered wash bands with broken hairlines along the top. v = how big the noise peak is, dark and rain = 0..1.
  // thin = drawn out flat: long ones are the veils of high cloud, short dark ones the scraps torn off under a bank
  function cloud(len, v, dark, rain, thin) {
    const n = floor(r(2, 3.4) + v * 6), tall = thin ? r(6, 9) : r(15, 21) * (1 + dark * .3) * (.7 + v * 1.6), gap = thin ? 6 : 9.5, H = tall * 1.3 + n * gap, ink = 1 + dark * 1.3;
    let wash = "", hair = "";
    for (let k = 0; k < n; k++) {
      const last = k == n - 1, L = len * (thin ? r(.55, .85) : r(.5, .72)) * (last ? 1.1 : 1), cx = len / 2 + (len - L) * r(-.5, .5), cy = tall + k * r(.85, 1.15) * gap, hei = last ? tall * .45 : tall * r(.8, 1.15), n0 = r(0, 100);
      const edge = (f, side) => many(25, i => { const u = i / 24; return [cx + (u - .5) * L * f, cy + side * hei * f * pow(sin(u * PI), .8) * (.25 + 1.1 * noise(u * (side < 0 ? 5.5 : 2.5) + (side < 0 ? 0 : 40), n0)) * (side < 0 ? 1 : .35)]; });
      for (const f of [1, .66]) wash += fill([...edge(f, -1), ...edge(f, 1).reverse()], .1 * ink);
      for (let i = floor(r(1, 3) + v * 4); i > 0; i--) {   // long broken lines that follow the top
        const m = floor(r(10, 17)), s = floor(r(1, 23 - m));
        hair += stroke(edge(1 - r(.02, .34), -1).slice(s, s + m), r(.4, .65) * pow(ink, .5), r(.2, .42) * pow(ink, .5));
      }
      for (let i = thin ? 2 : 1; i > 0; i--) {         // and flat ones that run out past the wash
        const l = L * r(.55, .9), x = cx - l / 2 + L * r(-.2, .2), y = cy + hei * r(-.15, .25);
        hair += stroke(seg([x, y], [x + l, y + r(-1, 1)], 14), .5, .28);
      }
    }
    if (rain) for (let i = floor(len * (.4 + rain) / r(11, 16)); i > 0; i--) {   // a few slanting dry strokes
      const x = len * r(.22, .78), y = H - r(2, 8), l = r(12.5, 37.5);
      hair += stroke(seg([x, y], [x - l * .28, y + l]), r(.4, .6), r(.16, .34), taper);
    }
    return { w: len, h: H, art: soft(wash) + hair };
  }
  // Star: a prick of ink; some have dry rays, some a halo
  function star() {
    const d = r(1.6, 3.6), c = 10;
    let s = blob(c, c, d, r(.6, .85));
    if (rand() < .4) { const n = rand() < .7 ? 4 : 6, a = r(-.2, .2); for (let i = 0; i < n; i++) { const q = a + i * 2 * PI / n, l = r(4.5, 9), p = k => [c + k * cos(q), c + k * sin(q)]; s += stroke(seg(p(d * .9), p(l), 5), r(.4, .7), r(.4, .6), taper); } }
    else if (rand() < .3) s += blob(c, c, d * r(3, 5), .1) + blob(c, c, d * 2, .1);
    return { w: 20, h: 20, art: s };
  }
  // Meteor: one loaded stroke and dry hairs, all closing on the head at the lower left
  function meteor() {
    const big = rand() < .08, W = big ? r(95, 115) : r(40, 100), H = W * r(.33, .4);
    const at = (t, o) => [6 + (W - 8) * t, H - 5 - (H - 8) * pow(t, 1.12) + o], run = (a, b, o, n) => many(n + 1, i => { const t = a + (b - a) * i / n; return at(t, o * min(1, t * 5)); });
    let s = stroke(run(0, 1, 0, 24), r(.9, 1.3) * (big ? 1.4 : 1), .62, taper);
    for (let i = floor(W / 24 + r(0, 3)); i > 0; i--) { const q = r(.04, .5); s += stroke(run(q, q + r(.15, .42), r(-3.2, 3.2), 9), r(.35, .6), r(.2, .42)); }
    return { w: W, h: H, art: s + [9, 6.5, 4.2].map(d => blob(6, H - 5, d, .07)).join("") + blob(6, H - 5, 3.4, .72) };
  }
  // Planes, in metres (x back from the nose, y out along the wing, z up): z = drawing scale, b = body stations
  // [x, radius, rise], w = wings [root x, chord, tip x, chord, half span, z, tip z], t = tailplane, f = fin,
  // e = engines [x, y, z, length, radius], p = propellers [x, y, z, diameter], r = struts and wheels
  const both = (a, b, c) => [1, -1].map(k => [[a[0], a[1] * k, a[2]], [b[0], b[1] * k, b[2]], c]);
  const PLANES = [
    { n: "Cessna 172", z: 3.6, b: [[0, .12], [.35, .42], [1.6, .55], [2.6, .7, .1], [4, .62, .1], [5.6, .36, .1], [8.1, .1, .15]], w: [[2.2, 1.63, 2.35, 1.13, 5.5, .85, 1]], t: [6.95, 1.2, 7.2, .8, 1.7, .2], f: [[5.9, .3], [7.1, 1.55], [7.8, 1.55], [8.28, .1]], p: [[0, 0, 0, 1.9]],
      r: [...both([2.9, .5, -.5], [2.9, 2.6, .9], .35), ...both([3.2, .5, -.4], [3.4, 1.25, -1.2], .45), [[1, 0, -.4], [.95, 0, -1.2], .4]] },
    { n: "Stearman", z: 3.6, b: [[0, .3], [.3, .55], [1.4, .5], [3.6, .52], [5.4, .32], [7.3, .1, .1]], w: [[1.25, 1.5, 1.45, 1.35, 4.9, 1.25, 1.25], [1.95, 1.5, 2.15, 1.35, 4.75, -.45, -.25]], t: [6, 1.3, 6.3, .9, 1.9, .15], f: [[5.7, .3], [6.5, 1.2], [7.2, 1.25], [7.54, .4], [7.4, 0]], p: [[0, 0, 0, 2.6]],
      r: [...both([1.9, 3.4, 1.25], [2.6, 3.4, -.3], .35), ...both([2.6, 3.4, 1.25], [3.2, 3.4, -.3], .35), ...both([1.7, .4, -.4], [1.5, 1, -1.3], .5)] },
    { n: "DC-3", z: 2.05, b: [[0, .3], [.8, .85], [2.6, 1.2, .1], [6, 1.3], [11, 1.2], [15, .8, .25], [19.6, .2, .6]], w: [[5.2, 4.4, 8.4, 1.6, 14.5, -.9, .3]], t: [16.3, 2.4, 17.6, 1.2, 4.1, .6], f: [[14.2, 1], [16.4, 3.6], [17.6, 4], [18.9, 3.1], [19.7, .7]], e: [3.4, 2.85, -.6, 4.6, .72], p: [[3.3, 2.85, -.6, 3.5], [3.3, -2.85, -.6, 3.5]] },
    { n: "A320", z: 1.3, trail: 1, b: [[0, .3], [1.5, 1.3], [5, 2], [24, 2], [31, 1.4, .4], [37.6, .3, 1]], w: [[11.5, 7, 20.6, 1.6, 17.9, -1, .6]], t: [31.4, 4, 35, 1.5, 6.2, 1.1], f: [[27.6, 1.8], [33.4, 7.7], [36, 7.7], [36.2, 1.2]], e: [10.8, 5.75, -2.4, 4.4, 1.1] },
  ];
  function plane(m = PLANES[floor(r(0, 4))]) {
    const far = m.trail && rand() < .5 ? r(.45, .65) : r(.92, 1.08), z = m.z * far * .7, yaw = r(.3, .55), up = r(.45, .75);   // seen from a new angle each time
    const lie = Math.atan(sin(yaw) * sin(up) / cos(yaw)) + r(-.03, .07), len = m.b[m.b.length - 1][0], ox = 6, oy = 17;
    const at = ([x, y, q]) => { const X = x * cos(yaw) + y * sin(yaw), Y = q * cos(up) + (y * cos(yaw) - x * sin(yaw)) * sin(up); return [ox + z * (X * cos(lie) - Y * sin(lie)), oy - z * (X * sin(lie) + Y * cos(lie))]; };
    const wing = ([a, c, b, d, s, q, e = q], o) => [1, -1].map(k => fill([[a, 0, q], [b + d * .12, k * s * .97, e], [b + d * .5, k * s, e], [b + d, k * s * .96, e], [a + c, 0, q]].map(at), k > 0 ? o : o * .82)).join("");
    const tube = (b, y, q, o) => { const c = b.map(([x, s, d = 0]) => [at([x, y, q + d]), max(.35, s * z)]), e = c[c.length - 1][0], l = hypot(e[0] - c[0][0][0], e[1] - c[0][0][1]), nx = (c[0][0][1] - e[1]) / l, ny = (e[0] - c[0][0][0]) / l;
      const side = k => c.map(([p, s]) => [p[0] + nx * s * k * r(.92, 1.06), p[1] + ny * s * k * r(.92, 1.06)]); return fill([...side(-1), ...side(1).reverse()], o); };
    let s = "", W = len * z;
    if (m.trail) {                                  // vapour: hairlines that spread and pale with distance
      const [x, y] = at([len + 2, 0, 1]), L = r(80, 210), rise = r(3, 11), n = floor(L / 10);
      for (let i = 0; i < n; i++) { const t = i / n, l = L * r(.14, .3), a = x + L * t, b = y - rise * t + r(-1, 1) * (.4 + 2.2 * t) * far; s += stroke(seg([a, b], [a + l, b - rise * l / L], 8), .4 + .5 * t, .42 * (1 - t * .75)); }
      W += L;
    }
    s += m.w.map(q => wing(q, .6)).join("");
    if (m.e) { const [x, y, q, l, d] = m.e; for (const k of [1, -1]) s += tube([[x, d * .8], [x + l * .3, d], [x + l, d * .4]], k * y, q, .6); }
    s += tube(m.b, 0, 0, .66) + wing(m.t, .58) + fill(m.f.map(([x, q]) => at([x, 0, q])), .62);
    if (far > .9) for (const [a, b, c] of m.r || []) s += stroke(seg(at(a), at(b)), c * .8, .6, even, .1);
    const spin = r(0, PI);
    for (const [x, y, q, d] of m.p || []) { const e = a => at([x, y + cos(a) * d / 2, q + sin(a) * d / 2]); s += fill(many(16, i => e(i * PI / 8)), .15) + stroke(seg(e(spin), e(spin + PI)), .45, .62, even, .1); }
    return { w: W, h: 34, art: s };
  }

  // Geese, heading left. They rarely hold a true V, so kind picks how the flock has strung itself out:
  // 0 hook (one long bent arm, one stub), 1 wavering line, 2 shallow bow, 3 loose bunch, 4 hook with a few catching up
  function geese(n, kind) {
    const flip = r(0, 1) < .5 ? -1 : 1, stub = floor(r(1, 2.9)), wave = r(0, 6), late = kind == 4 ? floor(n / 2) : 0, p = [];
    const hook = k => k < n - late - stub ? [k * r(8.5, 10.5), 26 * sin(k / 7)] : [(k - n + late + stub + 1) * 9, -(k - n + late + stub + 1) * 5.5];
    for (let i = 0, tries = 0; i < n && tries < 300; tries++) {
      const j = i - floor(n * .4);
      let [x, y] = i >= n - late && late ? [(n - late) * 9 + 14 + r(0, 26), r(-6, 24)] : kind == 1 ? [i * 9.5, i * 2.2 + 5 * sin(i * .75 + wave)] : kind == 2 ? [pow(j < 0 ? -j : j, 1.6) * 2.3, j * 6.4] : kind == 3 ? [r(0, n * 6.5), r(-.5, .5) * n * 4] : hook(i);
      x += r(-2.2, 2.2); y = y * flip + r(-1.8, 1.8);
      if (p.some(q => hypot(q[0] - x, (q[1] - y) * 1.5) < 8.5)) { if (tries % 12 < 11) continue; i++; continue; }   // no room: try again, then leave a gap
      p.push([x, y]); i++;
    }
    const left = min(...p.map(q => q[0])) - 8, top = min(...p.map(q => q[1])) - 9, H = max(...p.map(q => q[1])) - top + 8;
    let s = "", w = 0;
    for (const q of p) {
      const x = q[0] - left, y = q[1] - top, z = r(.85, 1.12);
      const at = (a, b) => [x + a * z, y + b * z], wing = (a, b, c, d) => stroke(bend(at(0, 0), at(a, b), at(c, d)), .7, .72, t => pow(1 - t, .5), .2);
      s += stroke(bend(at(-5, -.7), at(-1.6, .1), at(3, .1)), .42, .8, t => .45 + pow(sin(t * PI), 3), .15);
      s += `<g class="ss-wing" style="transform-origin:${x.toFixed(1)}px ${y.toFixed(1)}px;animation-delay:${(-r(0, 1.3)).toFixed(2)}s">${wing(1, -4.4, 5.6, -4)}${wing(-1.4, -4, -3.4, -5)}</g>`;
      w = max(w, x + 8);
    }
    return { w, h: H, art: s };
  }

  // Balloon: gores of wash with ink seams, closing on the mouth, and a basket below. kind: 0 gores, 1 bands, 2 plain
  function balloon(kind) {
    const R = r(9.5, 13), H = R * 2.35, c = R + 3, turn = r(-.18, .18);
    const wide = t => R * (t < .42 ? sqrt(1 - pow((.42 - t) / .42, 2)) : .17 + .83 * pow(max(0, cos((t - .42) / .58 * PI / 2)), .85));
    const at = (q, t) => [c + wide(t) * sin(q), 3 + H * t + cos(q) * R * .1 * t], seam = (q, a = 0, b = 1) => many(15, i => at(q, a + (b - a) * i / 14)), across = t => many(13, i => at((i / 12 - .5) * PI, t));
    const q = i => max(-PI / 2, min(PI / 2, (i / 8 - .5) * PI + turn));
    let s = fill([...seam(-PI / 2), ...seam(PI / 2).reverse()], 1).replace("<path", `<path fill="${PAPER}"`) + fill([...seam(-PI / 2), ...seam(PI / 2).reverse()], .1);
    if (!kind) for (let i = 0; i < 9; i += 2) s += fill([...seam(q(i)), ...seam(q(i + 1)).reverse()], .32);
    if (kind == 1) for (const [a, b] of [[.3, .44], [.52, .6]]) s += fill([...across(a), ...across(b).reverse()], .38);
    s += soft(fill([...seam(.5), ...seam(PI / 2).reverse()], .22));
    for (let i = 0; i < 9; i++) s += stroke(seam(q(i), 0, r(.85, 1)), r(.25, .4), r(.3, .5));
    for (const k of [-1, 1]) s += stroke(seam(k * PI / 2), .55, .6, () => 1, .6);
    const y = 3 + H, b = R * .19, d = R * .42;                     // ropes, then the basket
    for (const k of [-1, 1]) s += stroke(seg([c + k * R * .17, y], [c + k * b, y + d]), .25, .6, () => 1, .1);
    s += fill([[c - b, y + d], [c + b, y + d], [c + b * .85, y + d + R * .3], [c - b * .85, y + d + R * .3]], .75);
    return { w: c * 2, h: y + d + R * .3 + 2, art: s };
  }

  // Sun and moon: a pale disc in a soft halo, with the moon's shaded part. p = how far across the sky, south = seen from there
  function disc(age, day, south) {
    const c = 26, R = 13, ring = k => many(40, i => [c + R * k * cos(i * PI / 20), c + R * k * sin(i * PI / 20)]);
    let s = many(12, i => fill(ring(1.72 - i * .06), .02)).join("") + fill(ring(1), 1).replace("<path", `<path fill="${PAPER}"`);
    if (!day) {
      const side = age < .5 == south ? 1 : -1, k = cos(age * 2 * PI), half = f => many(21, i => { const a = PI * (i / 20 - .5); return [c + side * f * R * cos(a), c + R * sin(a)]; });
      s += fill([...half(1), ...half(-k).reverse()], .3);
    }
    return { w: 52, h: 52, art: s + stroke([...ring(1), ...ring(1).slice(0, 3)], .8, .4, even, .9) };
  }

  const FILTER = '<filter id="ss-soft" x="-.1" width="1.2" y="-.4" height="1.8"><feGaussianBlur stdDeviation="2.2"/></filter>';
  if (!root) {                                      // no element: just the drawings, for the sprite list
    rand = rng(options.seed || 1); T = many(4096, rand);
    return { cloud, star, meteor, plane, PLANES, geese, balloon, disc, blob, FILTER };
  }

  // ---- putting it on the page
  const style = document.createElement("style");
  style.textContent = `.ss-sky { font-size: var(--h); position: absolute; inset: 0 0 auto; height: 1.25em; overflow: hidden; pointer-events: none; }
.ss-sky > * { position: absolute; top: 0; left: 0; }
.ss-sky > .ss-snow { position: fixed; }
.ss-sky svg { position: absolute; fill: var(--ss-ink); overflow: visible; }
.ss-sky .ss-wing { animation: ss-flap 1.3s ease-in-out infinite; }
@keyframes ss-flap { 50% { transform: scaleY(-.45); } }
@keyframes ss-twinkle { 50% { opacity: .15; } }
@keyframes ss-fall { to { transform: translateY(3em); } }
@media (prefers-reduced-motion: reduce) { .ss-sky svg, .ss-sky .ss-wing { animation: none !important; } }`;
  document.head.append(style);
  root.classList.add("ss-sky");
  const probe = document.createElement("b"), defs = document.createElement("b"), orb = document.createElement("div");
  probe.style.height = "1em";
  defs.innerHTML = `<svg width="0" height="0">${FILTER}</svg>`;
  orb.style.transition = "opacity 3s";

  function svg(o, x = 0, y = 0) {                   // o.k = drawn at another size than its own units
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), e = v => v / 200 + "em", k = o.k || 1;
    s.setAttribute("viewBox", `0 0 ${o.w / k} ${o.h / k}`);
    s.style.cssText = `left:${e(x)};top:${e(y)};width:${e(o.w)};height:${e(o.h)}`;
    s.innerHTML = o.art;
    return s;
  }
  const sized = (o, k) => ({ w: o.w * k, h: o.h * k, art: o.art, k });
  // They stand where the hour puts them, from left to right, highest in the middle
  function shine() {
    const age = opt.live ? (Date.now() / 864e5 - 10962.76) / 29.530589 % 1 : .12 + .76 * rng(seed)();
    const p = opt.live || W.day ? ((hour() - (W.day ? 6 : 6 + age * 24)) % 24 + 24) % 24 / 12 : .2 + .6 * rng(seed + 1)();   // a chosen night always has a moon
    const up = (W.day || p < 1) && W.low <= .8 && !W.rain && !W.snow, south = PLACE[0] < 0, q = min(.92, max(.08, p)), x = 2 * q - 1;
    rand = rng(seed + 2);
    const s = svg(sized(disc(age, W.day, south), SIZE.orb));
    s.style.transform = "translate(-50%, -50%)";
    orb.replaceChildren(s);
    orb.style.zIndex = 1;
    orb.style.left = (south ? 1 - q : q) * 100 + "%"; orb.style.top = .2 + .2 * x * x + "em"; orb.style.opacity = up ? 1 - W.low * .5 : 0;
  }

  function drift(nodes, x, wide, layer) {           // from strip position x, leftwards until it has gone by
    const el = document.createElement("div"), from = (x - seen()) / 200, to = -(wide + 60) / 200;
    if (from < to) return el;
    el.append(...nodes);
    el.style.zIndex = layer;
    el.style.transform = `translateX(${from}em)`;
    root.append(el);
    if (!still) el.animate({ transform: [`translateX(${from}em)`, `translateX(${to}em)`] }, { duration: (from - to) * 2e5 / SPEED, fill: "forwards" }).onfinish = () => el.remove();
    return el;
  }

  // ---- the planner, after shan-shui's mountplanner. Each kind of thing has its own field
  const field = { cloud: x => noise(x / 240, 5), veil: x => noise(x / 300, 17), stars: x => noise(x / 260, 23), snow: x => noise(x / 420, 29), meteors: x => noise(x / 480, 31) };
  const over = (k, x) => field[k](x) - LEVEL[k]();
  // one weather, one kind of cloud: fair is pale, overcast is grey, rain is dark; neighbours differ only slightly
  const gloom = x => clamp((W.rain ? .65 + .3 * W.rain : W.snow ? .3 : max(0, W.low - .6) * .9) + (noise(x / 380, 11) - .47) * .5);
  const peak = (k, x) => { const v = over(k, x); return v > 0 && many(2 * GAP + 1, i => i - GAP).every(i => over(k, x + i * STEP) <= v); };
  // find room near x: up to six tries, then leave it out, as the generator does with its mountains
  function place(tag, x, spread, wide, lo, hi, tall) {
    for (let i = 0; i < 6; i++) {
      const a = { tag, x: x + (i || spread > 50 ? r(-1, 1) * spread : 0) - wide / 2, y: r(lo, hi), w: wide, h: tall };
      const hit = reg.some(b => { const X = min(a.x + a.w, b.x + b.w) - max(a.x, b.x), Y = min(a.y + a.h, b.y + b.h) - max(a.y, b.y); return X > (tag == b.tag ? .3 : .12) * min(a.w, b.w) && Y > 0; });
      if (!hit) { reg.push(a); return a; }
    }
  }
  // One plane on screen at a time
  function fly(x, put) {
    if (reg.some(b => b.tag == "plane" && abs(b.x - x) < w / h * 200 + 260)) return;
    const o = sized(plane(), SIZE.plane);
    for (let i = 0; i < 9; i++) { const y = r(22, 98), p = place("plane", x, 0, o.w, y, y, 32); if (p) return put(o, p, 3); }
  }
  // Geese on dry days, balloons on fair ones (and with live weather only in the calm of morning and evening)
  function flyers(a, put) {
    const dry = W.day && !W.rain && !W.snow, t = hour();
    const chance = (k, odds, gap) => rand() < odds && !(a - last[k] < gap) && (last[k] = a, true);
    if (opt.geese && dry && chance("geese", .4, 1100)) {
      const o = sized(geese(floor(r(3, 8)), floor(r(0, 5))), SIZE.geese), p = place("geese", a + r(0, 300), 120, o.w, 24, max(30, 104 - o.h), o.h);
      if (p) { const s = put(o, p, 3); if (!still) s.animate({ translate: ["0", "-2em"] }, { duration: 2e5, fill: "forwards" }); }   // a little faster than the clouds
    }
    if (opt.balloons && dry && W.low < .6 && (!opt.live || t < 10.5 || t > 15.5) && chance("balloon", .4, 700)) {
      for (let i = rand() < .35 ? 2 : 1; i > 0; i--) {
        const o = sized(balloon(floor(r(0, 3))), SIZE.balloon), p = place("balloon", a + r(0, 300), 120, o.w, 34, 92, o.h);
        if (p) { const s = put(o, p, 3); if (!still) s.animate({ translate: ["0 0", "0 -.025em"] }, { duration: r(7000, 11000), iterations: 1 / 0, direction: "alternate", easing: "ease-in-out" }); }
      }
    }
  }
  function plan(c) {
    rand = rng(seed + c * 7919);
    const a = c * CHUNK, stars = [], flakes = [];
    reg = reg.filter(b => b.x + b.w > a - w / h * 200 - 900);
    const put = (o, p, layer, fade = 1) => { const s = svg(o, 0, p.y); s.style.opacity = fade; drift([s], p.x, o.w, layer); return s; };
    flyers(a, put);
    for (let x = a; x < a + CHUNK; x += STEP) {
      if (peak("cloud", x)) {                       // a peak grows a whole bank; its height sets how many and how big
        const v = over("cloud", x), n = 1 + floor(v * 9 + rand() * 1.1);
        for (let i = 0; i < n; i++) {
          const o = cloud(r(90, 190) * (.8 + v * 3), v, gloom(x), W.rain), p = place("cloud", x, i ? 200 : 20, o.w, 38, max(42, (W.rain ? 130 : 138) - o.h), o.h);
          if (p) put(o, p, 2, r(.8, 1));
        }
        if (W.low > .6) { const o = cloud(r(50, 90), 0, gloom(x) + .3, 0, 1), p = place("scrap", x, 160, o.w, 96, 122, o.h); if (p) put(o, p, 2); }
      }
      if (peak("veil", x)) { const v = over("veil", x), o = cloud(r(260, 420), v / 2, 0, 0, 1), p = place("veil", x, 60, o.w, 28, 100, o.h); if (p) put(o, p, 1); }
      if (rand() < .013 * (1.5 - W.low) * (W.rain || W.snow ? .3 : 1) && opt.planes) fly(x, put);
      if (rand() < over("stars", x)) stars.push([x + r(0, STEP) - a, r(14, 140)]);
      for (let i = 0; i < 4; i++) if (rand() < over("snow", x)) flakes.push([x + r(0, STEP) - a, r(0, 600)]);
    }
    if (stars.length) drift(stars.map(([x, y]) => { const s = svg(star(), x - 10, y - 10); s.style.animation = `ss-twinkle ${r(2.5, 7)}s ease-in-out ${-r(0, 7)}s infinite`; return s; }), a, CHUNK, 0);
    if (flakes.length) {                            // a column of flakes, stacked so that it can fall without a seam
      const art = flakes.map(([x, y]) => { const d = r(1.6, 4.6), f = blob(x, y, d, d > 3.6 ? .22 : r(.35, .6)); return f; }).join(""), tiles = Math.ceil(innerHeight / h / 3) + 2;
      const s = svg({ w: CHUNK, h: 600 * tiles, art: many(tiles, i => `<g transform="translate(0 ${i * 600})">${art}</g>`).join("") }, 0, -600);
      s.style.animation = "ss-fall 80s linear infinite"; s.style.animationDelay = -r(0, 80) + "s";
      drift([s], a, CHUNK, 0).className = "ss-snow";   // snow falls down the whole window; the rest scrolls away with the page
    }
  }
  // Meteors happen in time, not at a place: rare in most skies, a shower where their field runs high
  function shoot(delay = 0) {
    if (root.querySelectorAll(".ss-met").length > 3) return;
    const o = meteor(), s = svg(o, 0, r(14, 140)), cut = (a, b) => `inset(-20% ${a}% -20% ${b}%)`;
    s.classList.add("ss-met"); s.style.rotate = r(-7, 2) + "deg";
    drift([s], seen() + r(20, w / h * 200 - 60), o.w, 1);
    if (still) return;
    s.animate([
      { clipPath: cut(-10, 110), opacity: 1, easing: "cubic-bezier(.3,0,.5,1)" }, { clipPath: cut(-10, -10), opacity: 1, offset: .12 },
      { clipPath: cut(20, -10), opacity: .8, offset: .45 }, { clipPath: cut(95, -10), opacity: 0 }], { duration: r(5000, 8000), delay, fill: "both" }).onfinish = () => s.parentNode.remove();
  }
  function tick() {
    if (document.hidden && !still) return;
    const x = seen(), wide = w / h * 200;
    while (chunk * CHUNK < x + wide + 500) plan(chunk++);
    if (LEVEL.meteors() == 1) return;
    const m = clamp(over("meteors", x + wide / 2) * 6);
    if (still) { if (!next) { next = 1; for (let i = floor(m * 5 + rand() * 1.5); i > 0; i--) shoot(); } return; }
    if (now() < next) return;
    if (next) for (let i = rand() < m * .2 ? 2 : 1; i > 0; i--) shoot(i * r(100, 450));
    next = now() + (next ? r(.4, 1.6) : r(.1, .8)) * 40 * pow(.09, m);
  }
  const size = () => { w = root.clientWidth; h = probe.offsetHeight || 1; };
  // The same seed at the same place is always the same sky
  function start(at) {
    seed = opt.seed >>> 0 || floor(Math.random() * 1e6) + 1;
    rand = rng(seed); T = many(4096, rand); reg = []; last = {}; next = 0; t0 = now(); x0 = +at || 0;
    root.style.setProperty("--ss-ink", opt.ink); root.style.setProperty("--ss-paper", opt.paper);
    root.replaceChildren(probe, defs, orb);
    size(); shine();
    chunk = floor(x0 / CHUNK) - 2;
    root.animate([{ opacity: 0 }, {}], 1200);
    clearInterval(timer); tick();
    if (off) hold(true);
    if (!still) timer = setInterval(() => off || tick(), 400);
  }
  // A new size keeps the sky as it is, and only fills any room gained on the right
  new ResizeObserver(() => { if (T) { size(); tick(); if (off) hold(true); } }).observe(root);

  // ---- live weather, only if asked for (live: true). The visitor's browser asks GeoJS roughly where it is, from its
  // IP address, then Open-Meteo for the weather there, rounded to about 10 km. Without an answer it is a fair sky.
  // Weather codes (WMO): 51-67 and 80-82 rain, 71-77 and 85-86 snow, 95 up thunderstorms
  const get = (url, wait) => fetch(url, { signal: AbortSignal.timeout(wait) }).then(a => a.json());
  const find = () => get("https://get.geojs.io/v1/ip/geo.json", 1500).then(g => { if (+g.latitude && +g.longitude) PLACE = [+(+g.latitude).toFixed(1), +(+g.longitude).toFixed(1)]; }).catch(() => {});
  const load = () => get(`https://api.open-meteo.com/v1/forecast?latitude=${PLACE[0]}&longitude=${PLACE[1]}&current=weather_code,is_day,cloud_cover_low,cloud_cover_mid,cloud_cover_high`, 2500).then(({ current: c }) => {
    const k = c.weather_code, n = k % 10, hard = k > 94 ? 1 : k > 79 ? [.4, .7, 1, 0, 0, .4, .8][n] : k > 50 && k < 56 ? .25 : n > 4 ? .9 : n > 2 ? .6 : .35, snow = k > 70 && k < 78 || k == 85 || k == 86, rain = k > 50 && !snow;
    if (opt.live) W = { low: max(rain || snow ? .85 : 0, c.cloud_cover_low / 100, c.cloud_cover_mid / 125), high: c.cloud_cover_high / 100, rain: rain ? hard : 0, snow: snow ? hard : 0, day: !!c.is_day };
  }).catch(() => {});
  setInterval(() => opt.live && load().then(shine), 9e5);
  setInterval(() => opt.live && shine(), 6e4);

  function set(o = {}, at = seen()) {
    Object.assign(opt, o);
    W = { rain: 0, snow: 0, ...(WEATHER[opt.weather] || WEATHER.fair) };
    if (!opt.live) return start(at);
    delete W.hour; W.day = hour() > 6 && hour() < 18;
    find().then(load).then(() => opt.live && start(at));
  }
  function hold(on) {
    for (const a of root.getAnimations({ subtree: true })) if (a.effect.target != root) { if (on) a.pause(); else if (a.playState == "paused") a.play(); }
  }
  function pause(on) {                              // freezes everything where it is; a sky started while paused is frozen too
    if (!on == !off) return;
    if (on) off = performance.now(); else { lost += (performance.now() - off) / 1000; off = 0; }
    hold(on);
  }
  // The sky as it stands right now, as one SVG the size of the window times zoom, for a still picture
  function snapshot(zoom = 1) {
    const all = [...root.querySelectorAll(":scope > div > svg")].map(s => {
      const b = s.getBoundingClientRect(), o = +getComputedStyle(s).opacity * +getComputedStyle(s.parentNode).opacity;
      return { z: +s.parentNode.style.zIndex || 0, met: s.matches(".ss-met"), b, s: `<svg x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" viewBox="${s.getAttribute("viewBox")}" overflow="visible" opacity="${o}">${s.innerHTML}</svg>` };
    }).filter(v => !v.met && v.b.right > 0 && v.b.left < innerWidth).sort((a, b) => a.z - b.z);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${innerWidth * zoom}" height="${innerHeight * zoom}" viewBox="0 0 ${innerWidth} ${innerHeight}" fill="${opt.ink}">${FILTER}${all.map(v => v.s).join("").split(PAPER).join(opt.paper)}</svg>`;
  }
  set({}, options.at || 0);
  return { set, pause, snapshot, seen };
}
