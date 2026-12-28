// Cut paper, tiles, thread, porcelain and ornamental book arts.
const { PI, sin, cos } = Math;
const tau = 2 * PI;

function kilim({ ink, paper, spot, gold, rand, pick, rect, line, place, poly, ctx }) {
  rect(ink, 0, 0, 100, 100);
  const d = pick([14, 18, 22, 25]);
  for (let i = -1; i <= 100 / d + 1; i++)
    for (let j = -1; j <= 100 / d + 1; j++) {
      place(i * d, j * d, 0, d / 24, () => {
        const c = pick([spot, spot, gold, paper]);
        for (let r = 11; r > 0; r -= 2) {
          const color = r === 11 ? c : r === 7 ? gold : r === 3 ? paper : ink;
          for (let y = -r; y <= r; y += 2) {
            const w = r - Math.abs(y);
            rect(color, -w, y - 1, w * 2, 2.12);
          }
        }
        for (const s of [-1, 1])
          line(paper, 0.7, [
            [6 * s, 10],
            [6 * s, 6],
            [10 * s, 6],
          ]);
      });
    }
  for (let i = 0; i < 100; i += 0.48) {
    ctx.globalAlpha = 0.17;
    rect(paper, 0, i, 101, 0.13);
  }
}

function repair({ paper, ink, spot, gold, rand, points, polar, oval, ring, line, place, clip, gradient, path }) {
  const bowl = oval(gradient([paper, spot, ink], 2, 8, 88, 90), 50, 50, 45);
  ring(gold, 50, 50, 43, 0.5);
  ring(ink, 50, 50, 35, 3);
  oval(paper, 50, 50, 33);
  clip(bowl, () => {
    for (let i = 0; i < 60; i++) place(50, 50, (tau * i) / 60, 1, () => oval(paper, 0, -39, 1.1, 2.9));
    for (let j = 0; j < 7; j++) path(spot, `M12 ${49 + 3 * j} Q35 ${18 + 3 * j} 46 ${43 + 3 * j} T92 ${33 + 3 * j}`, 1.25);
    const start = [rand(30, 68), rand(33, 68)];
    const crack = (x, y, a, l, fork) => {
      const route = [[x, y]];
      for (let j = 0; j < l; j++) {
        const t = a + rand(-0.78, 0.78);
        x += cos(t) * 3.5;
        y += sin(t) * 3.5;
        route.push([x, y]);
        if (fork && j === 6) crack(x, y, a + rand(0.54, 1.5), 13, false);
      }
      line(ink, fork ? 2.3 : 1.2, route);
      line(gold, fork ? 1.65 : 0.72, route);
    };
    for (let i = 0; i < 4; i++) crack(...start, (i * PI) / 2 + rand(-0.5, 0.5), 26, true);
  });
}

function urn({ ink, paper, gold, spot, rand, rect, path, oval, place, clip, line }) {
  const d = rand(12, 30);
  oval(ink, 50, 90, 39, 4);
  const jar = path(spot, `M32 8H68Q${d + 30} 22 73 36 C91 53 83 77 65 87V90H35V87 C17 77 9 53 27 36 Q${70 - d} 22 32 8`);
  clip(jar, () => {
    for (const h of [12, 18, 30, 34, 38, 74, 78, 85]) rect(h % 4 ? paper : gold, 0, h, 100, 1.7);
    for (let i = 0; i < 8; i++)
      place(12 + i * 11, 56, rand(0, 1), 1, () => {
        for (let k = 0; k < 6; k++) place(0, 0, (k * PI) / 3, 1, () => oval(paper, 0, -5, 1.4, 3.3));
        oval(gold, 0, 0, 2.5);
      });
    for (let i = 0; i < 13; i++) path(paper, `M${5 + 8 * i} 72q-4 -7 4 -9 q6 7 0 9`, 0.7);
    for (let i = 0; i < 12; i++) oval(gold, i * 8, 44, 2);
  });
  oval(ink, 50, 8, 18, 2.5);
}

