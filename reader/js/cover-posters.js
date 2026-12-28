// Ink, overprints and illustrated travel posters.
const { PI, sin, cos } = Math;
const tau = 2 * PI;

// Loosely registered translucent petals. A shared outline keeps the washes together.
function poppies({ ink, spot, gold, paper, rand, points, polar, place, oval, path, poly, fade, line }) {
  const heads = [
    [15, rand(36, 50), 16],
    [49, rand(18, 25), 20],
    [82, rand(31, 41), 18],
    [46, rand(57, 69), 13],
  ];
  for (const [x, y, r] of heads) {
    const bend = rand(-16, 16);
    path(ink, `M${x} ${y} q${bend} 28 ${-bend / 2} ${110 - y}`, 0.55);
    for (let i = 0; i < 8; i++) {
      const h = rand(18, 62);
      fade(0.12, () => oval(ink, x + bend / 3 + rand(-6, 6), y + h, rand(1, 3), rand(6, 17), rand(-0.75, 0.75)));
    }
  }
  for (const [x, y, r] of heads)
    place(x, y, rand(-1, 1), r / 20, () => {
      for (let i = 0; i < 6; i++)
        place(0, 0, (i * PI) / 3, rand(0.74, 1.12), () => {
          const shape = points(19, (_, t, a) => [10 + 10 * cos(a), 10 * sin(a)]);
          for (let j = 0; j < 5; j++)
            fade(0.22, () =>
              poly(
                i === 3 ? gold : spot,
                shape.map(([a, b]) => [a + rand(-2, 2), b + rand(-2, 2)]),
              ),
            );
        });
      for (let j = 0; j < 26; j++) {
        const point = polar(0, 0, rand(3, 6), (j * tau) / 26);
        line(ink, 0.18, [[0, 0], point]);
        oval(ink, ...point, rand(0.18, 0.6));
      }
      oval(ink, 0, 0, 3);
      ringSeeds();
      function ringSeeds() {
        for (let i = 0; i < 9; i++) oval(paper, ...polar(0, 0, 1.9, (i * tau) / 9), 0.29);
      }
    });
  for (let i = 0; i < 65; i++) fade(rand(0.1, 0.6), () => oval(i % 4 ? spot : ink, rand(0, 100), rand(27, 91), rand(0.1, 0.7)));
}

function scroll({ ink, spot, paper, rand, points, poly, path, oval, rect, gradient, fade, place }) {
  const sun = rand(17, 62);
  oval(spot, sun, 23, 11);
  for (let i = 0; i < 5; i++) {
    const a = rand(0, 6),
      b = rand(0, 6),
      y = 26 + i * 15;
    const ridge = points(111, (j) => [j - 5, y + 10 * sin(j * 0.1 + a) + 6 * sin(j * 0.24 + b) + rand(-1.4, 1.4)]);
    const slope = poly(gradient([ink, paper], 0, y - 18, 0, y + 20), [[-5, 110], ...ridge, [105, 110]]);
    fade(0.16, () => path(ink, slope, 0.5));
    if (i < 3) fade(0.6 - i * 0.2, () => rect(paper, 0, 0, 100, 110));
  }
  place(rand(55, 81), 65, 0, rand(0.86, 1.1), () => {
    rect(ink, -0.6, -29, 1.2, 40);
    for (let i = 0; i < 4; i++) {
      const w = 6 + i * 1.55,
        y = -21 + 7 * i;
      rect(ink, -w * 0.54, y, 1.08 * w, 8);
      for (let k = -1; k <= 1; k++) rect(paper, k * 2.1 - 0.45, y + 2, 0.9, 2.6);
      path(ink, `M${-w} ${y - 1} Q-3 ${y - 1} 0 ${y - 6} Q3 ${y - 1} ${w} ${y - 1} Q0 ${y + 4} ${-w} ${y - 1}`);
    }
    path(ink, 'M-48 40 Q-26 -4 -9 3 L7 5 Q14 0 33 39Z');
    for (let i = 0; i < 65; i++) oval(ink, rand(-23, 24), rand(8, 36), rand(1, 5), rand(1, 4));
  });
  for (let i = 0; i < 6; i++)
    place(15 + i * 5, rand(10, 16), rand(-0.3, 0.3), rand(0.3, 0.78), () => path(ink, 'M-4 -1Q-1 -1 0 1Q2 -2 5 -2Q2 -1 0 2Z'));
}

