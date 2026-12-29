// The studio uses the reader's closed hardcover geometry, without the shelf or its room lighting.
import * as THREE from 'three';
import { BookModel } from './book3d.js';
import { applyShelfDirection } from './he-spine.js';
import { jacketSize, paintJacket } from './jacket.js';
import { clamp } from './anim.js';

const TAU = 2 * Math.PI;
const surfaces = ['front', 'back', 'spine'];
const canvasFor = () => document.createElement('canvas');

function prints(book, look, height) {
  const sheets = {};
  for (const side of surfaces) {
    const c = (sheets[side] = canvasFor());
    paintJacket(c, book, look, side, height);
    if (side === 'spine') continue;
    // Fold at the board's hinge. This overlay never touches the flat artwork.
    const x = c.getContext('2d');
    const right = (side === 'front') === book.rtl;
    const a = right ? c.width : 0;
    const g = x.createLinearGradient(a, 0, a + (right ? -1 : 1) * height * 0.041, 0);
    for (const [at, tone] of [
      [0, '#0002'],
      [0.18, '#fff2'],
      [0.44, '#0000'],
      [0.6, '#0003'],
      [0.78, '#fff2'],
      [1, '#fff0'],
    ]) {
      g.addColorStop(at, tone);
    }
    x.fillStyle = g;
    x.fillRect(0, 0, c.width, c.height);
  }
  return sheets;
}

// The shelf mesh has texture coordinates in units of 128 leaves, including the curved fore-edge.
function paper() {
  const c = canvasFor();
  c.width = 64;
  c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#fff9e9';
  x.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 4) {
    x.fillStyle = y % 32 ? 'rgba(98,74,43,' + (0.24 + 0.14 * Math.sin(y)) + ')' : '#967e58aa';
    x.fillRect(0, y, 64, y % 32 ? 1 : 2);
  }
  return c;
}

function softShadow() {
  const c = canvasFor();
  c.width = c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < 34; i++) {
    const t = i / 34;
    x.fillStyle = 'rgba(53,38,19,' + (0.007 + 0.013 * t) + ')';
    x.beginPath();
    x.ellipse(128, 128, 127 - t * 40, 127 - t * 95, 0, 0, TAU);
    x.fill();
  }
  return c;
}

function webGL(canvas, context) {
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 350);
  const pivot = new THREE.Group();
  scene.add(pivot, new THREE.HemisphereLight(0xfffefa, 0xfff1de, 1.8));
  function light(x, y, z, intensity, color) {
    const lamp = new THREE.DirectionalLight(color, intensity);
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  light(-5, 6, 7, 1.65, 0xfffaf3);
  light(6, 2, 3, 0.65, 0xe6efff);
  light(0, 6, -5, 0.85, 0xfff8ed);
  function map(c) {
    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  const edges = map(paper());
  edges.wrapS = edges.wrapT = THREE.RepeatWrapping;
  const mats = {
    edge: new THREE.MeshLambertMaterial({ map: edges }),
    cloth: new THREE.MeshLambertMaterial(),
    endpaper: new THREE.MeshLambertMaterial({ color: 0xf6ecd7 }),
    headband: new THREE.MeshLambertMaterial({ color: 0xc19b68 }),
  };
  const boards = { front: 'cover', back: 'back', spine: 'spine' };
  for (const key of Object.values(boards)) {
    mats[key] = new THREE.MeshPhongMaterial({ specular: 0x171616, shininess: 27 });
  }
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: map(softShadow()), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  pivot.add(shadow);
  let model;
  function update(book, sheets, d) {
    for (const side of surfaces) {
      const mat = mats[boards[side]];
      mat.map?.dispose();
      mat.map = map(sheets[side]);
    }
    const swatch = sheets.spine.getContext('2d').getImageData(1, Math.floor(sheets.spine.height * 0.4), 1, 1).data;
    mats.cloth.color.setRGB(swatch[0] / 255, swatch[1] / 255, swatch[2] / 255, THREE.SRGBColorSpace);
    if (!model || d.pages !== model.d.pages || d.Wc !== model.d.Wc || d.T !== model.d.T) {
      if (model) {
        pivot.remove(model.group);
        model.dispose();
      }
      model = new BookModel(d, mats);
      model.group.position.z = -d.tp / 2;
      pivot.add(model.group);
      shadow.scale.set(d.closedW * 1.55, d.T + d.closedW * 0.32, 1);
      shadow.position.y = -d.Hc / 2 - 0.025;
    }
    applyShelfDirection({ model, d, meta: book });
  }

  function draw(w, h, yaw, pitch) {
    const d = model.d;
    const reach = Math.hypot(d.closedW, d.T);
    // Fit the full orbit, rather than zooming when a narrow edge passes the camera.
    const fit = Math.max((reach * h) / w, d.Hc * Math.cos(pitch) + reach * Math.abs(Math.sin(pitch)));
    const distance = (fit * 0.535) / Math.tan((camera.fov * Math.PI) / 360) + Math.max(reach, d.Hc * 0.5) * 0.49;
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = distance;
    camera.updateProjectionMatrix();
    pivot.rotation.set(pitch, yaw, 0, 'XYZ');
    shadow.material.opacity = clamp(pitch * 6, 0, 1);
    renderer.render(scene, camera);
  }
  return { update, draw };
}

// Orthographic projection for browsers without a WebGL2 context. The same three
// canvases wrap a solid with the same dimensions, including the exposed paper.
function software(canvas) {
  const x = canvas.getContext('2d');
  const pages = paper();
  let sheets, d, rtl;
  return {
    update(book, art, dims) {
      sheets = art;
      d = dims;
      rtl = book.rtl;
    },
    draw(w, h, yaw, pitch) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      x.clearRect(0, 0, w, h);
      const a = d.closedW / 2,
        b = d.Hc / 2,
        t = d.T / 2;
      const reach = Math.hypot(a, t);
      const scale = 0.43 * Math.min(w / reach, h / (b * Math.cos(pitch) + reach * Math.abs(Math.sin(pitch))));
      const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, 0));
      const point = (i, j, k) => new THREE.Vector3(i * a, j * b, k * t).applyMatrix4(matrix);
      function face(img, top, right, bottom) {
        const u = right.sub(top),
          v = bottom.sub(top);
        if (u.x * v.y - u.y * v.x >= -1e-5) return;
        x.save();
        x.setTransform(u.x * scale, -u.y * scale, v.x * scale, -v.y * scale, w / 2 + top.x * scale, h / 2 - top.y * scale);
        if (img === pages) {
          x.fillStyle = '#896f50';
          x.fillRect(0, 0, 1, 1);
          x.drawImage(img, 0.015, 0.065, 0.97, 0.87);
        } else x.drawImage(img, 0, 0, 1, 1);
        x.fillStyle = 'rgba(0,0,0,' + 0.26 * (1 - Math.abs(u.clone().cross(v).normalize().z)) + ')';
        x.fillRect(0, 0, 1, 1);
        x.restore();
      }
      for (const s of [1, -1]) {
        face(s > 0 ? sheets.front : sheets.back, point(-s, 1, s), point(s, 1, s), point(-s, -1, s));
        face(s > 0 === rtl ? sheets.spine : pages, point(s, 1, s), point(s, 1, -s), point(s, -1, s));
        face(pages, point(-1, s, -s), point(1, s, -s), point(-1, s, s));
      }
    },
  };
}

