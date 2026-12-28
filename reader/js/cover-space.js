// Perspective, cartography and computational drawing.
const { PI, sin, cos, hypot, atan2 } = Math;
const tau = PI * 2;

function blocks({ ink, spot, paper, gold, rand, poly, line }) {
  // Back-to-front projection on an oblique grid.
  const pt = (i, j, z) => [50 + (i - j) * 8.7, 49 + (i + j) * 4.9 - z];
  const peak = rand(0.2, 1.4);
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 6; j++) {
      const h = 5 + Math.round(2 + 1.5 * sin(i * peak - j) + rand(0, 3)) * 6;
      const a = pt(i, j, h),
        b = pt(i + 1, j, h),
        c = pt(i + 1, j + 1, h),
        d = pt(i, j + 1, h);
      poly(ink, [d, c, pt(i + 1, j + 1, 0), pt(i, j + 1, 0)]);
      poly((i + j) % 3 ? spot : gold, [b, c, pt(i + 1, j + 1, 0), pt(i + 1, j, 0)]);
      poly((i + j) % 3 ? gold : paper, [a, b, c, d]);
      line(ink, 0.36, [a, b, c, d, a]);
      if (i % 2) for (let h1 = 4; h1 < h; h1 += 4) line(paper, 0.75, [pt(i + 0.2, j + 1, h1), pt(i + 0.8, j + 1, h1)]);
    }
}

function mesh({ ink, paper, spot, gold, rand, stars, points, poly, line, gradient, oval }) {
  stars(57, 35);
  const a = rand(0, tau);
  oval(gradient([paper, gold, spot], 0, 1, 0, 42), rand(34, 65), 26, 20);
  let prev;
  for (let j = 0; j < 32; j++) {
    const t = j / 31;
    const row = points(43, (i) => {
      const x = (i - 21) * (2.5 + 5 * t),
        u = x * 0.11;
      const peaks = (0.52 + 0.5 * sin(u + 4 * t + a)) * sin(t * 9 + u * 0.3 + a);
      return [50 + x, 44 + 71 * t - (19 * peaks + 9 * cos(t * 12 + u * 0.4)) * (1 - t * 0.55)];
    });
    poly(ink, [[row[0][0], 140], ...row, [row.at(-1)[0], 140]]);
    line(j % 5 ? spot : gold, j % 5 ? 0.48 : 0.74, row);
    if (prev) for (let k = 1; k < row.length; k++) line(paper, 0.2, [prev[k], row[k]]);
    prev = row;
  }
}

function tunnel({ ink, spot, gold, paper, rect, rand, place, gradient }) {
  const turn = rand(0.06, 0.19),
    x = rand(25, 75);
  for (let i = 0; i < 39; i++) {
    const k = 0.91 ** i;
    place(x + (50 - x) * k, 50, turn * i, k, () => {
      rect(gradient([i % 2 ? spot : ink, i % 3 ? gold : paper], -50, -50, 40, 50), -63, -63, 126, 126);
      rect(ink, -59, -59, 118, 118);
    });
  }
}

function bubbles({ ink, paper, spot, gold, rand, glow, oval, ring, place, path, gradient }) {
  const a = rand(-9, 9);
  for (const [x, y, r] of [
    [15, 18, 13],
    [85, 65, 19],
    [20, 80, 19],
    [79, 14, 10],
    [52, 47, 30],
    [66, 90, 6],
  ]) {
    place(x + a * ((r % 3) - 1), y + rand(-5, 5), rand(-0.53, 0.4), r / 30, () => {
      oval(glow([ink + '00', spot + '26', gold + '55', spot, paper], 0, 0, 30), 0, 0, 30);
      ring(gradient([paper, gold, spot, paper], 0, -30, 0, 30), 0, 0, 29, 1.5);
      path(paper, 'M-24 -7Q-18 -29 4 -25Q-12 -23 -24 -7');
      path(gold, 'M-9 24Q14 28 24 7Q18 26 -9 24');
      oval(paper, 10, -23, 3.3, 1, 0.44);
    });
  }
}

