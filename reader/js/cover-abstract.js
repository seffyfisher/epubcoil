// Three nonrepresentational print series. All dimensions are in a 100 × 100 plate.
// The caller supplies a seeded stream so that the same shapes reappear on the spine.
const { PI, sin, cos, hypot, abs, floor } = Math;
const tau = 2 * PI;

function mobile({ ink, spot, gold, paper, rand, place, oval, rect, poly, ring, line }) {
  place(50, 50, rand(-0.42, 0.28), 1, () => {
    const t = rand(-13, 10);
    rect(ink, -1, -57, 1, 109);
    line(ink, 1, [
      [-44, -14],
      [36, -14],
      [36, 25],
    ]);
    oval(spot, t, -14, 22);
    rect(gold, -39, 7, 25, 26);
    poly(ink, [
      [2, 42],
      [45, 42],
      [45, 7],
    ]);
    ring(paper, t, -14, 10, 0.8);
    ring(ink, 28, -32, 10, 2.3);
    oval(ink, -39, -14, 4);
  });
}
function bau({ paper, spot, ink, gold, pick, rand, place, rect, oval, ring }) {
  const n = pick([3, 4, 5]),
    u = 88 / n;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      const c = pick([spot, ink, gold]);
      place(6 + (i + 0.5) * u, 6 + (j + 0.5) * u, (pick([0, 1, 2, 3]) * PI) / 2, u / 100, () => {
        const type = floor(rand(0, 5));
        if (!type) {
          oval(c, 0, 0, 47);
          oval(paper, -13, -13, 21);
        } else if (type === 1) {
          for (let k = 1; k < 6; k++) ring(c, 0, 0, k * 8, 4.4);
        } else if (type === 2) {
          for (let x = -50; x < 50; x += 20) rect(c, x, -48, 10, 96);
        } else {
          oval(c, 0, 0, 48);
          rect(paper, -50, 0, 100, 50);
          rect(type === 3 ? ink : spot, -48, 0, 96, 48);
        }
      });
    }
}
function suprematist({ ink, spot, gold, paper, rand, oval, rect, place }) {
  const tilt = rand(-1, -0.22);
  oval(ink, 62, 30, 18);
  place(52, 45, tilt, 1, () => {
    rect(spot, -64, -8, 111, 18);
    rect(gold, -33, 15, 48, 11);
    rect(ink, -5, -40, 5, 99);
    rect(paper, 1, -34, 2, 68);
    for (let i = 0; i < 4; i++) rect(ink, -42, -17 - i * 3, rand(9, 26), 1.25);
  });
  place(68, 74, -tilt * 0.75, 1, () => rect(spot, -11, -11, 22, 22));
}
function plates({ ink, spot, gold, rand, place, fade, rect, oval, ctx }) {
  const r = rand(21, 34);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 4; i++)
    place(48 + rand(-14, 14), 50 + rand(-12, 12), rand(0, PI), 1, () => {
      fade(i === 3 ? 0.78 : 0.92, () => {
        if (i % 2) rect([spot, gold, spot, ink][i], -r, -32, r * 2, 64);
        else oval(i ? gold : spot, 0, 0, r, 43);
      });
    });
}
function register({ paper, ink, spot, gold, rand, rect, place, ring }) {
  const a = rand(-0.55, 0.4);
  place(50, 50, a, 1, () => {
    for (let i = 0; i < 10; i++) {
      const t = i / 10,
        y = -40 + 8 * i;
      rect(ink, -70, y, 55 + t * t * 49, 6.4);
      rect(spot, 18 - 30 * t, y, 60, 6.4);
    }
    ring(gold, 0, 0, 26, 9);
    rect(paper, 0, -80, 2, 160);
  });
}
function rhythm({ ink, spot, gold, rand, rect, oval, place }) {
  const start = rand(0, tau);
  for (let j = 0; j < 16; j++)
    for (let i = 0; i < 14; i++) {
      const phase = sin(start + i * 0.35 + j * 0.29),
        c = phase > 0.5 ? spot : phase < -0.6 ? ink : gold;
      place(3 + i * 7.3, 1 + j * 6.55, phase * PI * 0.5, 1, () => {
        rect(c, -3.5, -1, 7, 2);
        oval(c, 2, 0, 1.8);
      });
    }
}
function joints({ ink, paper, spot, gold, rand, rect, line, oval }) {
  const a = rand(19, 35),
    b = rand(51, 73);
  rect(spot, 0, 0, b, a);
  rect(ink, b, 0, 100 - b, 78);
  rect(gold, a, 78, 100 - a, 23);
  rect(ink, 0, a, a, 58 - a);
  rect(spot, 0, 58, a, 42);
  for (const v of [a, b]) {
    line(paper, 1.5, [
      [v, 0],
      [v, 100],
    ]);
    line(paper, 1.5, [
      [0, v],
      [100, v],
    ]);
  }
  oval(paper, b, a, 10);
  oval(ink, b, a, 4);
  oval(gold, (a + b) * 0.5, 50, (b - a) * 0.38);
}
function fold({ paper, ink, spot, gold, rand, place, poly, gradient }) {
  const tilt = rand(-0.52, 0.2);
  place(49, 54, tilt, 1, () => {
    for (let j = 0; j < 7; j++) {
      const x = -45 + 13 * j;
      const y = -31 + 11 * sin(j * 0.89 + tilt * 6);
      poly(gradient([spot, paper], x, 0, x + 8, 0), [
        [x, y],
        [x + 8, y - 10],
        [x + 8, y + 49],
        [x, y + 60],
      ]);
      poly(gradient([ink, gold], x + 8, 0, x + 13, 0), [
        [x + 8, y - 10],
        [x + 13, y + 4],
        [x + 13, y + 63],
        [x + 8, y + 49],
      ]);
    }
  });
}