function stitch({ paper, ink, gold, spot, pick, rand, path, line, place, fade, rect }) {
  // A little sampler. Each occupied square is sewn in both directions.
  const flower = [
    '    rr rr    ',
    '  rrgggggrr  ',
    ' rgggrrrgggr ',
    ' rgrr   rrgr ',
    '  rrggrr rr  ',
    ' rrgrg grgrr ',
    ' rrg rrrg rr ',
    '  r grr g r  ',
    '   rrgggrr   ',
    '     rrr     ',
    ' i    i    i ',
    ' iii  i  iii ',
    '  iii i iii  ',
    '    iiiii    ',
    '      i      ',
    '    i i i    ',
    '     iii     ',
  ];
  for (let i = 1; i < 100; i += 2.5)
    fade(0.09, () => {
      rect(ink, i, 0, 0.24, 100);
      rect(ink, 0, i, 100, 0.24);
    });
  const reversed = pick([true, false]);
  const sew = (x, y, c) => {
    const r = rand(1.81, 2.1);
    line(c, 1.5, [
      [x - r, y - r],
      [x + r, y + r],
    ]);
    line(c, 1.5, [
      [x - r, y + r],
      [x + r, y - r],
    ]);
    fade(0.23, () =>
      line(paper, 0.32, [
        [x - r, y + r - 0.4],
        [x + r, y - r - 0.4],
      ]),
    );
  };
  flower.forEach((row, y) =>
    [...row].forEach((k, x) => {
      if (k !== ' ') sew(20 + x * 5, 9 + y * 5, k === 'i' ? ink : (k === 'r') !== reversed ? spot : gold);
    }),
  );
  for (let i = 0; i < 17; i++) for (const x of [6, 94]) sew(x + (i % 2 ? 0 : 2), 9 + i * 5, i % 3 ? ink : spot);
}

function lily({ paper, ink, gold, spot, rand, path, oval, line, place, ctx, rect }) {
  const bend = rand(-10, 10);
  oval(gold, 50, 38, 34);
  oval(ink, 50, 38, 32);
  for (let j = 0; j < 36; j++)
    place(50, 38, (j * PI) / 18, 1, () =>
      line(gold, 0.3, [
        [0, -18],
        [0, -31],
      ]),
    );
  for (const s of [-1, 1])
    place(50, 0, 0, 1, () => {
      ctx.scale(s, 1);
      path(gold, 'M0 96C-40 96 -51 45 -35 41 C-16 34 -26 74 -11 71 Q-36 75 -36 45 C-45 60 -28 91 0 88Z');
      path(spot, 'M0 91 Q-26 75 -21 57 Q-1 71 0 91');
      path(paper, 'M0 92 Q-15 76 -19 63', 0.6);
      path(gold, 'M0 93 Q-22 96 -39 88 Q-24 99 0 96Z');
      for (let k = 0; k < 6; k++) oval(paper, -43, 16 + k * 9, 0.8);
    });
  path(paper, `M50 90Q${50 + bend} 70 50 35`, 1.2);
  for (let i = -3; i <= 3; i++)
    place(50, 52, i * 0.41, 1 - Math.abs(i) * 0.12, () => {
      path(i % 2 ? spot : paper, 'M0 0 Q-18 -12 0 -37 Q18 -12 0 0');
      path(gold, 'M0 -1Q-3 -15 0 -29', 0.8);
    });
  oval(gold, 50, 52, 4);
}

function tiles({ paper, ink, spot, gold, rand, pick, rect, path, oval, line, place, ring }) {
  const d = 100 / pick([3, 4, 5]),
    petal = rand(3, 7);
  for (let i = 0; i < 100 / d; i++)
    for (let j = 0; j < 100 / d; j++) {
      place((i + 0.5) * d, (j + 0.5) * d, 0, d / 32, () => {
        rect(spot, -16, -16, 32, 32);
        rect(paper, -15.5, -15.5, 31, 31);
        for (let q = 0; q < 4; q++)
          place(0, 0, (q * PI) / 2, 1, () => {
            path(spot, `M0 0Q${petal} -8 0 -15Q${-petal} -8 0 0`);
            path(ink, 'M15 15H2Q3 11 8 11Q6 5 11 8Q12 2 15 2Z');
            oval(gold, 12, 12, 2);
            oval(spot, 6, 6, 2.6, 1.3, PI / 4);
          });
        oval(gold, 0, 0, 4);
        ring(ink, 0, 0, 4, 0.6);
      });
    }
}