// Paint a closed trefoil in depth order. The front tubes mask the rear ones.
function knot({ ink, paper, spot, gold, rand, points, place, line, fade }) {
  const phase = rand(0, tau);
  const pts = points(241, (i) => {
    const t = (i / 240) * tau;
    return [12 * (sin(t) + 2 * sin(2 * t)), 12 * (cos(t) - 2 * cos(2 * t)), sin(3 * t + phase)];
  });
  const parts = pts
    .slice(1)
    .map((p, i) => [pts[i], p])
    .sort((a, b) => a[1][2] - b[1][2]);
  place(50, 53, rand(-0.58, 0.58), 1, () => {
    for (const pair of parts) {
      line(ink, 15.4, pair);
      line(spot, 14, pair);
      line(gold, 9, pair);
      fade(0.66, () => line(paper, 2.8, pair));
    }
  });
}

function crane({ ink, paper, gold, spot, rand, poly, line, oval, place, gradient }) {
  oval(gold, rand(32, 66), 46, 32);
  place(50, 50, rand(-0.24, 0.24), 0.93, () => {
    const f = gradient([ink, spot], 0, -35, 0, 19);
    poly(ink, [
      [-15, 12],
      [-44, -22],
      [-51, -4],
      [-40, -12],
      [-25, 17],
      [21, 7],
      [50, -21],
      [3, 0],
    ]);
    poly(spot, [
      [-40, -12],
      [-44, -22],
      [-9, 11],
      [-25, 17],
    ]);
    poly(f, [
      [-14, 10],
      [-28, -43],
      [12, -4],
      [23, -33],
      [20, 6],
    ]);
    poly(paper, [
      [-14, 10],
      [-28, -43],
      [12, -4],
    ]);
    poly(ink, [
      [-24, 16],
      [0, -6],
      [23, 5],
      [-1, 19],
    ]);
    poly(spot, [
      [-23, 10],
      [9, 3],
      [27, 45],
    ]);
    poly(f, [
      [9, 3],
      [23, 5],
      [27, 45],
    ]);
    line(ink, 0.65, [
      [-28, -43],
      [12, -4],
      [23, -33],
    ]);
  });
}

function grotto({ ink, paper, gold, spot, rand, rect, points, poly, fade, oval, gradient }) {
  const a = rand(0, 6);
  rect(ink, 0, 0, 100, 100);
  for (let j = 0; j < 11; j++) {
    const r = 78 - j * 6.6;
    const edge = points(126, (_, t, b) => {
      const k = r * (0.93 + 0.1 * sin(4 * b + j * 0.32 + a) + 0.06 * cos(6 * b - j * 0.3));
      return [50 + k * cos(b) + j * 0.6, 50 + k * sin(b) - j * 1.5];
    });
    for (let d = 4; d > 0; d--)
      fade(0.19, () =>
        poly(
          ink,
          edge.map(([x, y]) => [x - d * 0.5, y + d]),
        ),
      );
    poly(gradient([paper, j % 2 ? spot : gold, ink], 0, -12 + j * 4, 45, 96), edge);
  }
  oval(paper, 56, 34, 6);
}

function quartz({ ink, paper, spot, gold, rand, poly, line, gradient, place, stars }) {
  stars(44);
  for (const [x, y, s, a] of [
    [29, 87, 0.76, -0.45],
    [76, 87, 0.82, 0.34],
    [46, 91, 1, 0.04],
    [60, 93, 0.66, 0.22],
    [34, 94, 0.47, -0.1],
  ]) {
    place(x, y, a + rand(-0.12, 0.12), s, () => {
      const u = rand(-8, 8),
        v = rand(-89, -71),
        f = gradient([paper, spot, ink], 0, v, 0, 1);
      poly(f, [
        [-16, 0],
        [-16, -62],
        [u, v],
        [14, -57],
        [14, -3],
      ]);
      poly(paper, [
        [-16, -62],
        [u, v],
        [2, -48],
      ]);
      poly(gold, [
        [u, v],
        [14, -57],
        [2, -48],
      ]);
      poly(gradient([spot, ink], 0, -52, 0, 5), [
        [2, -48],
        [14, -57],
        [14, -3],
        [3, 2],
      ]);
      line(gold, 0.55, [
        [-16, 0],
        [-16, -62],
        [u, v],
        [14, -57],
        [14, -3],
      ]);
      line(paper, 0.58, [
        [-12, -59],
        [-12, -7],
      ]);
    });
  }
}