function lens({ ink, spot, gold, rand, oval }) {
  const px = rand(34, 66),
    py = rand(31, 67);
  for (let j = -2; j < 27; j++)
    for (let i = -2; i < 27; i++) {
      const x = i * 4 - px,
        y = j * 4 - py,
        r = hypot(x, y),
        b = 1 + 0.54 * Math.exp((-r * r) / 640);
      const s = 1.21 + 0.79 * cos(r * 0.14);
      oval(r < 14 ? spot : r < 26 ? gold : ink, px + x * b, py + y * b, s * b);
    }
}
function moire({ ink, spot, paper, rand, ring, oval }) {
  const gap = rand(6, 17);
  for (let j = 0; j < 2; j++) for (let i = 1; i < 50; i++) ring(j ? spot : ink, 50 + (j ? gap : -gap), j ? 57 : 43, i * 1.72, 0.78);
  oval(paper, 50, 50, 10);
  oval(ink, 50, 50, 6);
}
function ribbon({ ink, spot, gold, rand, path, curve, points, gradient }) {
  const f = rand(-0.7, 1.7),
    y = rand(32, 55);
  for (let i = 0; i <= 56; i++) {
    const t = i / 56;
    const p = points(110, (j, u) => [101 * u, y + 25 * sin(5.6 * u + f + t * 2.9) + (t - 0.5) * 29 + 12 * cos(9 * u - t * 3)]);
    path(gradient([ink, spot, gold, ink], 0, 0, 100, 0), curve(p), 0.62);
  }
}
function phantom({ paper, spot, ink, rand, rect, place, clip }) {
  const t = rand(-0.9, 0.5);
  for (let j = 0; j < 8; j++) {
    const size = 74 - j * 8;
    const p = new Path2D();
    p.rect(50 - size, 50 - size, 2 * size, 2 * size);
    clip(p, () =>
      place(50, 50, t + 0.27 * j, 1, () => {
        rect(paper, -85, -85, 170, 170);
        for (let i = -34; i < 35; i++) rect(j === 6 ? spot : ink, i * 2.6, -85, 1.38, 170);
      }),
    );
  }
}
function split({ ink, spot, gold, paper, rand, rect, clip, oval }) {
  const r = rand(24, 44);
  for (let i = 0; i < 2; i++) {
    const p = new Path2D();
    p.rect(i * 50, 0, 50, 100);
    clip(p, () => {
      rect(i ? ink : paper, 0, 0, 100, 100);
      for (let k = 0; k < 13; k++) oval(k % 2 ? (i ? ink : paper) : i ? paper : ink, 50, 50 + (i ? 7 : -7), r * (1 - k / 13));
      rect(i ? spot : gold, 0, i ? 70 : 22, 100, 8);
    });
  }
}
function echo({ spot, ink, rand, points, curve, path }) {
  const a = rand(0.1, 0.84);
  for (let j = 0; j < 38; j++) {
    const t = j / 38;
    const p = points(6, (i, u, w) => [50 + (51 - 48 * t) * cos(w + a + t * 1.32), 50 + (50 - 46 * t) * sin(w + a + t * 1.32)]);
    path(j % 6 === 0 ? spot : ink, curve(p, true), 0.64);
  }
}
function rails({ spot, gold, paper, ink, rand, rect, oval }) {
  const phase = rand(0, 4);
  for (let j = 0; j <= 18; j++) {
    const x = 16 + 50 * (0.5 + 0.5 * cos(j * 0.5 + phase));
    const y = j * 5.45;
    rect(j % 2 ? gold : spot, x, y, 42, 5);
    rect(ink, 0, y, x, 4.9);
    oval(paper, x, y + 2.5, 2.5);
  }
}
function cymatics({ paper, spot, gold, rand, points, line, pick }) {
  const f = rand(0, PI),
    n = pick([3, 4, 5, 7]);
  for (let i = 0; i < 44; i++) {
    const t = i / 44;
    const p = points(260, (k, u, w) => {
      const r = 24 + 18 * t + 10 * cos(n * w + t * PI + f);
      return [50 + r * cos(w), 50 + r * sin(w)];
    });
    line(i % 5 === 0 ? gold : i < 22 ? spot : paper, 0.48, [...p, p[0]]);
  }
}

