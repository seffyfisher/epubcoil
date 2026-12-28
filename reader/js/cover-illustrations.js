// Vector plates. A plate is 100 units across and clipped to the space left by the
// typesetter. Only the supplied random stream is used, including for small details.
const tau = 2 * Math.PI;
const { sin, cos, PI } = Math;

export function illustrate(ctx, width, height, inks, random, style) {
  const [paper, ink, red, gold] = inks;
  const h = height / width * 100;
  ctx.scale(width / 100, width / 100);
  const between = (a, b) => a + random() * (b - a);
  const pick = list => list[Math.floor(random() * list.length)];
  function rect(c, x, y, w, d) {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, d);
  }
  function oval(c, x, y, a, b = a, angle = 0) {
    ctx.beginPath();
    ctx.ellipse(x, y, a, b, angle, 0, tau);
    ctx.fillStyle = c;
    ctx.fill();
  }
  function line(c, size, coords) {
    ctx.beginPath();
    for (const [x, y] of coords) ctx.lineTo(x, y);
    if (!size) {
      ctx.fillStyle = c;
      ctx.fill();
    } else {
      ctx.lineWidth = size;
      ctx.strokeStyle = c;
      ctx.stroke();
    }
  }
  function path(c, d, stroke = 0) {
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.strokeStyle = c;
      ctx.stroke(new Path2D(d));
    } else {
      ctx.fillStyle = c;
      ctx.fill(new Path2D(d));
    }
  }
  function place(x, y, angle, scale, draw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    draw();
    ctx.restore();
  }
  const centre = draw => place(50, h / 2, 0, Math.min(1, h / 100), draw);
  function stars(n, bottom = h) {
    for (let i = 0; i < n; i++) {
      const x = random() * 100, y = random() * bottom, s = between(0.14, 0.57);
      oval(paper, x, y, s);
      if (i % 9 === 0) {
        rect(paper, x - 2, y - 0.14, 4, 0.28);
        rect(paper, x - 0.14, y - 2, 0.28, 4);
      }
    }
  }
  function flight(x, y) {
    for (let i = 0; i < 5; i++) place(x + i * 6, y + between(-5, 5), between(-0.35, 0.35), between(0.4, 1),
      () => path(ink, 'M-4 -2 Q-2 -2 0 0 Q2 -3 4 -2 Q1 -1 0 1 Q-2 -1 -4 -2'));
  }
  function ridge(c, base, amp, jagged = 0) {
    const a = between(0, tau), b = between(0, tau);
    const pts = [[-1, h]];
    for (let i = -1; i <= 101; i++) {
      pts.push([i, h * (base + amp * (sin(i * 0.05 + a) + 0.48 * cos(i * 0.091 + b))) + between(-jagged, jagged)]);
    }
    line(c, 0, [...pts, [101, h]]);
  }
  function water(y, c, reflection) {
    rect(c, 0, y, 100, h - y);
    for (let i = 0; i < 140; i++) {
      const t = random(), x = random() * 100;
      const shine = Math.abs(x - reflection) < 18 - 14 * t;
      rect(shine ? gold : pick([red, paper]), x, y + (h - y) * t, between(0.4, 8), between(0.15, shine ? 1 : 0.45));
    }
  }

  switch (style) {
    case 'balance':
      centre(() => {
        const d = between(-10, 10);
        place(0, 0, between(-0.45, 0.45), 1, () => {
          oval(red, d, -17, 23);
          rect(ink, -44, 7, 88, 3);
          line(ink, 0, [[d, 10], [d - 24, 37], [d + 24, 37]]);
          oval(gold, -32, -0.5, 7.5);
          for (let i = 0; i < 7; i++) rect(ink, 20 + i * 3, -23, 1.5, 30);
        });
      });
      break;
    case 'dots': {
      const d = pick([3, 4, 5]), phase = random() * tau;
      for (let y = 0; y < h + d; y += d) for (let x = 0; x < 104; x += d) {
        const f = sin(0.12 * x + phase + 2 * sin(0.09 * y)) * cos(y * 0.08 + phase);
        oval(f > 0 ? red : ink, x, y, d * (0.06 + Math.abs(f) * 0.6));
      }
      break;
    }
    case 'shards': {
      const a = between(22, 78), b = h * between(0.3, 0.7);
      rect(red, 0, 0, 100, h);
      const n = 9 + Math.floor(random() * 9);
      for (let i = 0; i < n; i++) {
        const t = tau * i / n, r = 2 * (h + 100);
        line(inks[i % 4], 0, [[a, b], [a + r * cos(t), b + r * sin(t)], [a + r * cos(t + tau / n), b + r * sin(t + tau / n)]]);
        line(inks[(i + 1) % 4], 0, [[a, b], [a + r * cos(t), b + r * sin(t)], [a + 55 * cos(t + 2 / n), b + h * 0.4 * sin(t + 2 / n)]]);
      }
      break;
    }
    case 'weave': {
      const d = between(11, 18);
      rect(ink, 0, 0, 100, h);
      for (let i = 0; i < 100 / d; i++) for (let j = 0; j < h / d; j++) {
        const x = i * d, y = j * d;
        const horizontal = i % 2 === j % 2;
        const c = horizontal ? (i % 2 ? gold : paper) : red;
        for (let k = 1; k <= 5; k++) {
          const a = k * d / 6;
          if (horizontal) rect(c, x - 0.1, y + a, d + 0.2, d / 10);
          else rect(c, x + a, y - 0.1, d / 10, d + 0.2);
        }
      }
      break;
    }

    case 'summits':
      oval(gold, between(18, 82), 0.28 * h, Math.min(h * 0.23, 19));
      ridge(red, 0.41, 0.13, 1.4);
      ridge(gold, 0.59, 0.12, 1);
      ridge(ink, 0.74, 0.12, 1.1);
      flight(30, h * 0.12);
      break;
    case 'tide': {
      const sun = between(23, 72);
      oval(red, sun, h * 0.43, Math.min(h * 0.32, 28));
      flight(55, h * 0.19);
      water(h * 0.55, ink, sun);
      break;
    }
    case 'forest':
      oval(gold, between(20, 80), h * 0.32, 15);
      for (let row = 0; row < 3; row++) {
        const c = [red, paper, ink][row];
        const base = h * (0.62 + row * 0.2);
        rect(c, 0, base - 2, 100, h);
        for (let x = -4; x < 110; x += between(4, 10)) {
          const y = base - between(0.17, 0.51) * h;
          for (let k = 0; k < 6; k++) {
            const b = y + (base - y) * k / 7;
            line(c, 0, [[x, b], [x - 2 - k, b + (base - y) / 3], [x + 2 + k, b + (base - y) / 3]]);
          }
        }
      }
      break;
    case 'dunes': {
      stars(54, h * 0.54);
      const moon = between(21, 80);
      oval(paper, moon, h * 0.25, 10);
      oval(ink, moon + 4, h * 0.25 - 4, 10);
      ridge(red, 0.54, 0.15);
      ridge(gold, 0.7, 0.14);
      ridge(paper, 0.91, 0.11);
      break;
    }
    case 'city':
      stars(28, h / 2);
      oval(gold, between(20, 80), h * 0.3, Math.min(23, h * 0.24));
      for (const c of [red, ink]) for (let x = -3; x < 100;) {
        const y = h * (between(0.14, 0.57) + (c === ink ? 0.29 : 0));
        const w = between(7, 18);
        rect(c, x, y, w + 0.25, h);
        rect(c, x + w / 3, y - 3, w / 3, 4);
        if (random() < 0.28) rect(c, x + w / 2, y - 10, 0.4, 9);
        for (let j = y + 3; j < h; j += 4.8) for (let k = x + 1.7; k < x + w - 2; k += 3.4) {
          if (random() > 0.54) rect(pick([gold, paper]), k, j, 1.2, 2.4);
        }
        x += w;
      }
      break;
    case 'sunrise': {
      const x = between(24, 76), horizon = h * 0.78;
      for (let a = PI; a < tau; a += PI / 15) {
        const r = h + 120;
        line(red, 0, [[x, horizon], [x + r * cos(a), horizon + r * sin(a)], [x + r * cos(a + 0.1), horizon + r * sin(a + 0.1)]]);
      }
      oval(gold, x, horizon, 32);
      ridge(ink, 0.81, 0.08);
      break;
    }
    case 'saturn':
      stars(96);
      centre(() => place(0, 0, between(-0.65, 0.3), 1, () => {
        const r = between(20, 33);
        oval(red, 0, 0, r);
        ctx.save();
        ctx.clip();
        for (let i = -r; i < r; i += 4) rect(gold, -r, i, 2 * r, between(0.2, 2.6));
        ctx.restore();
        for (const s of [1, 1.1, 1.17]) {
          ctx.beginPath();
          ctx.ellipse(0, 0, 41 * s, 9 * s, 0, -0.82, PI + 0.82);
          ctx.strokeStyle = paper;
          ctx.lineWidth = s === 1 ? 1.7 : 0.44;
          ctx.stroke();
        }
        oval(paper, -27, -32, 4);
      }));
      break;
    case 'beacon': {
      stars(52);
      const x = between(54, 78), y = h * 0.28;
      line(gold, 0, [[x, y], [0, y - 16], [0, y + 8]]);
      rect(paper, x - 4, y - 3, 8, 7);
      rect(red, x - 6, y + 4, 12, 2);
      line(red, 0, [[x - 6, y - 3], [x, y - 9], [x + 6, y - 3]]);
      for (let i = 0; i < 7; i++) {
        const a = y + 6 + h * 0.07 * i, b = a + h * 0.07 + 0.1, w = 3 + i * 0.6;
        line(i % 2 ? red : paper, 0, [[x-w,a],[x+w,a],[x+w+0.6,b],[x-w-0.6,b]]);
      }
      water(0.79 * h, red, x);
      line(ink, 0, [[x-23,h],[x-12,h*0.8],[x,h*0.72],[x+12,h*0.77],[100,h*0.61],[100,h]]);
      break;
    }

    case 'sprig':
      centre(() => place(0, 0, between(-0.35, 0.35), 1, () => {
        path(ink, 'M -14 46 Q 2 2 14 -41', 1.3);
        for (let i = 0; i < 9; i++) {
          const side = i % 2 ? -1 : 1, y = 32 - i * 8;
          place(-y / 3, y, side * between(-0.92, -0.2), between(0.75, 1.1), () => {
            ctx.scale(side, 1);
            path(i % 3 ? ink : gold, 'M0 0 Q15 -17 34 -2 Q16 11 0 0');
            path(paper, 'M2 -0.4 Q15 -3 30 -2', 0.45);
            oval(red, 4, -9, between(2, 5));
          });
        }
        oval(red, 14, -40, 6);
      }));
      break;
    case 'blossom':
      for (let i = 0; i < 8; i++) {
        const x = 8 + i * 12, y = (i % 2 ? 0.56 : 0.23) * h + between(-8, 8);
        path(paper, `M${x} ${y} Q${x - 12} ${y + 24} ${x + 4} ${h}`, 0.7);
        oval(gold, x - 10, y + 26, 9, 3, 0.65);
        place(x, y, random() * tau, between(0.65, 1.28), () => {
          const petals = pick([5, 7, 9]);
          for (let j = 0; j < petals; j++) {
            const a = tau * j / petals;
            oval([red, paper, gold][i % 3], cos(a) * 9, sin(a) * 9, 10, 5, a);
          }
          oval(ink, 0, 0, 5);
          oval(i % 2 ? gold : paper, 0, 0, 2);
        });
      }
      break;
    case 'citrus':
      for (const [x, y, size, c] of [[20, 0.25, 1, red], [87, 0.35, 1.4, gold], [41, 0.94, 1.6, red]]) {
        place(x, y * h, random() * tau, size * between(0.8, 1.12), () => {
          oval(ink, 27, -14, 7, 18, 0.7);
          oval(c, 0, 0, 26);
          oval(paper, 0, 0, 23);
          const n = pick([7, 9, 12]);
          for (let k = 0; k < n; k++) {
            const a = k * tau / n;
            ctx.beginPath();
            ctx.moveTo(2 * cos(a), 2 * sin(a));
            ctx.arc(0, 0, 21, a - PI / n + 0.04, a + PI / n - 0.04);
            ctx.fillStyle = c;
            ctx.fill();
            if (random() > 0.5) oval(paper, cos(a) * 12, sin(a) * 12, 2, 0.65, a);
          }
        });
      }
      break;
    case 'bird':
      centre(() => {
        ctx.scale(random() > 0.5 ? 1 : -1, 1);
        oval(gold, between(-15, 19), -7, 36);
        rect(ink, -49, 33, 98, 2.5);
        rect(ink, -12, 23, 2.5, 11);
        path(ink, 'M-5 -15 Q-10 10 -43 34 Q18 38 10 -19 Z');
        oval(ink, -2, -18, 18);
        oval(paper, 3, -21, 10);
        oval(ink, 4, -23, 4);
        oval(paper, 5, -24, 1.1);
        path(red, 'M12 -30 Q52 -34 47 3 Q42 -10 12 -10 Z');
        path(ink, 'M37 -24 Q50 -17 47 3 Q43 -6 37 -7 Z');
        place(-14, 10, between(-1.1, -0.5), 1, () => {
          oval(red, -2, 0, 18, 9);
          for (let i = -1; i <= 1; i++) oval(paper, -8, i * 4, 8, 0.66);
        });
      });
      break;
    case 'seeds':
      centre(() => {
        const a = pick([2.398, 2.402, 2.406, 2.413]), phase = random() * tau;
        for (let j = 1; j < 550; j++) {
          const t = phase + a * j, r = 1.94 * Math.sqrt(j);
          oval(j < 38 ? gold : j % 13 < 5 ? red : paper, r * cos(t), r * sin(t), 0.05 * r + 0.25, 0.72, t);
        }
      });
      break;
    case 'cat':
      centre(() => {
        const gaze = between(-2, 2);
        oval(red, between(-17, 17), -7, 37);
        path(ink, 'M-30 -37 L-13 -21 Q0 -24 13 -21 L30 -37 L30 2 Q30 29 0 31 Q-30 29 -30 2Z');
        for (const s of [-1, 1]) {
          oval(gold, s * 13, -1, 10, 6, -0.24 * s);
          oval(ink, s * 13 + gaze, -1, between(1, 2.5), 6);
          for (let k = 0; k < 3; k++) line(ink, 0.8, [[s * 23, 10 + k * 3], [s * 47, 3 + 11 * k]]);
          path(paper, `M0 11 Q0 20 ${s * 7} 15`, 0.7);
        }
        line(red, 0, [[-4, 7], [4, 7], [0, 12]]);
      });
      break;
    case 'butterfly':
      centre(() => place(0, 0, between(-0.3, 0.3), 1, () => {
        const n = pick([4, 6, 8]);
        for (const s of [-1, 1]) place(0, 0, 0, 1, () => {
          ctx.scale(s, 1);
          path(red, 'M0 0 C42 -11 35 55 11 32 Q0 22 0 0');
          path(ink, 'M0 6 C7 -33 57 -57 43 -11 Q36 8 0 6');
          path(ink, 'M0 -8 Q2 -26 13 -30', 0.8);
          oval(ink, 13, -30, 1.6);
          for (let i = 0; i < n; i++) oval(i % 2 ? red : gold, 15 + i * 20 / n, -8 - 15 * sin(i * PI / n), 6, 1.6, -1.05 + i / n);
          oval(gold, 17, 18, 9);
          oval(ink, 17, 18, 5);
          oval(paper, 17, 18, 1.7);
        });
        oval(ink, 0, 1, 2.6, 19);
      }));
      break;
    case 'fish':
      for (let row = 0; row < 4; row++) {
        place(between(36, 64), (row + 0.5) * h / 4, between(-0.19, 0.19), Math.min(1, h / 85), () => {
          ctx.scale(row % 2 ? -1 : 1, 1);
          const c = [gold, paper, red, paper][row];
          path(c, 'M-25 0 L-40 -10 L-40 10 Z M-28 0 Q10 -20 39 0 Q10 20 -28 0');
          oval(ink, 27, 0, 2);
          for (let i = -10; i <= 15; i += 4) path(ink, `M${i} -6 q-6 6 0 12`, 0.7);
        });
      }
      break;

    case 'fan': {
      const d = pick([16, 20, 25, 33]);
      for (let j = 0; j < h / (d * 0.65) + 2; j++) for (let i = -1; i < 100 / d + 1; i++) {
        const x = d * (i + j % 2 / 2), y = j * d * 0.65;
        oval(ink, x, y, 0.7 * d);
        for (let k = 0; k <= 16; k++) {
          const a = (1 + k / 16) * PI;
          line(k % 2 ? gold : paper, d * 0.023, [[x, y], [x + 0.66 * d * cos(a), y + 0.66 * d * sin(a)]]);
        }
        oval(red, x, y, 0.2 * d);
      }
      break;
    }
    case 'maze': {
      const d = 100 / pick([5, 7, 9]);
      for (let i = 0; i < 100 / d; i++) for (let j = 0; j < h / d; j++) {
        place((i + 0.5) * d, (j + 0.5) * d, pick([0, PI / 2]), d, () => {
          for (const [size, c] of [[0.44, ink], [0.23, paper], [0.1, pick([red, gold])]]) {
            path(c, 'M-.5 0 A.5 .5 0 0 0 0 -.5 M0 .5 A.5 .5 0 0 0 .5 0', size);
          }
        });
      }
      break;
    }
    case 'op': {
      const phase = random() * tau;
      const point = (a, b) => [a + 9 * sin(b / 14 + phase), b + 10 * cos(a / 17 + phase)];
      for (let y = -16; y < h + 16; y += 8) for (let x = -16; x < 120; x += 8) {
        if ((x + y) % 16) line(x === 48 ? red : ink, 0, [point(x,y), point(x+8,y), point(x+8,y+8), point(x,y+8)]);
      }
      break;
    }
    case 'arcade': {
      const x = between(32, 68);
      for (let i = 0; i < 8; i++) {
        const c = inks[(i + 1) % 4], r = 44 - 5 * i;
        const y = h * (0.53 + 0.02 * i), cx = 50 + (x - 50) * i / 7;
        oval(c, cx, y, r, r * h / 100);
        rect(c, cx - r, y - 0.1, 2 * r, h);
      }
      for (let i = 0; i < 6; i++) rect(i % 2 ? red : ink, x - 9 - i * 5, (0.76 + i * 0.04) * h, 18 + 10 * i, 0.041 * h);
      break;
    }
    case 'contour':
      for (let i = 0; i < 6; i++) {
        const x = between(0, 100), y = between(0, h), phase = random() * tau;
        for (let r = 46; r >= 2; r -= 2) {
          const ring = [];
          for (let j = 0; j <= 96; j++) {
            const t = tau * j / 96, s = r * (0.87 + 0.13 * sin(3 * t + phase) + 0.07 * sin(t * 5 + 0.04 * r));
            ring.push([x + s * cos(t), y + s * sin(t) * 0.68]);
          }
          line(ink, 0, ring);
          line(r % 12 ? paper : gold, r % 12 ? 0.35 : 1.1, ring);
        }
        oval(red, x, y, 2);
      }
      break;
    case 'marble': {
      const phase = random() * tau, f = between(0.065, 0.14);
      for (let y = -40; y < h + 48; y += between(1, 7)) {
        const points = [[0, h + 50]];
        for (let x = 0; x <= 100; x++) points.push([x, y + 16 * sin(x * f + y * 0.04 + phase) + 8 * sin(x * 0.21 + phase) - 0.25 * x]);
        line(pick(inks), 0, [...points, [100, h + 50]]);
      }
      break;
    }
    case 'record':
      centre(() => place(0, 0, random() * tau, 1, () => {
        oval(red, 3, 3, 44);
        oval(ink, 0, 0, 44);
        for (let r = 18; r < 44; r += 1.4) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, between(1.2, 5.8));
          ctx.strokeStyle = r < 24 ? gold : paper;
          ctx.lineWidth = 0.26;
          ctx.stroke();
        }
        oval(gold, 0, 0, 15);
        rect(red, -11, -6, 22, 4);
        oval(ink, 0, 0, 2);
      }));
      break;
    case 'signal':
      for (let i = 0; i < 40; i++) {
        const a = between(0.05, 0.45) * h * sin(i / 40 * PI);
        rect(i % 9 ? (a > h / 4 ? red : paper) : gold, 2.5 * i, h / 2 - a, 1.8, a * 2 + 0.7);
      }
      break;
  }
}