function plume({ paper, ink, spot, gold, rand, oval, line, place, path, points, polar }) {
  const n = Math.floor(rand(10, 16));
  for (let j = 0; j < 3; j++)
    for (let i = -n; i <= n; i++)
      place(50, 79, (i * 1.9) / n, 1 - j * 0.19, () => {
        const t = rand(0.92, 1.06);
        line(gold, 0.5, [
          [0, 0],
          [0, -64 * t],
        ]);
        oval([spot, gold, paper][j], 0, -58 * t, 7.1, 17);
        oval(ink, 0, -62 * t, 5, 6);
        oval(gold, 0, -62 * t, 3, 4);
        oval(spot, 0, -62 * t, 1.9, 2.5);
      });
  path(ink, 'M44 94Q26 68 49 48Q47 24 61 33Q66 38 55 41Q56 53 64 65Q72 83 56 94Z');
  path(spot, 'M48 91 Q35 70 52 49Q56 69 64 72Q67 85 49 91');
  oval(paper, 57, 35, 1.7);
  path(gold, 'M61 35L69 39L61 39Z');
  for (let i = -1; i <= 1; i++) {
    line(ink, 0.7, [
      [54, 34],
      [53 + i * 4, 24],
    ]);
    oval(ink, 53 + i * 4, 24, 1.8);
  }
}

function theatre({ ink, spot, paper, gold, rand, rect, oval, place, path, poly, line, stars, ctx }) {
  stars(40, 60);
  oval(gold, rand(36, 64), 47, 27);
  for (const s of [-1, 1])
    place(50, 0, 0, 1, () => {
      ctx.scale(s, 1);
      path(spot, 'M-51 0 H0 Q-5 28 -38 48 Q-25 54 -19 103H-51Z');
      for (let j = 0; j < 4; j++) {
        path(ink, `M${-49 + 11 * j} 0 Q${-39 + j * 6} 29 -40 48 Q${-37 + j * 4} 55 ${-49 + j * 8} 101`, 1.35);
      }
      path(gold, 'M-50 42 Q-36 44 -30 48 Q-45 51 -50 49Z');
    });
  rect(ink, 0, 85, 100, 20);
  place(45, 67, 0, 1, () => {
    path(
      ink,
      'M-16 15 Q-38 8 -21 -15 Q-27 4 -10 -2 L8 -6 L13 -20 L17 -14 L23 -22 L23 -12 L30 -9 L18 -5 L12 11 L15 21 H11 L5 8 L-5 12 L-9 22 H-14 L-11 15Z',
    );
    oval(paper, 20, -12, 0.9);
    path(paper, 'M-21 -15 Q-28 -8 -25 -2 L-23 -6 L-21 -4Z');
  });
  line(gold, 1.4, [
    [3, 90],
    [97, 90],
  ]);
}

export const crafts = [
  ['kilim', 'קילים', 'label', 'suezone', kilim],
  ['repair', 'קינצוגי', 'center', 'bellefair', repair, 'fit'],
  ['urn', 'כד מצויר', 'center', 'david-libre', urn, 'fit'],
  ['stitch', 'רקמת צלבים', 'center', 'fredoka', stitch, 'fit'],
  ['lily', 'אר נובו', 'frame', 'frank-ruhl-libre', lily, 'fit'],
  ['tiles', 'אריחי פורצלן', 'plaque', 'secularone', tiles],
  ['plume', 'מניפת טווס', 'bottom', 'noto-serif-hebrew', plume, 'fit'],
  ['theatre', 'תיאטרון צלליות', 'poster', 'karantina', theatre],
];
