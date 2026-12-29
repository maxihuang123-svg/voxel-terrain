import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { landscape } from './model.js';
import { generate, limits, parse, presets, size } from './terrain.js';

const $ = (id) => document.getElementById(id);
let state = parse(location.hash),
  world,
  mesh,
  renderer,
  controls,
  frame,
  notice;
const stage = $('stage'),
  view = $('view'),
  scene = new T.Scene();
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 800);
const goHome = () => {
  camera.position.set(132, 161, 205);
  controls.target.set(0, 11, 0);
  camera.zoom = 1;
  controls.update();
  resize();
};
function paint() {
  if (!renderer || frame) return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    renderer.render(scene, camera);
    $('top').setAttribute('aria-pressed', String(controls.getPolarAngle() < 0.015));
  });
}
function resize() {
  const { clientWidth: w, clientHeight: h } = view;
  if (!renderer || !w || !h) return;
  const span = Math.max(178, ((h < 500 ? 155 : 145) * w) / h);
  Object.assign(camera, {
    left: -span / 2,
    right: span / 2,
    top: (span * h) / w / 2,
    bottom: (-span * h) / w / 2,
  });
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  paint();
}
function setup() {
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    $('warning').hidden = false;
    document.querySelector('.tools').hidden = true;
    document.querySelectorAll('[data-type]:not([data-type=heightmap])').forEach((b) => (b.disabled = true));
    return;
  }
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-label', '3D landscape. Arrow keys orbit, plus and minus zoom.');
  canvas.tabIndex = 0;
  view.append(canvas);
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const sun = new T.DirectionalLight('#fff0d9', 2.45);
  sun.position.set(-65, 98, 52);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 300 });
  sun.shadow.bias = -0.00015;
  sun.shadow.normalBias = 0.09;
  const floor = new T.Mesh(new T.PlaneGeometry(440, 440), new T.ShadowMaterial({ opacity: 0.16 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -1;
  floor.receiveShadow = true;
  scene.add(sun, new T.HemisphereLight('#fffefa', '#ebded9', 1.8), floor);
  controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minZoom = 0.65;
  controls.maxZoom = 3.8;
  controls.maxPolarAngle = Math.PI * 0.47;
  controls.addEventListener('change', paint);
  goHome();
  new ResizeObserver(resize).observe(stage);
  function orbit(by = 0, pitch = 0) {
    const vector = camera.position.clone().sub(controls.target);
    const polar = new T.Spherical().setFromVector3(vector);
    polar.theta += by;
    polar.phi = Math.min(1.47, Math.max(0.001, polar.phi + pitch));
    camera.position.setFromSpherical(polar).add(controls.target);
    controls.update();
    paint();
  }
  function zoom(mult) {
    camera.zoom = Math.max(0.65, Math.min(3.8, camera.zoom * mult));
    camera.updateProjectionMatrix();
    paint();
  }
  $('top').onclick = () => orbit(0, controls.getPolarAngle() < 0.015 ? 0.92 : -2);
  $('reset').onclick = goHome;
  $('left').onclick = () => orbit(-Math.PI / 6);
  $('right').onclick = () => orbit(Math.PI / 6);
  $('in').onclick = () => zoom(1.24);
  $('out').onclick = () => zoom(1 / 1.24);
  canvas.onkeydown = (e) => {
    const action = {
      ArrowUp: () => orbit(0, -0.12),
      ArrowDown: () => orbit(0, 0.12),
      ArrowLeft: () => orbit(-0.2),
      ArrowRight: () => orbit(0.2),
      '+': () => zoom(1.15),
      '=': () => zoom(1.15),
      '-': () => zoom(0.87),
      Home: goHome,
    }[e.key];
    if (action && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      action();
    }
  };
}
function draw() {
  world = generate(state);
  if (renderer) {
    if (mesh) {
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    mesh = landscape(state, world);
    scene.add(mesh);
    paint();
    renderer.domElement.setAttribute(
      'aria-label',
      presets[state.land].name +
        ', ' +
        Math.round((world.dry / size ** 2) * 100) +
        '% land. Highest point ' +
        world.peak +
        ' blocks. Arrow keys orbit. Plus and minus zoom.',
    );
  }
  $('land-title').textContent = presets[state.land].name;
  $('seed-label').textContent = 'Seed ' + state.seed;
  $('seed').value = state.seed;
  for (const key of ['water', 'trees', 'relief']) {
    $(key).value = state[key];
    $(key + '-value').value = state[key] + (key === 'trees' ? '%' : '');
  }
  document
    .querySelectorAll('[data-land]')
    .forEach((b) => b.setAttribute('aria-pressed', String(state.land === b.dataset.land)));
  stage.dataset.ready = 'true';
}
function replace(next) {
  state = next;
  try {
    history.replaceState(null, '', '#' + new URLSearchParams(state));
  } catch {
    /* File viewers may restrict history. */
  }
  draw();
}
function announce(msg) {
  clearTimeout(notice);
  $('status').textContent = msg;
  notice = setTimeout(() => ($('status').textContent = ''), 2900);
}
function download(blob, ext) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = state.land + '-' + state.seed + '.' + ext;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function heightmap() {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const data = ctx.createImageData(size, size);
  world.grid.forEach(({ height }, i) => {
    const value = Math.round((height / 55) * 255);
    data.data.set([value, value, value, 255], i * 4);
  });
  ctx.putImageData(data, 0, 0);
  return c;
}
async function save(type) {
  $('download').close();
  try {
    if (type === 'glb') {
      const output = await new GLTFExporter().parseAsync(mesh, { binary: true });
      download(new Blob([output], { type: 'model/gltf-binary' }), 'glb');
    } else {
      let canvas;
      if (type === 'heightmap') canvas = heightmap();
      else {
        renderer.render(scene, camera);
        canvas = document.createElement('canvas');
        canvas.width = renderer.domElement.width;
        canvas.height = renderer.domElement.height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#edf2e8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(renderer.domElement, 0, 0);
      }
      const blob = await new Promise((resolve) => canvas.toBlob(resolve));
      if (!blob) throw new Error('Empty image');
      download(blob, type === 'heightmap' ? 'heightmap.png' : 'png');
    }
    announce('Export ready');
  } catch {
    announce('Export failed. Try again or save the heightmap.');
  }
}
function thumbnail(id) {
  const [sky, back, front, waves, cap] = {
    alpine: ['#c9e6ea', '#80a391', '#38755c', '#65b6c4', '#fcfcf6'],
    canyon: ['#f8e6bb', '#de8b50', '#a33f25', '#eeaa64', '#fbd597'],
    islands: ['#b5e7ee', '#7cb572', '#2b7967', '#3ca6af', '#afdd80'],
    frost: ['#dae6fa', '#95b3ce', '#6682a5', '#c6d9eb', '#fff'],
  }[id];
  const high = id === 'alpine' || id === 'frost';
  return `<svg aria-hidden="true" viewBox="0 0 128 64" preserveAspectRatio="xMidYMid slice">
    <path fill="${sky}" d="M0 0h128v64H0z"/><circle fill="#fffadc" cx="98" cy="15" r="8"/>
    <path fill="${back}" d="M0 32h14v-7h14v6h12v10h25v-9h19v-8h14v7h16v6h14v27H0z"/>
    <path fill="${front}" d="${high ? 'M0 51h12v-8h11v-9h10v-9h10V14h12v11h10v9h10v8h14v-6h10v-6h8v9h10v6h11v19H0z' : id === 'canyon' ? 'M0 22h23v-8h13v23h11v7h17v6h20V32h9V20h23v10h12v34H0z' : 'M0 48h23v-9h16v-8h11v8h16v8h11v-5h16v-6h10v9h25v19H0z'}"/>
    <path fill="${cap}" d="${high ? 'M33 25h10V14h12v11h10v9H54v-5H44v5H33z' : id === 'canyon' ? 'M0 20h23v-7h13v6H23v7H0zM93 19h23v5H93z' : 'M23 39h16v-8h11v7H39v6H23z'}"/>
    <path fill="${waves}" d="M0 49h36v5h23v-4h39v-3h30v17H0z"/><path fill="#fff" opacity=".56" d="M66 54h17v2H66zM87 59h20v2H87z"/></svg>`;
}
for (const [id, p] of Object.entries(presets)) {
  const b = document.createElement('button');
  b.dataset.land = id;
  b.innerHTML = thumbnail(id) + p.name;
  b.onclick = () => replace(parse('#land=' + id));
  $('presets').append(b);
}
let pending;
for (const [id, label] of [
  ['water', 'Sea level'],
  ['relief', 'Mountain height'],
  ['trees', 'Tree density'],
]) {
  const block = document.createElement('div');
  block.innerHTML = `<label for="${id}">${label}<output id="${id}-value" for="${id}"></output></label><input id="${id}" type="range" min="${limits[id][0]}" max="${limits[id][1]}">`;
  $('sliders').append(block);
  $(id).oninput = (e) => {
    state[id] = Number(e.target.value);
    $(id + '-value').value = state[id] + (id === 'trees' ? '%' : '');
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => replace(state));
  };
}
$('seed').form.onsubmit = (e) => {
  e.preventDefault();
  replace({ ...state, seed: Number($('seed').value) });
};
$('dice').onclick = () => replace({ ...state, seed: Math.floor(Math.random() * 1000000) });
$('new').onclick = () => {
  const keys = Object.keys(presets).filter((k) => k !== state.land);
  replace({
    ...parse('#land=' + keys[Math.floor(Math.random() * keys.length)]),
    seed: Math.floor(Math.random() * 1000000),
  });
};
$('defaults').onclick = () => replace(parse('#land=' + state.land));
$('export').onclick = () => $('download').showModal();
$('cancel').onclick = () => $('download').close();
document.querySelectorAll('[data-type]').forEach((b) => (b.onclick = () => save(b.dataset.type)));
$('share').onclick = async () => {
  const base =
    location.protocol === 'file:'
      ? 'https://maxihuang123-svg.github.io/voxel-terrain/'
      : location.origin + location.pathname;
  const url = base + '#' + new URLSearchParams(state);
  try {
    await navigator.clipboard.writeText(url);
    announce('Landscape link copied');
  } catch {
    $('url').value = url;
    $('copy').showModal();
    $('url').select();
  }
};
$('close').onclick = () => $('copy').close();
window.addEventListener('hashchange', () => {
  state = parse(location.hash);
  draw();
});
document.querySelectorAll('button svg').forEach((svg) => svg.setAttribute('aria-hidden', 'true'));
setup();
draw();