export const depth = [
  ['blocks', 'עיר איזומטרית', 'bottom', 'heebo', blocks],
  ['mesh', 'עמק דיגיטלי', 'night', 'rubiklines', mesh],
  ['tunnel', 'מנהרת אור', 'poster', 'karantina', tunnel],
  ['bubbles', 'בועות סבון', 'night', 'fredoka', bubbles],
  ['knot', 'קשר תלתן', 'center', 'secularone', knot, 'fit'],
  ['crane', 'עגור אוריגמי', 'center', 'david-libre', crane, 'fit'],
  ['grotto', 'שכבות נייר', 'top', 'miriamlibre', grotto],
  ['quartz', 'גבישי אור', 'night', 'bellefair', quartz],
];

function compass({ ink, spot, gold, paper, rand, polar, ring, poly, line, oval, place, fade, points }) {
  const a = rand(-0.4, 0.4);
  for (let i = 0; i < 28; i++) {
    const x = rand(0, 100),
      y = rand(0, 100);
    fade(0.35, () => line(gold, 0.35, [[x, y], polar(x, y, 125, (i * PI) / 14)]));
  }
  oval(paper, 50, 50, 38);
  for (const r of [28, 33, 36, 38]) ring(ink, 50, 50, r, 0.48);
  for (let i = 0; i < 120; i++) line(ink, 0.35, [polar(50, 50, i % 5 ? 35 : 33, (i * PI) / 60), polar(50, 50, 36, (i * PI) / 60)]);
  for (let i = 0; i < 16; i++)
    place(50, 50, a + (i * PI) / 8, i % 4 ? (i % 2 ? 0.46 : 0.69) : 1, () => {
      poly(ink, [
        [0, -47],
        [-7, 0],
        [0, 0],
      ]);
      poly(i % 4 ? gold : spot, [
        [0, -47],
        [7, 0],
        [0, 0],
      ]);
    });
  oval(ink, 50, 50, 6);
  oval(gold, 50, 50, 3.5);
  oval(paper, 50, 50, 1.3);
}

function chart({ ink, paper, gold, spot, rand, points, oval, ring, line, stars, place, polar }) {
  stars(115);
  place(50, 50, rand(0, PI), 1, () => {
    for (let i = 1; i <= 5; i++) ring(spot, 0, 0, i * 8, 0.32);
    for (let i = 0; i < 24; i++) line(spot, 0.28, [[0, 0], polar(0, 0, 40, (i * PI) / 12)]);
    for (let i = 0; i < 96; i++)
      line(gold, i % 4 ? 0.33 : 0.6, [polar(0, 0, 41, (i * PI) / 48), polar(0, 0, i % 4 ? 42 : 45, (i * PI) / 48)]);
    ring(gold, 0, 0, 41, 0.56);
    for (let j = 0; j < 5; j++) {
      const c = points(6, (i) => polar(0, 0, rand(6, 39), ((j + i * 0.17) * tau) / 5));
      line(paper, 0.45, c);
      for (const p of c) {
        oval(ink, ...p, 1.8);
        oval(j % 2 ? paper : gold, ...p, rand(0.76, 1.45));
      }
    }
  });
}