function bottles({ ctx, paper, ink, gold, spot, rand, rect, place, oval, path, hatch, layer }) {
  rect(ink, 0, 73, 100, 1);
  oval(gold, 67, 34, 26);
  layer(() => {
    ctx.globalCompositeOperation = 'multiply';
    for (const [x, y, s, c, i] of [
      [27, 78, 1.1, spot, 0],
      [52, 84, 0.87, gold, 1],
      [70, 86, 0.72, spot, 2],
    ]) {
      place(x, y, rand(-0.07, 0.07), s, () => {
        const top = rand(-76, -55);
        const p = path(c, `M-15 0 Q-18 -28 -15 -36 Q-14 -43 -6 -47 L-6 ${top} H6 V-47 Q14 -43 15 -36 Q18 -24 15 0 Z`);
        if (i === 1) hatch(p, ink, 0.8, 2, 0.38);
        oval(ink, 0, top, 6.2, 1.8);
        rect(ink, -6, top + 3, 12, 1);
      });
    }
  });
  oval(ink, 27, 63, 9);
  oval(paper, 27, 63, 6);
  oval(spot, 27, 63, 3);
  for (let i = 0; i < 4; i++) rect([spot, ink, gold, ink][i], 8 + i * 3.1, 91, 3, 3);
}

function brush({ ink, spot, paper, rand, points, polar, line, rect, oval, place, path, fade }) {
  const opening = rand(-0.87, 0.12);
  for (let i = 0; i < 72; i++) {
    const offset = rand(-1, 1),
      end = rand(0.8, 1);
    const arc = points(80, (_, t) => {
      const a = opening + t * end * 6.25;
      return polar(49, 49, 36 + offset * (8 - 6 * t) + sin(a * 2) * 1.6 + rand(-0.4, 0.4), a);
    });
    fade(rand(0.35, 0.9), () => line(ink, rand(0.12, 1.12), arc));
  }
  for (let i = 0; i < 48; i++) oval(ink, rand(76, 96), rand(30, 66), rand(0.1, 0.75));
  place(22, 79, rand(-0.16, 0.06), 1, () => {
    rect(spot, -6, -8, 12, 16);
    path(paper, 'M-4 -6H4V6H-4V-6M-3 -3H3M0 -6V-1M-2 4V0H2V3H0', 0.8);
  });
}

function whale({ ink, paper, spot, gold, rand, path, line, points, place, oval, rect, hatch }) {
  oval(gold, rand(19, 81), 28, 22);
  for (let j = 0; j < 12; j++) {
    const y = 40 + j * 2.6;
    line(ink, 0.36, [
      [0, y],
      [100, y],
    ]);
  }
  place(49, 51, rand(-0.47, -0.15), 1, () => {
    const body = path(
      ink,
      'M-32 1C-44 -7 -44 -19 -38 -26Q-28 -22 -29 -10Q-20 -18 -12 -13Q-21 -1 -30 2C-12 0 -7 -21 27 -15Q49 -13 43 6Q40 17 9 18Q-17 17 -32 1',
    );
    hatch(body, paper, 1.12, 2.1, 0.32);
    path(ink, 'M-26 1Q15 -13 42 1Q47 13 13 18Q-10 18 -26 1');
    path(paper, 'M-18 8Q21 19 42 4Q38 16 17 17Q-3 18 -18 8');
    path(ink, 'M8 6Q-8 23 -21 19Q-10 9 -6 3');
    oval(paper, 28, 2, 1.8);
    oval(ink, 28, 2, 0.85);
    for (let i = -2; i < 3; i++) path(ink, `M25 -14 q${i * 2} -18 ${i * 6} -14`, 0.65);
  });
  rect(ink, 0, 82, 100, 20);
  const a = rand(0, 6);
  for (let i = 0; i < 10; i++) {
    const pts = points(80, (j) => [j * 1.3, 73 + i * 3 + sin(j * 0.27 + a + i * 0.35) * 3]);
    line(ink, 3.7, pts);
    line(i % 4 ? paper : spot, 1.1, pts);
  }
}

