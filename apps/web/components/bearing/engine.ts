import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/**
 * A 6205-2RS deep-groove ball bearing, modelled from its real dimensions (mm):
 * bore 25, outside 52, width 15, nine 7.94 mm balls on a 38.5 mm pitch circle,
 * a pressed brass cage and two rubber seals. One world unit = the outer radius (26 mm).
 * The bearing's axis is the model's Y axis.
 */

const MM = 1 / 26;
const W = 7.5; // half width
const PITCH = 19.25;
const BALL_R = 3.97;
const GROOVE_R = 4.13;
const OUTER_LAND = 21.3;
const INNER_LAND = 17.2;
const BALLS = 9;
const CAGE_RATIO = 0.4; // cage turns at ~0.4× the inner ring for a 6205

export interface Pose {
  /** Centre, as a fraction of the half-viewport (-1 left/bottom … 1 right/top). */
  x: number;
  y: number;
  /** 1 = the bearing is ~42% of the viewport height. */
  scale: number;
  /** Rotation about screen X; π/2 shows the face, 0 shows the side. */
  rx: number;
  ry: number;
  rz: number;
  /** 0 assembled … 1 fully exploded along the axis. */
  explode: number;
  /** 0 parts far away … 1 assembled (the opening animation). */
  assemble: number;
  /** Extra rotation of the whole bearing about its own axis (rolling). */
  roll: number;
  opacity: number;
}

export type LabelId = "outer" | "inner" | "balls" | "cage" | "seal";
export type LabelPoints = Record<LabelId, { x: number; y: number; visible: boolean }>;

export interface BearingEngine {
  render(pose: Pose, spin: number): void;
  resize(width: number, height: number): void;
  /** Screen positions (CSS px) of the label anchors for the current frame. */
  labels(): LabelPoints;
  dispose(): void;
}

type P = [number, number];

/** Adds points just inside every segment so the lathe keeps flat faces flat and edges crisp. */
function crisp(points: P[]): THREE.Vector2[] {
  const out: THREE.Vector2[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = new THREE.Vector2(...points[i]!);
    const b = new THREE.Vector2(...points[i + 1]!);
    const len = a.distanceTo(b);
    const eps = Math.min(0.05, len * 0.2);
    const dir = b.clone().sub(a).normalize();
    out.push(a, a.clone().addScaledVector(dir, eps), b.clone().addScaledVector(dir, -eps));
  }
  out.push(new THREE.Vector2(...points[points.length - 1]!));
  return out.map((v) => v.multiplyScalar(MM));
}

function groove(side: 1 | -1, land: number): P[] {
  // Ball track: arc of radius GROOVE_R about the pitch circle, cut into the land.
  const dy = Math.sqrt(GROOVE_R ** 2 - (land - PITCH) ** 2);
  const pts: P[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const y = -dy + (2 * dy * i) / steps;
    const r = PITCH + side * Math.sqrt(Math.max(0, GROOVE_R ** 2 - y * y));
    pts.push([r, side === 1 ? y : -y]);
  }
  return pts;
}

function outerProfile(): P[] {
  const c = 0.6;
  const g = groove(1, OUTER_LAND); // bottom → top, bulging outward
  const dy = g[g.length - 1]![1];
  return [
    [OUTER_LAND, -W + c * 0.6],
    [OUTER_LAND, -dy],
    ...g,
    [OUTER_LAND, dy],
    [OUTER_LAND, W - c * 0.6],
    [OUTER_LAND + c * 0.6, W],
    [26 - c, W],
    [26, W - c],
    [26, -W + c],
    [26 - c, -W],
    [OUTER_LAND + c * 0.6, -W],
    [OUTER_LAND, -W + c * 0.6],
  ];
}