export function createPreview(canvas, toggle, reset) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  const view = context ? webGL(canvas, context) : software(canvas);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let book, look, drag, frame, then, yaw, pitch, visible, dirty;
  let playing = !motion.matches,
    onscreen = true;
  const direction = () => (book.rtl ? -1 : 1);
  function request() {
    if (!frame && visible && onscreen && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function paint(height) {
    const { d } = jacketSize(book, 'wrap', height);
    view.update(book, prints(book, look, height), d);
    dirty = false;
  }
  function tick(now) {
    frame = 0;
    if (!visible || !onscreen || document.hidden) return;
    if (dirty) paint(1320);
    if (playing && then) yaw += (direction() * Math.min(100, now - then) * TAU) / 14000;
    then = now;
    const density = Math.min(2, Math.max(1.4, window.devicePixelRatio));
    const w = Math.round(canvas.clientWidth * density),
      h = Math.round(canvas.clientHeight * density);
    if (w && h) view.draw(w, h, yaw, pitch);
    if (playing) request();
  }
  function play(on) {
    playing = on;
    then = 0;
    toggle.setAttribute('aria-pressed', String(on));
    toggle.querySelector('span').textContent = on ? 'עצירה' : 'סיבוב';
    toggle.title = on ? 'עצירת הסיבוב' : 'סיבוב אוטומטי ב־360°';
    request();
  }
  function home() {
    yaw = direction() * 0.54;
    pitch = 0.19;
    request();
  }
  toggle.onclick = () => play(!playing);
  reset.onclick = () => {
    play(false);
    home();
  };
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch };
    play(false);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== drag?.id) return;
    yaw = drag.yaw + ((e.clientX - drag.x) * TAU) / Math.max(300, canvas.clientWidth);
    pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.007, -0.84, 0.84);
    request();
  };
  canvas.onlostpointercapture = () => {
    drag = null;
  };
  canvas.onkeydown = (e) => {
    if (e.key === ' ') play(!playing);
    else if (e.key === 'Home') reset.click();
    else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      play(false);
      if (e.key === 'ArrowLeft') yaw -= Math.PI / 12;
      if (e.key === 'ArrowRight') yaw += Math.PI / 12;
      if (e.key === 'ArrowUp') pitch = Math.max(-0.84, pitch - 0.1);
      if (e.key === 'ArrowDown') pitch = Math.min(0.84, pitch + 0.1);
    } else return;
    e.preventDefault();
  };
  motion.addEventListener('change', () => {
    if (motion.matches) play(false);
  });
  document.addEventListener('visibilitychange', () => {
    then = 0;
    request();
  });
  new ResizeObserver(request).observe(canvas);
  new IntersectionObserver(([entry]) => {
    onscreen = entry.isIntersecting;
    then = 0;
    request();
  }).observe(canvas);
  canvas.addEventListener('webglcontextrestored', () => {
    dirty = true;
    request();
  });

  return {
    update(meta, design) {
      const turn = book && book.rtl !== meta.rtl;
      book = meta;
      look = design;
      if (turn) yaw *= -1;
      if (!visible) {
        visible = true;
        if (yaw === undefined) home();
        play(playing);
      }
      dirty = true;
      request();
    },
    hide() {
      visible = false;
      drag = null;
      cancelAnimationFrame(frame);
      frame = 0;
    },
    snapshot(out, width, height) {
      out.width = width;
      out.height = height;
      paint(height);
      view.draw(width, height, yaw, pitch);
      out.getContext('2d').drawImage(canvas, 0, 0);
      dirty = true;
      request();
    },
  };
}