function profile({ spot, ink, gold, paper, rand, path, oval, place, hatch, ctx }) {
  if (rand(0, 1) < 0.5) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  const d = rand(-5, 5);
  oval(gold, 35, 49, 34, 43, 0.2);
  path(ink, 'M30 106Q0 69 15 27Q24 0 61 5Q91 7 84 48Q79 93 106 97L106 106Z');
  path(spot, 'M28 23Q48 10 65 21Q86 34 66 70L81 100H25L48 79Q28 83 30 58L19 54L29 40Z');
  path(paper, 'M28 23Q49 17 50 46L49 77Q29 83 30 58L19 54L29 40Z');
  const hair = path(ink, 'M26 25Q42 -5 76 15Q93 41 75 71Q56 61 56 28Q37 36 26 25');
  hatch(hair, gold, -0.93, 2.1, 0.48);
  place(44, 41, d * 0.056, 1, () => {
    path(ink, 'M-11 1Q0 -10 12 0Q-1 9 -11 1');
    oval(paper, 0, 0, 4.1);
    oval(ink, d * 0.27, 0, 2.1);
    path(ink, 'M-13 -5Q-4 -11 9 -6', 1);
  });
  path(ink, 'M30 62L37 60L44 63Q39 70 30 62');
  oval(gold, 64, 57, 4.2);
  oval(gold, 64, 69, 4.5, 7.4);
}

function collage({ inks, spot, ink, gold, paper, rand, points, rect, place, oval, poly, path, hatch, line }) {
  const y = rand(33, 54);
  rect(spot, 0, 0, 100, 100);
  place(66, y, rand(-0.7, -0.15), 1, () => rect(gold, -25, -65, 56, 119));
  const dot = oval(paper, rand(28, 55), 42, 29);
  hatch(dot, ink, rand(-1.2, -0.2), 1.45, 0.54);
  for (let i = 0; i < 3; i++) {
    const base = 31 + i * 22;
    const edge = points(78, (_, t) => [-2 + t * 107, base + 23 * t + rand(-2.4, 2.4) + 5 * sin(t * 9 + i)]);
    line(paper, 1.8, edge);
    poly([ink, spot, paper][i], [[0, 105], ...edge, [105, 105]]);
  }
  place(28, 40, rand(0.14, 0.4), 1, () => {
    rect(paper, -14, -13, 27, 44);
    for (let i = 0; i < 14; i++) rect(ink, -11, -10 + 2.8 * i, rand(11, 21), i % 3 ? 0.45 : 1);
  });
  path(ink, 'M9 24C44 14 7 54 48 51S66 20 92 43', 1.4);
  for (let j = 0; j < 4; j++) oval(inks[j], 83, 61 + j * 6, 2.1);
}