function transit({ ink, paper, gold, spot, rand, points, oval, line, place, rect, fade }) {
  const routes = [
    [-7, 0],
    [8, 1],
    [20, 0],
    [31, 1],
    [42, 0],
    [54, 1],
    [66, 1],
    [78, 0],
    [94, 0],
  ];
  fade(0.18, () =>
    line(spot, 9, [
      [10, -5],
      [18, 29],
      [11, 45],
      [32, 58],
      [37, 99],
    ]),
  );
  for (let i = 0; i < routes.length; i++) {
    const [a, flip] = routes[i],
      x = rand(10, 47),
      y = rand(18, 34) * (flip ? -1 : 1);
    const pts = [
      [-5, a],
      [x, a],
      [x + Math.abs(y), a + y],
      [104, a + y],
    ];
    if (i % 3 === 0) for (const p of pts) p.reverse();
    const c = [gold, ink, spot][i % 3];
    line(paper, 4.8, pts);
    line(c, 2.9, pts);
    for (let j = 0; j < 3; j++) {
      const [u, v] = pts[j],
        [dx, dy] = [pts[j + 1][0] - u, pts[j + 1][1] - v];
      const n = Math.max(1, Math.round(hypot(dx, dy) / 11));
      for (let k = 0; k < n; k++) {
        const a = u + (dx * k) / n,
          b = v + (dy * k) / n;
        oval(k ? c : ink, a, b, k ? 1.6 : 2.4);
        oval(paper, a, b, k ? 0.72 : 1.55);
      }
    }
  }
}

function prism({ ink, spot, paper, gold, rand, poly, line, place, gradient, stars, fade }) {
  stars(35);
  place(50, 50, rand(-0.23, 0.12), 1, () => {
    const p = [
      [0, -39],
      [37, 29],
      [-37, 29],
      [0, -39],
    ];
    poly(gradient([spot, ink, paper], 0, -45, 9, 37), p);
    line(paper, 1.1, [
      [-80, 28],
      [-19, -4],
      [14, -12],
    ]);
    const spectrum = [spot, gold, paper, gold, spot];
    for (let i = 0; i < 5; i++) {
      poly(spectrum[i], [
        [14, -13 + i],
        [94, -16 + i * 13],
        [94, -3 + i * 13],
        [14, -12 + i],
      ]);
    }
    line(paper, 0.7, p);
    line(ink, 0.7, [
      [0, -36],
      [-34, 27],
      [34, 27],
    ]);
  });
}

function jelly({ ink, paper, spot, gold, rand, gradient, glow, oval, place, line, path, points, fade }) {
  for (const [x, y, z] of [
    [17, 43, 0.58],
    [84, 24, 0.48],
    [49, 33, 1],
  ])
    place(x, y, rand(-0.34, 0.32), z, () => {
      oval(glow([spot, ink + '00'], 0, 1, 40), 0, 0, 40);
      for (let j = -6; j <= 6; j++) {
        const a = rand(0, tau);
        line(
          j % 2 ? gold : paper,
          j % 3 ? 0.45 : 1.15,
          points(44, (i, t) => [j * 3 + sin(t * 11 + a) * t * 8, i * 1.6]),
        );
      }
      path(
        gradient([paper, gold, spot], 0, -28, 0, 8),
        'M-29 4 C-28 -37 26 -34 29 4 Q26 9 20 5 Q14 10 9 5 Q3 10 -2 5 Q-7 9 -12 5 Q-19 9 -22 5 Q-26 8 -29 4',
      );
      for (let j = -4; j <= 4; j++) path(ink, `M0 -24 Q${j * 5} -21 ${j * 6} 4`, 0.35);
      for (let j = 0; j < 27; j++) oval(paper, rand(-20, 20), rand(-12, 3), rand(0.15, 0.68));
    });
}