function meshfield({ ink, spot, gold, paper, rand, rect, glow, gradient }) {
  rect(gradient([ink, spot], 15, 10, 72, 94), 0, 0, 100, 100);
  for (const [c, x, y] of [
    [gold, 24, 77],
    [paper, 61, 14],
    [spot, 14, 14],
    [ink, 77, 71],
    [gold, 85, 95],
  ]) {
    const a = x + rand(-19, 19),
      b = y + rand(-15, 15);
    rect(glow([c, c + '00'], a, b, rand(40, 77)), 0, 0, 100, 100);
  }
}
function packing({ paper, ink, gold, spot, rand, pick, oval, ring }) {
  const circles = [];
  for (let i = 0; i < 660; i++) {
    const x = rand(2, 98),
      y = rand(2, 98);
    let r = Math.min(x, 100 - x, y, 100 - y, rand(8, 34));
    for (const [u, v, s] of circles) r = Math.min(r, hypot(x - u, y - v) - s - 1);
    if (r < 0.72) continue;
    circles.push([x, y, r]);
    const c = pick([ink, ink, gold, spot]);
    oval(c, x, y, r);
    if (r > 9 && rand(0, 1) > 0.33) ring(paper, x, y, r * 0.7, 1.3);
  }
}
function subdivision({ paper, ink, spot, gold, rect, rand, pick, line }) {
  function divide(x, y, w, h, k) {
    if (!k || Math.min(w, h) < 6 || (k <= 4 && rand(0, 1) < 0.2)) {
      const c = pick([spot, paper, gold, ink]);
      rect(c, x + 0.46, y + 0.46, w - 0.92, h - 0.92);
      if (rand(0, 1) > 0.72)
        for (let i = 2; i < h - 1; i += 2)
          line(c === ink ? paper : ink, 0.42, [
            [x + 1, y + i],
            [x + w - 1, y + i],
          ]);
      return;
    }
    const t = rand(0.25, 0.75);
    if (w > h) {
      divide(x, y, w * t, h, k - 1);
      divide(x + w * t, y, w * (1 - t), h, k - 1);
    } else {
      divide(x, y, w, h * t, k - 1);
      divide(x, y + h * t, w, h * (1 - t), k - 1);
    }
  }
  rect(ink, 0, 0, 100, 100);
  divide(0, 0, 100, 100, 8);
}
function harmonograph({ spot, gold, paper, rand, line, points, pick }) {
  const s = rand(0, tau),
    n = pick([3, 5, 7]);
  for (let i = 0; i < 3; i++) {
    line(
      [gold, paper, spot][i],
      0.28,
      points(3900, (j, u) => {
        const t = 20 * tau * u,
          r = 46 * Math.exp(-u * 0.95);
        return [50 + r * cos(2 * t + s + i * 0.17), 50 + r * sin(t * n + 0.024 * t + i * 0.16)];
      }),
    );
  }
}
function fragmented({ ink, spot, gold, rand, poly, points, pick }) {
  const x = rand(18, 77),
    y = rand(23, 76);
  const rays = points(68, (i, u, t) => [cos(t), sin(t)]);
  rays.forEach(([a, b], i) => {
    const [c, d] = rays[(i + 1) % rays.length],
      r = rand(13, 36),
      s = rand(40, 105);
    poly(pick([ink, spot, gold]), [
      [x + a * r, y + b * r],
      [x + c * rand(5, 16), y + d * 13],
      [x + c * s, y + d * s],
    ]);
  });
}
function islets({ ink, paper, spot, gold, rand, poly, points }) {
  const wave = rand(0, 6);
  for (let j = 0; j < 3; j++) {
    const x = [25, 70, 48][j],
      y = [28, 44, 80][j];
    for (let i = 0; i < 8; i++) {
      const r = 30 - 3.6 * i;
      poly(
        [spot, ink, paper, gold][(i + j) % 4],
        points(90, (k, u, t) => {
          const v = r * (0.92 + 0.18 * cos(3 * t + wave + j) + 0.12 * sin(4 * t + j));
          return [x + v * cos(t), y + v * sin(t)];
        }),
      );
    }
  }
}
function field({ ink, spot, gold, rand, points, line }) {
  const a = rand(1, 7),
    b = rand(1, 6);
  for (let i = 0; i < 465; i++) {
    let x = rand(-12, 110),
      y = rand(-12, 110);
    const c = x < 38 ? spot : y < 52 ? gold : ink;
    line(
      c,
      rand(0.15, 1.04),
      points(42, () => {
        const theta = 3.3 * sin(x * 0.055 + a) * cos(y * 0.052 + b);
        x += 0.74 * cos(theta);
        y += 0.74 * sin(theta);
        return [x, y];
      }),
    );
  }
}
function halftone({ ink, spot, rand, rect }) {
  const f = rand(0, tau),
    r = rand(0.09, 0.23);
  for (let j = 0; j < 40; j++)
    for (let i = 0; i < 40; i++) {
      const v = sin(i * r + f + sin(j * 0.21) * 2.8) + cos(j * r * 0.87 + sin(i * 0.28));
      const w = 0.35 + abs(v) * 1.32;
      rect(v > 0 ? ink : spot, 2.5 * i + (2.5 - w) / 2, 2.5 * j + (2.5 - w) / 2, w, w);
    }
}