function specimen({ paper, spot, gold, rand, path, line, oval, place, fade }) {
  for (let j = 0; j < 3; j++)
    place(45 + j * 5, 111, rand(-0.14, 0.14) + 0.56 * (j - 1), j === 1 ? 1 : 0.78, () => {
      const bend = rand(-18, 18),
        c = [spot, paper, gold][j];
      const stem = [];
      for (let i = 0; i <= 36; i++) {
        const t = i / 36,
          x = bend * t * t,
          y = -t * 102;
        stem.push([x, y]);
        if (i < 6) continue;
        const length = 2 + 21 * sin((PI * (t - 0.15)) / 0.85);
        for (const side of [-1, 1]) {
          const u = side * length * rand(0.8, 1);
          fade(rand(0.55, 1), () => path(c, `M${x} ${y} q${u * 0.36} -5 ${u} ${-length * 0.6} q${-u * 0.28} 6 ${-u} ${length * 0.6}`));
        }
      }
      line(c, 0.78, stem);
    });
  for (let i = 0; i < 75; i++) oval(paper, rand(0, 100), rand(0, 100), rand(0.04, 0.28));
}

export const prints = [
  ['wash', 'פרגים בצבעי מים', 'sky', 'david-libre', poppies],
  ['scroll', 'מגילת דיו', 'sky', 'bellefair', scroll],
  ['riso', 'ריזוגרף', 'bottom', 'secularone', bottles],
  ['sumi', 'מעגל מכחול', 'center', 'suezone', brush, 'fit'],
  ['whale', 'חיתוך עץ', 'top', 'frank-ruhl-libre', whale],
  ['profile', 'דיוקן קוביסטי', 'bottom', 'karantina', profile],
  ['torn', 'קולאז׳ קרוע', 'poster', 'miriamlibre', collage],
  ['specimen', 'הדפס שמש', 'night', 'amaticsc', specimen],
];

function balloon({ paper, ink, gold, spot, rand, path, oval, rect, line, place, clip, gradient, points, poly }) {
  rect(gradient([paper, gold]), 0, 0, 100, 100);
  for (let i = 0; i < 14; i++) {
    const x = rand(0, 100),
      y = rand(6, 68);
    oval(paper, x, y, rand(8, 22), 1.5);
    oval(paper, x - 4, y - 1, 7, 2.8);
  }
  for (let i = 0; i < 3; i++)
    poly([gold, spot, ink][i], [[0, 108], ...points(65, (j) => [j * 1.6, 80 + 9 * i + 7 * sin(j * 0.13 + i * 1.2)]), [105, 108]]);
  const mainX = rand(34, 66);
  for (const [x, y, r] of [
    [mainX > 50 ? 16 : 83, rand(36, 60), 0.34],
    [mainX, 31, 1],
  ])
    place(x, y, 0, r, () => {
      const shape = path(spot, 'M-7 34 C-10 22 -29 16 -29 -3 A29 27 0 1 1 29 -3 C29 16 10 22 7 34Z');
      clip(shape, () => {
        for (const [w, c] of [
          [22, paper],
          [14, ink],
          [6, gold],
        ])
          path(c, `M0 -32 C${-w * 1.7} -30 ${-w} 19 -2 36H2 C${w} 19 ${w * 1.7} -30 0 -32`);
        for (let i = 0; i < 6; i++) path(ink, `M${-30 + 10 * i} 6 q5 12 10 0`, 0.7);
      });
      rect(ink, -7, 32, 14, 3);
      for (const s of [-1, 1])
        line(ink, 0.65, [
          [6 * s, 34],
          [3 * s, 42],
        ]);
      rect(ink, -4, 41, 8, 5);
    });
}