function innerProfile(): P[] {
  const c = 0.6;
  const g = groove(-1, INNER_LAND); // top → bottom, bulging inward
  const dy = g[0]![1];
  return [
    [12.5 + c, -W],
    [INNER_LAND - c * 0.6, -W],
    [INNER_LAND, -W + c * 0.6],
    [INNER_LAND, -dy],
    ...[...g].reverse(),
    [INNER_LAND, dy],
    [INNER_LAND, W - c * 0.6],
    [INNER_LAND - c * 0.6, W],
    [12.5 + c, W],
    [12.5, W - c],
    [12.5, -W + c],
    [12.5 + c, -W],
  ];
}

function sealProfile(): P[] {
  // A thin moulded disc with a raised ring, sitting just inside the ring faces.
  return [
    [17.6, -0.45],
    [21.1, -0.45],
    [21.1, 0.45],
    [19.9, 0.45],
    [19.6, 0.75],
    [18.9, 0.75],
    [18.6, 0.45],
    [17.6, 0.45],
    [17.6, -0.45],
  ];
}

function cageProfile(): P[] {
  return [
    [18.4, -1.3],
    [20.1, -1.3],
    [20.1, 1.3],
    [18.4, 1.3],
    [18.4, -1.3],
  ];
}

const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const window01 = (a: number, start: number, end: number) => ease((a - start) / (end - start));