export const ABSTRACT = [
  [
    'צורות',
    [
      ['mobile', 'איזון תלוי', 'bottom', 'suezone', mobile, 'fit'],
      ['bau', 'סדנת צורות', 'center', 'heebo', bau, 'fit'],
      ['suprematist', 'מניפסט', 'top', 'karantina', suprematist],
      ['plates', 'שקיפויות', 'center', 'bellefair', plates, 'fit'],
      ['register', 'היסט', 'bottom', 'assistant', register],
      ['rhythm', 'מקצב', 'label', 'secularone', rhythm],
      ['joints', 'חלוקת צבע', 'band', 'miriamlibre', joints],
      ['fold', 'קפלי צבע', 'center', 'david-libre', fold, 'fit'],
    ],
  ],
  [
    'אופ־ארט',
    [
      ['lens', 'עדשה', 'top', 'rubiklines', lens],
      ['moire', 'מוארה', 'bottom', 'heebo', moire, 'fit'],
      ['ribbon', 'סרט גל', 'center', 'noto-serif-hebrew', ribbon],
      ['phantom', 'רשתות מסתובבות', 'plaque', 'secularone', phantom],
      ['split', 'אחרי הדימוי', 'bottom', 'karantina', split, 'fit'],
      ['echo', 'הד משושה', 'center', 'miriamlibre', echo, 'fit'],
      ['rails', 'מסילות', 'band', 'assistant', rails],
      ['cymatics', 'תהודה', 'frame', 'frank-ruhl-libre', cymatics, 'fit'],
    ],
  ],
  [
    'הפשטה',
    [
      ['meshfield', 'ענני צבע', 'poster', 'gveretlevin', meshfield],
      ['packing', 'צפיפות', 'center', 'fredoka', packing, 'fit'],
      ['subdivision', 'חלוקה רקורסיבית', 'label', 'heebo', subdivision],
      ['harmonograph', 'הרמונוגרף', 'night', 'bellefair', harmonograph, 'fit'],
      ['fragmented', 'צנטריפוגה', 'bottom', 'suezone', fragmented],
      ['islets', 'כתמי דיו', 'top', 'amaticsc', islets],
      ['field', 'זרמי חלקיקים', 'bottom', 'solitreo', field],
      ['halftone', 'רסטר', 'label', 'assistant', halftone],
    ],
  ],
];