function express({ ink, spot, gold, paper, rand, points, path, line, oval, rect, poly, gradient }) {
  rect(gradient([gold, spot]), 0, 0, 100, 100);
  const x = rand(22, 42);
  oval(paper, 74, 24, 21);
  for (let i = 0; i < 3; i++)
    poly(i === 1 ? gold : ink, [[0, 70], ...points(23, (j) => [j * 5, 52 + i * 7 + rand(-15, 6)]), [110, 72]]);
  rect(ink, 0, 68, 100, 40);
  for (let i = 0; i < 13; i++)
    line(i % 3 ? gold : spot, 0.8, [
      [100, 64],
      [i * 14 - 81, 107],
    ]);
  for (let i = 0; i < 11; i++) oval(ink, x + rand(-1, 4) + i * 6, 23 - i * 1.6, 3 + i * 1.35, rand(4, 9));
  rect(ink, x - 5, 20, 10, 24);
  rect(ink, x - 8, 20, 16, 4);
  poly(ink, [
    [x, 27],
    [100, 55],
    [100, 66],
    [x + 6, 85],
  ]);
  for (let i = 0; i < 16; i++) {
    const t = 1 - 0.84 ** (i + 1);
    rect(paper, x + (100 - x) * t, 38 + 19 * t, 5 * (1 - t), 14 * (1 - t));
  }
  for (let i = 0; i < 3; i++)
    poly(i === 1 ? paper : spot, [
      [x, 58 + i * 5],
      [100, 61 + i],
      [x, 62 + i * 5],
    ]);
  oval(ink, x, 53, 24, 26);
  oval(gold, x, 53, 20, 22);
  oval(ink, x, 53, 19, 21);
  oval(spot, x - 3, 53, 12);
  oval(paper, x - 5, 50, 6);
  path(ink, `M${x - 20} 69 h41 l8 15 h-61Z`);
  for (let i = -4; i <= 4; i++)
    line(gold, 1, [
      [x + i * 4, 75],
      [x + i * 6, 83],
    ]);
}

function regatta({ ink, paper, spot, gold, rand, points, gradient, rect, line, poly, oval, place }) {
  const shore = rand(18, 48);
  oval(gold, shore, 29, 18);
  poly(spot, [[0, 60], ...points(25, (j) => [j * 4.2, 53 + 3 * sin(0.34 * j) + rand(-2, 1)]), [100, 61]]);
  rect(gradient([ink, spot, ink], 0, 57, 0, 100), 0, 57, 100, 48);
  for (let i = 0; i < 130; i++) {
    const x = rand(-6, 96);
    rect(Math.abs(x - shore) < 12 ? gold : paper, x, rand(58, 100), rand(1, 12), rand(0.13, 0.36));
  }
  for (const [x, y, s] of [
    [13, 63, 0.35],
    [80, 69, 0.58],
    [rand(31, 51), 82, 1],
  ])
    place(x, y, 0, s, () => {
      line(ink, 1.3, [
        [0, 0],
        [0, -77],
      ]);
      poly(ink, [
        [-29, 0],
        [31, -2],
        [21, 6],
        [-22, 6],
      ]);
      poly(paper, [
        [-2, -72],
        [-2, -5],
        [-26, -4],
      ]);
      poly(spot, [
        [2, -67],
        [26, -10],
        [2, -6],
      ]);
      for (let i = 0; i < 5; i++)
        poly(i % 2 ? gold : ink, [
          [-2, -66 + i * 12],
          [-4 - i * 4.3, -66 + i * 12],
          [-6 - i * 4.3, -60 + i * 12],
          [-2, -60 + i * 12],
        ]);
      poly(spot, [
        [0, -77],
        [13, -74],
        [0, -70],
      ]);
      line(gold, 0.7, [
        [-21, 2],
        [19, 1],
      ]);
    });
}

function village({ ink, paper, spot, gold, rand, rect, path, line, poly, oval, gradient }) {
  rect(gradient([paper, gold]), 0, 0, 100, 100);
  oval(spot, rand(13, 37), 20, 14);
  rect(ink, 0, 37, 100, 56);
  for (let i = 0; i < 30; i++) rect(paper, rand(-3, 100), rand(37, 65), rand(4, 17), 0.2);
  for (let row = 0; row < 4; row++)
    for (let x = 64 - row * 26; x < 105;) {
      const w = rand(17, 27),
        y = 25 + 21 * row + rand(-7, 5);
      const dome = row === 0 || rand(0, 1) < 0.26;
      if (dome) {
        oval(spot, x + w * 0.35, y, w * 0.35, w * 0.46);
        line(ink, 0.62, [
          [x + w * 0.35, y - w * 0.52],
          [x + w * 0.35, y - w * 0.42],
        ]);
      }
      rect(spot, x, y, w, 35);
      rect(paper, x, y, w * 0.7, 36);
      poly(ink, [
        [x + w * 0.7, y],
        [x + w + 0.1, y + 4],
        [x + w + 0.1, y + 34],
        [x + w * 0.7, y + 32],
      ]);
      const a = x + w * 0.35;
      path(ink, `M${a - 3} ${y + 21} v-10 a3 3 0 0 1 6 0 v10Z`);
      rect(gold, x + 2, y + 3, 2, 3);
      x += w;
    }
  for (let i = 0; i < 9; i++) {
    rect(ink, 42 - i * 3, 68 + i * 4, 11 + i * 3, 4.2);
    rect(paper, 42 - i * 3, 68 + i * 4, 11 + i * 3, 1.5);
  }
}