// Clip a convex cell against the perpendicular bisector of each pair of sites.
function glass({ ink, spot, paper, gold, points, rand, rect, poly, path, curve, gradient, pick }) {
  rect(ink, 0, 0, 100, 100);
  const sites = points(42, () => [rand(0, 100), rand(0, 100)]);
  for (const [x, y] of sites) {
    let cell = [
      [0, 0],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
    for (const [u, v] of sites) {
      const distance = ([a, b]) => (a - (x + u) / 2) * (u - x) + (b - (y + v) / 2) * (v - y);
      const next = [];
      for (let i = 0; i < cell.length; i++) {
        const a = cell[i],
          b = cell[(i + 1) % cell.length],
          da = distance(a),
          db = distance(b);
        if (da <= 0) next.push(a);
        if (da <= 0 !== db <= 0) {
          const f = da / (da - db);
          next.push([a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1])]);
        }
      }
      cell = next;
    }
    const c = pick([gold, spot, spot, paper]);
    poly(gradient([c, pick([ink, gold, paper])], x - 9, y - 10, x + 12, y + 13), cell);
    path(ink, curve(cell, true), 1.22);
  }
}

function globe({ ink, paper, spot, gold, rand, place, oval, ring, clip, line, points, path }) {
  place(50, 48, rand(-0.65, 0.3), 1, () => {
    const planet = oval(ink, 0, 0, 38);
    clip(planet, () => {
      path(
        spot,
        'M-45 -28L-22 -29L-18 -22L-8 -18L-12 -13L-22 -8L-19 -1L-13 0L-3 9L-13 23L-19 34L-21 14L-28 7L-24 0L-43 -12 Z M-6 -24L12 -34L44 -25L33 -3L20 -13L11 -8L23 -4L12 20L5 23L2 7L-7 2L1 -12L12 -14L6 -19L-5 -18Z M21 18L30 9L36 18L26 25Z',
      );
      for (let i = 1; i < 8; i++) oval(paper, 0, 0, 38 * sin((i * PI) / 16), 38, 0, 0.28);
      for (let i = -7; i <= 7; i++)
        line(paper, 0.28, [
          [-40, i * 5],
          [40, i * 5],
        ]);
    });
    ring(ink, 0, 0, 40, 0.7);
    path(gold, 'M-32 -32A45 45 0 0 0 32 32', 2);
    for (let i = 0; i < 4; i++) {
      const x = rand(-28, 20),
        y = rand(-18, 23);
      path(gold, `M${x} ${y}Q0 -47 21 -14`, 0.77);
      oval(gold, x, y, 2);
    }
    oval(gold, 21, -14, 3);
  });
}

function wind({ paper, ink, gold, spot, rand, points, line, oval }) {
  const a = rand(23, 76),
    b = rand(20, 80);
  for (let i = -15; i <= 15; i++) {
    const dy = i * 3.4;
    const flow = points(84, (j) => {
      const dx = j * 1.3 - a;
      const angle = atan2(dy, dx);
      const force = 22 * Math.exp(-hypot(dx, dy) / 28);
      return [a + dx + force * cos(angle), b + dy + force * sin(angle) + 3 * sin(j * 0.13 + i * 0.12)];
    });
    line(i % 4 ? paper : gold, i % 3 ? 0.47 : 1.2, flow);
  }
  oval(spot, a, b, 19);
  oval(gold, a - 4, b - 5, 8);
}

export const maps = [
  ['compass', 'שושנת רוחות', 'center', 'frank-ruhl-libre', compass, 'fit'],
  ['chart', 'מפת כוכבים', 'frame', 'bellefair', chart, 'fit'],
  ['transit', 'רכבת תחתית', 'label', 'heebo', transit],
  ['prism', 'מנסרה', 'night', 'secularone', prism],
  ['jelly', 'מדוזות', 'night', 'solitreo', jelly],
  ['glass', 'ויטראז׳', 'plaque', 'noto-serif-hebrew', glass],
  ['globe', 'מסלולי טיסה', 'center', 'miriamlibre', globe, 'fit'],
  ['wind', 'שדה זרימה', 'poster', 'rubiklines', wind],
];