export function createBearingEngine(canvas: HTMLCanvasElement): BearingEngine {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  const key = new THREE.DirectionalLight(0xffe2bd, 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xd9541e, 1.4);
  rim.position.set(-4, -2, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xfff1dc, 0.25));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 9);
  const halfH = 9 * Math.tan(THREE.MathUtils.degToRad(15));

  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xc7c9cc,
    metalness: 1,
    roughness: 0.27,
    clearcoat: 0.25,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xeef0f3,
    metalness: 1,
    roughness: 0.07,
    transparent: true,
  });
  const brass = new THREE.MeshPhysicalMaterial({
    color: 0xc4913f,
    metalness: 1,
    roughness: 0.32,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const rubber = new THREE.MeshPhysicalMaterial({
    color: 0x9c3410,
    metalness: 0,
    roughness: 0.62,
    sheen: 0.4,
    side: THREE.DoubleSide,
    transparent: true,
  });
  const materials = [steel, chrome, brass, rubber];

  const SEG = 128;
  const root = new THREE.Group(); // pose: position, scale, tilt
  const body = new THREE.Group(); // roll about the bearing axis
  root.add(body);
  scene.add(root);

  const outer = new THREE.Mesh(new THREE.LatheGeometry(crisp(outerProfile()), SEG), steel);
  const inner = new THREE.Mesh(new THREE.LatheGeometry(crisp(innerProfile()), SEG), steel);
  const sealGeo = new THREE.LatheGeometry(crisp(sealProfile()), SEG);
  const sealTop = new THREE.Mesh(sealGeo, rubber);
  const sealBottom = new THREE.Mesh(sealGeo, rubber);
  sealBottom.rotation.x = Math.PI;
  const SEAL_Y = 6.4 * MM;

  const cage = new THREE.Group();
  cage.add(new THREE.Mesh(new THREE.LatheGeometry(crisp(cageProfile()), SEG), brass));
  const rivetGeo = new THREE.CylinderGeometry(0.55 * MM, 0.55 * MM, 4.2 * MM, 16);
  for (let i = 0; i < BALLS; i++) {
    const a = ((i + 0.5) / BALLS) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, brass);
    rivet.position.set(Math.cos(a) * PITCH * MM, 0, Math.sin(a) * PITCH * MM);
    cage.add(rivet);
  }

  const balls = new THREE.Group();
  const ballGeo = new THREE.SphereGeometry(BALL_R * MM, 40, 28);
  const ballMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < BALLS; i++) {
    const m = new THREE.Mesh(ballGeo, chrome);
    ballMeshes.push(m);
    balls.add(m);
  }

  body.add(outer, inner, sealTop, sealBottom, cage, balls);

  let width = 1;
  let height = 1;
  let spinAngle = 0;

  // Label anchors in the (non-spinning) body frame, following each part's exploded offset.
  const anchors: Record<LabelId, () => [number, number, number]> = {
    outer: () => [26 * MM, outer.position.y, 0],
    inner: () => [-12.5 * MM, inner.position.y, 0],
    balls: () => [0, balls.position.y + 0.18 * explodeNow, PITCH * MM * (1 + 0.32 * explodeNow)],
    cage: () => [-PITCH * MM, cage.position.y + 1.3 * MM, 0],
    seal: () => [0, sealTop.position.y, 21 * MM],
  };
  let explodeNow = 0;
  let labelVisible = false;

  const tmp = new THREE.Vector3();

  function layout(pose: Pose) {
    const e = Math.max(0, Math.min(1, pose.explode));
    explodeNow = e;
    const a = pose.assemble;
    const far = 1 - a;

    // Opening: outer ring rises in, inner ring drops in, balls fly in one by one, seals snap on.
    const aOuter = window01(a, 0, 0.35);
    const aInner = window01(a, 0.12, 0.47);
    const aSeal = window01(a, 0.78, 0.98);

    outer.position.y = -0.6 * e - 3.2 * (1 - aOuter);
    inner.position.y = 0.6 * e + 3.2 * (1 - aInner);
    cage.position.y = 0.18 * e;
    sealTop.position.y = SEAL_Y + 1.15 * e + 2.4 * (1 - aSeal);
    sealBottom.position.y = -SEAL_Y - 1.15 * e - 2.4 * (1 - aSeal);
    sealTop.visible = aSeal > 0.01;
    sealBottom.visible = aSeal > 0.01;
    cage.visible = a > 0.3;
    cage.scale.setScalar(0.6 + 0.4 * window01(a, 0.3, 0.55));

    const cageAngle = spinAngle * CAGE_RATIO;
    ballMeshes.forEach((m, i) => {
      const t = window01(a, 0.35 + i * 0.035, 0.6 + i * 0.035);
      const ang = cageAngle + (i / BALLS) * Math.PI * 2;
      const r = PITCH * MM * (1 + 0.32 * e) + 3.5 * (1 - t);
      m.position.set(
        Math.cos(ang) * r,
        0.18 * e + (1 - t) * 1.2 * Math.sin(i * 1.7),
        Math.sin(ang) * r,
      );
      m.rotation.set(spinAngle * 2.4, i, 0);
      m.visible = t > 0.001;
    });
    cage.rotation.y = cageAngle;
    inner.rotation.y = spinAngle;
    sealTop.rotation.y = spinAngle;
    sealBottom.rotation.y = spinAngle;

    // Pose on screen.
    const halfW = halfH * camera.aspect;
    root.position.set(pose.x * halfW, pose.y * halfH, 0);
    root.scale.setScalar(pose.scale * (1 + 0.15 * far));
    root.rotation.set(pose.rx, pose.ry, pose.rz);
    body.rotation.y = pose.roll;

    for (const m of materials) m.opacity = pose.opacity;
    labelVisible = e > 0.6 && pose.opacity > 0.5;
  }

  return {
    render(pose, spin) {
      spinAngle += spin;
      layout(pose);
      renderer.render(scene, camera);
    },
    resize(w, h) {
      width = w;
      height = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    },
    labels() {
      const out = {} as LabelPoints;
      body.updateWorldMatrix(true, false);
      for (const id of Object.keys(anchors) as LabelId[]) {
        tmp
          .set(...anchors[id]())
          .applyMatrix4(body.matrixWorld)
          .project(camera);
        out[id] = {
          x: (tmp.x * 0.5 + 0.5) * width,
          y: (-tmp.y * 0.5 + 0.5) * height,
          visible: labelVisible,
        };
      }
      return out;
    },
    dispose() {
      envRT.dispose();
      pmrem.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      for (const m of materials) m.dispose();
      renderer.dispose();
    },
  };
}