function lido({ paper, ink, spot, gold, rand, rect, line, path, oval, place, points }) {
  const deck = rand(12, 25);
  rect(gold, 0, 0, 100, 100);
  rect(ink, 0, deck - 4, 100, 3);
  rect(spot, 0, deck, 100, 98);
  for (let y = deck + 6; y < 108; y += 7) {
    const a = rand(0, tau);
    line(
      paper,
      0.55,
      points(88, (j) => [j * 1.2, y + 1.2 * sin(j * 0.68 + a)]),
    );
  }
  for (const x of [16, 34]) {
    path(ink, `M${x} 4q-10 0 -7 16l10 38`, 4);
    path(paper, `M${x} 3q-9 0 -6 16l10 38`, 2.7);
    oval(ink, x, 4, 2);
  }
  for (let i = 0; i < 5; i++) {
    const x = 12 + i * 1.8,
      y = 25 + i * 7;
    line(ink, 2.4, [
      [x, y],
      [x + 18, y],
    ]);
    line(paper, 1.2, [
      [x, y - 1],
      [x + 18, y - 1],
    ]);
  }
  place(rand(60, 77), rand(53, 77), rand(0, PI), 1, () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      const arc = new Path2D();
      arc.arc(0, 0, 15, a, a + 0.79);
      path(i % 2 ? paper : gold, arc, 10);
    }
    oval(ink, 0, 0, 20.2, 20.2, 0, 0.5);
    oval(ink, 0, 0, 10, 10, 0, 0.5);
  });
}

function palms({ ink, paper, gold, spot, rand, rect, oval, path, place, gradient, clip }) {
  rect(gradient([spot, gold, paper]), 0, 0, 100, 100);
  const x = rand(32, 67);
  const sun = oval(paper, x, 44, 32);
  clip(sun, () => {
    for (let i = 0; i < 7; i++) rect(spot, 0, 42 + i * 5, 100, 0.5 + i * 0.45);
  });
  rect(ink, 0, 76, 100, 28);
  for (let j = 0; j < 42; j++) rect(j % 2 ? gold : spot, x + rand(-26, 22), rand(77, 100), rand(2, 13), 0.42);
  for (const [a, b, s] of [
    [20, 24, 1],
    [86, rand(17, 32), 1.3],
    [62, 62, 0.54],
  ])
    place(a, b, rand(-0.24, 0.24), s, () => {
      path(ink, 'M0 -1Q-1 36 -18 88L-8 90Q1 33 2 0Z');
      for (let i = 0; i < 11; i++)
        place(0, 0, (i * tau) / 11, rand(0.7, 1.3), () => {
          path(ink, 'M0 0Q14 -16 30 1Q13 -8 0 0');
          for (let k = 1; k < 13; k++) path(ink, `M${k * 2} ${-6 * sin((k * PI) / 15)} l4 0 3 ${3 + 5 * sin((k * PI) / 15)}Z`);
        });
    });
}

