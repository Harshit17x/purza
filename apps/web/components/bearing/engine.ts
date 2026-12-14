import * as T from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
const tau = Math.PI * 2;
const circle = (r: number, x = 0, y = 0) => new T.Path().absarc(x, y, r, 0, tau, true);
const disc = (r: number) => new T.Shape().absarc(0, 0, r, 0, tau, false);
function gear() {
  const shape = new T.Shape();
  for (let i = 0; i < 26; i++) {
    for (const [k, r] of [
      [0, 1.71],
      [0.13, 1.72],
      [0.25, 1.91],
      [0.29, 1.94],
      [0.59, 1.94],
      [0.63, 1.91],
      [0.75, 1.72],
      [0.87, 1.71],
    ] as const) {
      const a = (tau * (i + k)) / 26;
      if (i === 0 && k === 0) shape.moveTo(r, 0);
      else shape.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
  }
  shape.closePath();
  shape.holes.push(circle(1.1));
  for (let i = 0; i < 10; i++) {
    const a = (tau * i) / 10;
    shape.holes.push(circle(0.136, 1.435 * Math.cos(a), 1.435 * Math.sin(a)));
  }
  return shape;
}
export function createAssembly(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.77;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(31, 1, 0.01, 50);
  const env = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer),
    map = pmrem.fromScene(env, 0.03);
  scene.environment = map.texture;
  scene.environmentIntensity = 0.7;
  env.dispose();
  pmrem.dispose();
  const metal = (color: number, roughness: number, metalness = 0.93) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const steel = metal(0x969bbb, 0.23),
    chrome = metal(0xdadaff, 0.13),
    graphite = metal(0x221234, 0.38, 0.43),
    mint = metal(0x5a13ff, 0.24, 0.32),
    brass = metal(0xff640f, 0.24, 0.62);
  const root = new T.Group(),
    wheel = new T.Group(),
    race = new T.Group(),
    cage = new T.Group(),
    seal = new T.Group();
  scene.add(root);
  root.add(wheel, race, cage, seal);
  const light = (color: number, x: number, y: number, z: number, power: number) => {
    const l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  };
  light(0xe2f5ff, -4, 5, 3, 2.5);
  light(0xce81ff, -3, -3, -1, 3);
  light(0x8991ff, 3, 2, -3, 4);
  light(0xffffff, 2, -4, 3, 1.5);
  function mesh(group: T.Group, geo: T.BufferGeometry, mat: T.Material, z: number) {
    const m = new T.Mesh(geo, mat);
    m.position.z = z;
    group.add(m);
    return m;
  }
  function extrude(
    group: T.Group,
    shape: T.Shape,
    d: number,
    z: number,
    material: T.Material,
    b = 0.012,
  ) {
    mesh(
      group,
      new T.ExtrudeGeometry(shape, {
        depth: d,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: b,
        bevelThickness: b,
        curveSegments: 48,
      }),
      material,
      z - d / 2,
    );
  }
  function ring(
    g: T.Group,
    outer: number,
    inner: number,
    d: number,
    z: number,
    m: T.Material,
    b = 0.012,
  ) {
    const s = disc(outer);
    s.holes.push(circle(inner));
    extrude(g, s, d, z, m, b);
  }
  function rim(g: T.Group, r: number, depth: number, m: T.Material, t = 0.009) {
    mesh(g, new T.TorusGeometry(r, t, 10, 128), m, depth);
  }
  extrude(wheel, gear(), 0.4, 0, steel, 0.024);
  for (const side of [-1, 1]) {
    rim(wheel, 1.63, 0.224 * side, graphite, 0.012);
    rim(wheel, 1.604, 0.224 * side, chrome);
    rim(wheel, 1.24, 0.224 * side, graphite);
    rim(wheel, 1.203, 0.224 * side, chrome);
    for (let i = 0; i < 10; i++) {
      const a = (tau * i) / 10;
      const bolt = mesh(wheel, new T.TorusGeometry(0.16, 0.012, 8, 32), chrome, 0.221 * side);
      bolt.position.x = 1.435 * Math.cos(a);
      bolt.position.y = 1.435 * Math.sin(a);
    }
  }
  ring(race, 1.068, 0.904, 0.58, 0.07, chrome, 0.018);
  ring(race, 0.562, 0.39, 0.58, 0.07, chrome, 0.02);
  ring(race, 0.896, 0.58, 0.06, -0.16, graphite);
  rim(race, 1.037, 0.38, steel, 0.015);
  rim(race, 0.505, 0.379, steel, 0.013);
  rim(race, 0.732, -0.112, brass, 0.053);
  const ball = new T.SphereGeometry(0.164, 40, 24),
    holder = new T.TorusGeometry(0.169, 0.016, 10, 40);
  for (let i = 0; i < 12; i++) {
    const a = (tau * i) / 12;
    for (const m of [mesh(cage, ball, chrome, 0.132), mesh(cage, holder, brass, 0.154)]) {
      m.position.x = 0.731 * Math.cos(a);
      m.position.y = 0.731 * Math.sin(a);
    }
  }
  ring(seal, 1.18, 1.106, 0.055, 0.31, graphite);
  rim(seal, 1.145, 0.35, mint, 0.042);
  rim(seal, 1.098, 0.353, chrome, 0.009);
  const dash = new T.BoxGeometry(0.043, 0.009, 0.008);
  for (let i = 0; i < 80; i++) {
    const a = (i * tau) / 80;
    const m = mesh(seal, dash, i % 5 === 0 ? mint : graphite, 0.388);
    m.position.x = 0.97 * Math.cos(a);
    m.position.y = 0.97 * Math.sin(a);
    m.rotation.z = a;
  }
  return {
    resize(w: number, h: number) {
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    draw(x: number, y: number, spin: number, explode: number) {
      camera.position.z = (8.12 + explode * 1.3) / Math.min(1, camera.aspect);
      root.rotation.set(x, y, 0, "YXZ");
      wheel.rotation.z = spin;
      cage.rotation.z = -spin * 0.57;
      seal.rotation.z = spin * 0.4;
      wheel.position.z = -0.82 * explode;
      race.position.z = 0.15 * explode;
      cage.position.z = 0.56 * explode;
      seal.position.z = 1.24 * explode;
      renderer.render(scene, camera);
    },
    dispose() {
      const geos = new Set<T.BufferGeometry>();
      scene.traverse((o) => {
        if (o instanceof T.Mesh) geos.add(o.geometry);
      });
      geos.forEach((g) => g.dispose());
      [steel, chrome, graphite, mint, brass].forEach((m) => m.dispose());
      map.dispose();
      renderer.dispose();
    },
  };
}