function rain({ ink, paper, spot, gold, rand, rect, oval, path, place, line, fade, gradient, glow }) {
  const lamp = rand(22, 36);
  rect(gradient([ink, spot, ink]), 0, 0, 100, 100);
  rect(glow([gold, gold + '00'], lamp, 20, 39), 0, 0, 100, 90);
  for (let i = 0; i < 360; i++) {
    const x = rand(0, 110),
      y = rand(0, 99);
    fade(rand(0.14, 0.7), () =>
      line(paper, 0.21, [
        [x, y],
        [x - 2, y + 5],
      ]),
    );
  }
  rect(ink, 0, 80, 100, 20);
  rect(ink, lamp - 1, 18, 2, 63);
  oval(paper, lamp, 16, 5.8, 7);
  path(ink, `M${lamp - 8} 11 l8 -7 8 7Z`);
  rect(ink, lamp - 5, 22, 10, 2);
  for (let i = 0; i < 100; i++) {
    const x = rand(0, 100);
    rect(Math.abs(x - lamp) < 12 ? gold : spot, x, rand(81, 100), rand(0.4, 8), rand(0.13, 0.8));
  }
  place(rand(53, 72), 81, rand(-0.07, 0.1), 1, () => {
    path(ink, 'M-5 -29Q-12 -18 -16 -8L7 -5L4 -30Z M-6 -10L-17 2H-10L-1 -6L3 3H8L2 -12Z');
    oval(ink, 0, -32, 6);
    path(ink, 'M-8 -19V-51', 1);
    path(gold, 'M-31 -35 Q-26 -58 -7 -49 Q10 -50 17 -29 Q6 -37 0 -32 Q-9 -40 -16 -34 Q-24 -40 -31 -35');
    path(paper, 'M-16 -35Q-14 -46 -7 -49 Q-2 -45 0 -33', 0.7);
  });
}

function aurora({ ink, paper, gold, spot, rand, rect, stars, points, poly, gradient, fade, line, place }) {
  stars(94);
  const a = rand(0, 6),
    b = rand(0, 6);
  for (let j = 0; j < 165; j++) {
    const x = j * 0.68,
      y = 40 + 13 * sin(x * 0.071 + a) + 5 * sin(x * 0.17 + b);
    const color = gradient([ink + '00', spot, gold], x, y - 44, x, y);
    fade(0.4 + 0.28 * sin(x * 0.35), () =>
      line(color, 1.25, [
        [x - 12, y - rand(34, 55)],
        [x, y],
      ]),
    );
  }
  for (let k = 0; k < 3; k++) {
    poly([paper, spot, ink][k], [
      [0, 102],
      ...points(81, (i) => [i * 1.3, 66 + 9 * k + 11 * sin(i * 0.11 + a + k / 3) + rand(-3, 3)]),
      [102, 102],
    ]);
  }
  place(rand(27, 74), 92, 0, 1, () => {
    poly(gold, [
      [-17, 0],
      [-8, -18],
      [9, -16],
      [17, -4],
      [1, 1],
    ]);
    poly(paper, [
      [-17, 0],
      [-8, -18],
      [1, 1],
    ]);
    poly(ink, [
      [-13, 0],
      [-8, -14],
      [-4, 0],
    ]);
    line(gold, 0.38, [
      [-24, 2],
      [-8, -19],
      [4, 2],
    ]);
  });
}

export const voyages = [
  ['balloon', 'כדור פורח', 'top', 'bellefair', balloon],
  ['express', 'רכבת קיטור', 'poster', 'karantina', express],
  ['regatta', 'משט מפרשים', 'sky', 'miriamlibre', regatta],
  ['village', 'כפר על הצוק', 'top', 'suezone', village],
  ['lido', 'בריכת קיץ', 'bottom', 'fredoka', lido],
  ['palms', 'שדרת דקלים', 'poster', 'secularone', palms],
  ['rain', 'גשם בפנס הרחוב', 'poster', 'frank-ruhl-libre', rain],
  ['aurora', 'הזוהר הצפוני', 'night', 'noto-serif-hebrew', aurora],
];
