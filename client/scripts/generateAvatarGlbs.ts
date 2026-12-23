/**
 * Generates TRUE SkinnedMesh 3D Clothing (`.glb` with shared 65-joint Universal skeleton & bone weights!)
 * molded directly from the exact body vertices of Quaternius Universal Base Characters (`male_hero.gltf` / `female_hero.gltf`),
 * plus properly calibrated rigid head/back/effect props.
 *
 * Result:
 * - Zero boxy cylinders! Every shirt, jacket, pair of pants, skirt, and shoe conforms smoothly to the real
 *   humanoid shoulders, chest, arms, waist, thighs, calves, ankles, and feet, and deforms naturally
 *   with every single bone during Walk, Run, PlaceBomb, Hit, Victory, and Defeat!
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { AVATAR_ITEM_CATALOG } from '../src/avatar-studio/data/clothingItems.ts';
import type { IrisBoneName } from '../src/avatar-studio/services/avatarLoader.ts';

if (typeof globalThis.FileReader === 'undefined') {
  class NodeFileReader {
    public result: ArrayBuffer | string | null = null;
    public onloadend: (() => void) | null = null;
    public onload: (() => void) | null = null;
    public onerror: ((err: unknown) => void) | null = null;

    public async readAsArrayBuffer(blob: Blob): Promise<void> {
      try {
        this.result = await blob.arrayBuffer();
        this.onload?.();
        this.onloadend?.();
      } catch (err) {
        this.onerror?.(err);
      }
    }

    public async readAsDataURL(blob: Blob): Promise<void> {
      try {
        const buf = Buffer.from(await blob.arrayBuffer());
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${buf.toString('base64')}`;
        this.onload?.();
        this.onloadend?.();
      } catch (err) {
        this.onerror?.(err);
      }
    }
  }
  (globalThis as unknown as { FileReader: unknown }).FileReader = NodeFileReader;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const exporter = new GLTFExporter();

interface ParsedBodyTemplate {
  gltfJson: Record<string, unknown>;
  positions: Float32Array;
  normals: Float32Array;
  joints: Uint8Array | Uint16Array;
  weights: Float32Array;
  indices: Uint16Array | Uint32Array;
  jointNames: string[];
  inverseBindMatrices: Float32Array;
  nodeDefs: Array<{
    name?: string;
    children?: number[];
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
  }>;
  skinJointNodeIndices: number[];
  rootSceneNodes: number[];
}

function loadBodyTemplate(gltfPath: string): ParsedBodyTemplate {
  const rawJson = JSON.parse(fs.readFileSync(gltfPath, 'utf8'));
  const binPath = path.join(path.dirname(gltfPath), rawJson.buffers[0].uri);
  const binBuf = fs.readFileSync(binPath);

  const readAcc = (accIdx: number) => {
    const acc = rawJson.accessors[accIdx];
    const bv = rawJson.bufferViews[acc.bufferView];
    const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const numComp =
      acc.type === 'SCALAR'
        ? 1
        : acc.type === 'VEC2'
        ? 2
        : acc.type === 'VEC3'
        ? 3
        : acc.type === 'VEC4'
        ? 4
        : 16;
    const total = acc.count * numComp;
    const slice = binBuf.buffer.slice(
      binBuf.byteOffset + byteOffset,
      binBuf.byteOffset + byteOffset + total * 4
    );

    if (acc.componentType === 5126) {
      return new Float32Array(
        binBuf.buffer,
        binBuf.byteOffset + byteOffset,
        total
      );
    }
    if (acc.componentType === 5123) {
      return new Uint16Array(
        binBuf.buffer,
        binBuf.byteOffset + byteOffset,
        total
      );
    }
    if (acc.componentType === 5125) {
      return new Uint32Array(
        binBuf.buffer,
        binBuf.byteOffset + byteOffset,
        total
      );
    }
    if (acc.componentType === 5121) {
      return new Uint8Array(
        binBuf.buffer,
        binBuf.byteOffset + byteOffset,
        total
      );
    }
    throw new Error(`Unsupported accessor componentType ${acc.componentType} (${slice.byteLength})`);
  };

  const prim = rawJson.meshes[2].primitives[0];
  const positions = new Float32Array(readAcc(prim.attributes.POSITION) as Float32Array);
  const normals = new Float32Array(readAcc(prim.attributes.NORMAL) as Float32Array);
  const jointsRaw = readAcc(prim.attributes.JOINTS_0) as Uint8Array | Uint16Array;
  const joints =
    jointsRaw instanceof Uint8Array ? new Uint8Array(jointsRaw) : new Uint16Array(jointsRaw);
  const weightsRaw = readAcc(prim.attributes.WEIGHTS_0);
  let weights: Float32Array;
  if (weightsRaw instanceof Float32Array) {
    weights = new Float32Array(weightsRaw);
  } else if (weightsRaw instanceof Uint8Array) {
    weights = new Float32Array(weightsRaw.length);
    for (let i = 0; i < weightsRaw.length; i++) weights[i] = weightsRaw[i] / 255;
  } else {
    weights = new Float32Array(weightsRaw.length);
    for (let i = 0; i < weightsRaw.length; i++) weights[i] = weightsRaw[i] / 65535;
  }
  const indicesRaw = readAcc(prim.indices) as Uint16Array | Uint32Array;
  const indices =
    indicesRaw instanceof Uint32Array ? new Uint32Array(indicesRaw) : new Uint16Array(indicesRaw);

  const skin = rawJson.skins[0];
  const skinJointNodeIndices: number[] = skin.joints;
  const jointNames = skinJointNodeIndices.map((nIdx) => rawJson.nodes[nIdx].name || `Joint_${nIdx}`);
  const inverseBindMatrices = new Float32Array(readAcc(skin.inverseBindMatrices) as Float32Array);

  return {
    gltfJson: rawJson,
    positions,
    normals,
    joints,
    weights,
    indices,
    jointNames,
    inverseBindMatrices,
    nodeDefs: rawJson.nodes,
    skinJointNodeIndices,
    rootSceneNodes: rawJson.scenes[0].nodes,
  };
}

/**
 * Reconstructs the exact 65-bone Three.js Armature hierarchy from the template so exported SkinnedMesh `.glb`
 * files share 100% identical bone names, rest transforms, and inverseBindMatrices!
 */
function instantiateRigFromTemplate(tpl: ParsedBodyTemplate): {
  armatureRoot: THREE.Object3D;
  skeleton: THREE.Skeleton;
} {
  const created = tpl.nodeDefs.map((n, idx) => {
    const isJoint = tpl.skinJointNodeIndices.includes(idx);
    const obj = isJoint ? new THREE.Bone() : new THREE.Object3D();
    obj.name = n.name || `Node_${idx}`;
    if (n.translation) obj.position.fromArray(n.translation);
    if (n.rotation) obj.quaternion.fromArray(n.rotation);
    if (n.scale) obj.scale.fromArray(n.scale);
    return obj;
  });

  tpl.nodeDefs.forEach((n, idx) => {
    if (n.children) {
      for (const cIdx of n.children) {
        // Skip original character body/eye/eyebrow mesh nodes
        if (tpl.nodeDefs[cIdx] && (tpl.nodeDefs[cIdx] as { mesh?: number }).mesh !== undefined) {
          continue;
        }
        created[idx].add(created[cIdx]);
      }
    }
  });

  const armatureRoot = created[tpl.rootSceneNodes[0]];
  armatureRoot.updateMatrixWorld(true);

  const bones = tpl.skinJointNodeIndices.map((idx) => created[idx] as THREE.Bone);
  const boneInverses: THREE.Matrix4[] = [];
  for (let i = 0; i < bones.length; i++) {
    const m = new THREE.Matrix4();
    m.fromArray(tpl.inverseBindMatrices, i * 16);
    boneInverses.push(m);
  }

  const skeleton = new THREE.Skeleton(bones, boneInverses);
  return { armatureRoot, skeleton };
}

/**
 * Extracts a form-fitting SkinnedMesh garment directly from the character's T-pose body mesh!
 * Inflates vertices along their smooth surface normal by `inflateMeters` (e.g. 0.008m for shirts/pants,
 * 0.017m for outer jackets, 0.012m for shoes) and colors trim/stripe bands via vertex colors!
 */
function extractFormFittingSkinnedGarment(
  tpl: ParsedBodyTemplate,
  keepVertex: (x: number, y: number, z: number, dominantBone: string) => boolean,
  inflateFn: (x: number, y: number, z: number) => { offset: number; radialFlare?: number },
  colorFn: (x: number, y: number, z: number) => THREE.Color,
  matOptions: { roughness?: number; metalness?: number; emissive?: string; emissiveIntensity?: number } = {}
): THREE.Scene {
  const vCount = tpl.positions.length / 3;
  const vertSelected = new Uint8Array(vCount);

  for (let v = 0; v < vCount; v++) {
    const x = tpl.positions[v * 3];
    const y = tpl.positions[v * 3 + 1];
    const z = tpl.positions[v * 3 + 2];

    // Identify dominant bone for clean anatomical region filtering (e.g. exclude fingers/neck/head)
    let bestJ = tpl.joints[v * 4];
    let bestW = tpl.weights[v * 4];
    for (let k = 1; k < 4; k++) {
      const w = tpl.weights[v * 4 + k];
      if (w > bestW) {
        bestW = w;
        bestJ = tpl.joints[v * 4 + k];
      }
    }
    const boneName = tpl.jointNames[bestJ] || '';
    if (keepVertex(x, y, z, boneName)) {
      vertSelected[v] = 1;
    }
  }

  // Keep triangles where at least 2 of 3 vertices belong to the garment region (smooth seam line)
  const remap = new Int32Array(vCount).fill(-1);
  const outPositions: number[] = [];
  const outNormals: number[] = [];
  const outColors: number[] = [];
  const outSkinIndex: number[] = [];
  const outSkinWeight: number[] = [];
  const outIndices: number[] = [];

  const ensureVertex = (oldIdx: number): number => {
    if (remap[oldIdx] !== -1) return remap[oldIdx];
    const newIdx = outPositions.length / 3;
    remap[oldIdx] = newIdx;

    let x = tpl.positions[oldIdx * 3];
    const y = tpl.positions[oldIdx * 3 + 1];
    let z = tpl.positions[oldIdx * 3 + 2];

    const nx = tpl.normals[oldIdx * 3];
    const ny = tpl.normals[oldIdx * 3 + 1];
    const nz = tpl.normals[oldIdx * 3 + 2];

    const { offset, radialFlare = 0 } = inflateFn(x, y, z);
    x += nx * offset;
    const nyScaled = ny * offset * 0.45;
    z += nz * offset;

    if (radialFlare > 0) {
      const r = Math.hypot(x, z) || 1;
      x += (x / r) * radialFlare;
      z += (z / r) * radialFlare;
    }

    outPositions.push(x, y + nyScaled, z);
    outNormals.push(nx, ny, nz);

    const col = colorFn(x, y, z);
    outColors.push(col.r, col.g, col.b);

    outSkinIndex.push(
      tpl.joints[oldIdx * 4],
      tpl.joints[oldIdx * 4 + 1],
      tpl.joints[oldIdx * 4 + 2],
      tpl.joints[oldIdx * 4 + 3]
    );
    outSkinWeight.push(
      tpl.weights[oldIdx * 4],
      tpl.weights[oldIdx * 4 + 1],
      tpl.weights[oldIdx * 4 + 2],
      tpl.weights[oldIdx * 4 + 3]
    );

    return newIdx;
  };

  for (let t = 0; t < tpl.indices.length; t += 3) {
    const a = tpl.indices[t];
    const b = tpl.indices[t + 1];
    const c = tpl.indices[t + 2];
    const score = vertSelected[a] + vertSelected[b] + vertSelected[c];
    if (score >= 2) {
      outIndices.push(ensureVertex(a), ensureVertex(b), ensureVertex(c));
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(outPositions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(outNormals, 3));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(outColors, 3));
  geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(outSkinIndex, 4));
  geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(outSkinWeight, 4));
  geom.setIndex(outIndices);
  geom.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: matOptions.roughness ?? 0.52,
    metalness: matOptions.metalness ?? 0.08,
    side: THREE.DoubleSide,
    ...(matOptions.emissive
      ? {
          emissive: new THREE.Color(matOptions.emissive),
          emissiveIntensity: matOptions.emissiveIntensity ?? 0.25,
        }
      : {}),
  });

  const { armatureRoot, skeleton } = instantiateRigFromTemplate(tpl);
  const skinnedMesh = new THREE.SkinnedMesh(geom, mat);
  skinnedMesh.name = 'GarmentSkinnedMesh';
  armatureRoot.add(skinnedMesh);
  skinnedMesh.bind(skeleton, new THREE.Matrix4());

  const scene = new THREE.Scene();
  scene.add(armatureRoot);
  return scene;
}

function makeMat(
  color: string,
  roughness = 0.45,
  metalness = 0.12,
  emissive?: string,
  emissiveIntensity = 0.35
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(color),
    roughness,
    metalness,
    ...(emissive
      ? {
          emissive: new THREE.Color(emissive),
          emissiveIntensity,
        }
      : {}),
  });
}

function buildRigidAccessoryScene(item: (typeof AVATAR_ITEM_CATALOG)[number]): THREE.Scene {
  const scene = new THREE.Scene();
  scene.name = item.itemId;
  const { kind, primaryColor, secondaryColor, emissiveColor } = item.placeholderStyle;
  const matA = makeMat(primaryColor, 0.45, 0.12, emissiveColor, 0.32);
  const matB = makeMat(secondaryColor, 0.4, 0.16, emissiveColor, 0.22);

  const addPart = (boneName: IrisBoneName, obj: THREE.Object3D) => {
    const partRoot = new THREE.Group();
    partRoot.name = `Bind_${boneName}`;
    partRoot.userData = { attachBone: boneName };
    partRoot.add(obj);
    scene.add(partRoot);
  };

  switch (kind) {
    case 'hat_cap': {
      const g = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
        matA
      );
      dome.scale.set(1, 0.92, 1.08);
      dome.position.set(0, 0.155, 0.005);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.11), matB);
      visor.position.set(0, 0.162, 0.135);
      visor.rotation.x = 0.15;
      g.add(dome, visor);
      addPart('Head', g);
      break;
    }
    case 'hat_beret': {
      const g = new THREE.Group();
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 16), matA);
      puff.scale.set(1.12, 0.45, 1.12);
      puff.position.set(0.018, 0.215, 0.0);
      puff.rotation.z = -0.16;
      const starPin = new THREE.Mesh(new THREE.OctahedronGeometry(0.024), matB);
      starPin.position.set(-0.075, 0.21, 0.11);
      g.add(puff, starPin);
      addPart('Head', g);
      break;
    }
    case 'hat_crown': {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.088, 0.055, 20), matA);
      band.position.set(0, 0.235, 0.005);
      g.add(band);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const prong = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.065, 8), matA);
        prong.position.set(Math.cos(ang) * 0.086, 0.285, 0.005 + Math.sin(ang) * 0.086);
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), matB);
        gem.position.set(Math.cos(ang) * 0.095, 0.235, 0.005 + Math.sin(ang) * 0.095);
        g.add(prong, gem);
      }
      addPart('Head', g);
      break;
    }
    case 'glasses_visor': {
      const g = new THREE.Group();
      const visorMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(primaryColor),
        emissive: new THREE.Color(emissiveColor || primaryColor),
        emissiveIntensity: 0.48,
        transparent: true,
        opacity: 0.8,
        roughness: 0.15,
        metalness: 0.3,
      });
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.046, 0.035), visorMat);
      lens.position.set(0, 0.106, 0.108);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.172, 0.011, 0.04), matB);
      topBar.position.set(0, 0.131, 0.108);
      g.add(lens, topBar);
      addPart('Head', g);
      break;
    }
    case 'glasses_round':
    case 'glasses_star': {
      const g = new THREE.Group();
      const isStar = kind === 'glasses_star';
      for (const side of [-1, 1]) {
        const rim = isStar
          ? new THREE.Mesh(new THREE.OctahedronGeometry(0.032), matA)
          : new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.005, 10, 20), matA);
        if (isStar) rim.scale.set(1.1, 1.1, 0.35);
        rim.position.set(side * 0.038, 0.106, 0.112);
        g.add(rim);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.006, 0.01), matB);
      bridge.position.set(0, 0.108, 0.112);
      g.add(bridge);
      addPart('Head', g);
      break;
    }
    case 'face_mask': {
      const g = new THREE.Group();
      const frontGuard = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.072, 0.085), matA);
      frontGuard.position.set(0, 0.052, 0.085);
      const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.01, 0.088), matB);
      neonTrim.position.set(0, 0.086, 0.086);
      g.add(frontGuard, neonTrim);
      addPart('Head', g);
      break;
    }
    case 'face_blush_star': {
      const g = new THREE.Group();
      for (const side of [-1, 1]) {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), matA);
        star.scale.set(1, 1, 0.4);
        star.position.set(side * 0.064, 0.078, 0.095);
        g.add(star);
      }
      const micBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.085, 8), matB);
      micBoom.rotation.z = 1.15;
      micBoom.position.set(0.068, 0.055, 0.085);
      g.add(micBoom);
      addPart('Head', g);
      break;
    }
    case 'back_jetpack': {
      const g = new THREE.Group();
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 0.11), matA);
      pack.position.set(0, 0.04, -0.16);
      g.add(pack);
      for (const side of [-1, 1]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.06, 0.3, 14), matB);
        tank.position.set(side * 0.095, 0.03, -0.19);
        const glow = new THREE.Mesh(
          new THREE.ConeGeometry(0.044, 0.1, 10),
          makeMat('#38bdf8', 0.2, 0.1, '#22d3ee', 0.9)
        );
        glow.rotation.x = Math.PI;
        glow.position.set(side * 0.095, -0.15, -0.19);
        g.add(tank, glow);
      }
      addPart('Chest', g);
      break;
    }
    case 'back_wings':
    case 'back_cape': {
      const g = new THREE.Group();
      const wingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(primaryColor),
        emissive: new THREE.Color(emissiveColor || secondaryColor),
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.82,
        roughness: 0.2,
        side: THREE.DoubleSide,
      });
      for (const side of [-1, 1]) {
        const upperBlade = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.62, 6), wingMat);
        upperBlade.scale.set(0.32, 1, 1);
        upperBlade.position.set(side * 0.34, 0.18, -0.17);
        upperBlade.rotation.z = side * -0.88;
        upperBlade.rotation.y = side * -0.25;

        const lowerBlade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.44, 6), matB);
        lowerBlade.scale.set(0.28, 1, 1);
        lowerBlade.position.set(side * 0.26, -0.04, -0.16);
        lowerBlade.rotation.z = side * -1.25;
        g.add(upperBlade, lowerBlade);
      }
      addPart('Chest', g);
      break;
    }
    case 'fx_star_ring':
    case 'fx_cyber_aura': {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.016, 10, 44),
        makeMat(primaryColor, 0.2, 0.3, emissiveColor || primaryColor, 0.85)
      );
      ring.position.set(0, 0, 0.05);
      g.add(ring);
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const orb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055),
          makeMat(secondaryColor, 0.2, 0.3, secondaryColor, 0.9)
        );
        orb.position.set(Math.cos(ang) * 0.56, Math.sin(ang) * 0.56, 0.75 + (i % 2) * 0.42);
        g.add(orb);
      }
      addPart('Root', g);
      break;
    }
  }
  return scene;
}

function exportToGlbBuffer(input: THREE.Object3D): Promise<Buffer> {
  input.updateMatrixWorld(true);
  return new Promise((resolve, reject) => {
    exporter.parse(
      input,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolve(Buffer.from(result));
        } else {
          reject(new Error('Expected binary ArrayBuffer'));
        }
      },
      (err) => reject(err),
      { binary: true, onlyVisible: true }
    );
  });
}

function isHeadOrHandBone(b: string): boolean {
  return (
    b === 'Head' ||
    b === 'neck_01' ||
    b.startsWith('hand_') ||
    b.startsWith('index_') ||
    b.startsWith('middle_') ||
    b.startsWith('ring_') ||
    b.startsWith('pinky_') ||
    b.startsWith('thumb_')
  );
}

function isLegOrFootBone(b: string): boolean {
  return (
    b.startsWith('thigh_') ||
    b.startsWith('calf_') ||
    b.startsWith('foot_') ||
    b.startsWith('ball_')
  );
}

async function main() {
  const maleTpl = loadBodyTemplate(path.join(PUBLIC_DIR, 'assets/avatars/male/male_hero.gltf'));
  const femaleTpl = loadBodyTemplate(path.join(PUBLIC_DIR, 'assets/avatars/female/female_hero.gltf'));

  const templates: Array<{ suffix: string; tpl: ParsedBodyTemplate }> = [
    { suffix: '', tpl: maleTpl },
    { suffix: '_female', tpl: femaleTpl },
  ];

  let count = 0;
  for (const item of AVATAR_ITEM_CATALOG) {
    if (item.modelPath.endsWith('.gltf')) continue; // Preserve real Quaternius 3D Hairstyles & Beard

    const { kind, primaryColor, secondaryColor, emissiveColor } = item.placeholderStyle;
    const colA = new THREE.Color(primaryColor);
    const colB = new THREE.Color(secondaryColor);

    const isSkinnedGarment =
      item.slot === 'top' ||
      item.slot === 'jacket' ||
      item.slot === 'bottom' ||
      item.slot === 'shoes';

    if (!isSkinnedGarment) {
      const scene = buildRigidAccessoryScene(item);
      const glbBuf = await exportToGlbBuffer(scene);
      const outFile = path.join(PUBLIC_DIR, item.modelPath.replace(/^\//, ''));
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      fs.writeFileSync(outFile, glbBuf);
      count++;
      continue;
    }

    // Generate tailored SkinnedMesh `.glb` for BOTH Male (`foo.glb`) and Female (`foo_female.glb`)!
    for (const { suffix, tpl } of templates) {
      const isFem = suffix === '_female';
      let scene: THREE.Scene;

      if (item.slot === 'top') {
        // Form-fitting T-Shirt / Jersey: covers torso (y: 0.99..1.50) + short sleeves (|x| <= 0.36)
        const neckMaxY = isFem ? 1.46 : 1.50;
        const waistMinY = isFem ? 0.98 : 1.00;
        const sleeveMaxX = isFem ? 0.34 : 0.38;

        scene = extractFormFittingSkinnedGarment(
          tpl,
          (x, y, _z, b) =>
            !isHeadOrHandBone(b) &&
            !isLegOrFootBone(b) &&
            y >= waistMinY &&
            y <= neckMaxY &&
            Math.abs(x) <= sleeveMaxX,
          () => ({ offset: 0.0085 }),
          (x, y) => {
            if (y > neckMaxY - 0.035 || y < waistMinY + 0.03 || Math.abs(x) > sleeveMaxX - 0.035) {
              return colB;
            }
            if (kind === 'shirt_jersey' && y > 1.24 && y < 1.33) return colB;
            return colA;
          },
          { roughness: 0.58, metalness: 0.05 }
        );
      } else if (item.slot === 'jacket') {
        // Layered Outer Jacket / Royal Coat: slightly thicker inflation (0.0175m) + full long sleeves + open front zipper stripe!
        const isLongCoat = kind === 'jacket_royal_coat';
        const neckMaxY = isFem ? 1.47 : 1.51;
        const hemMinY = isLongCoat ? 0.66 : isFem ? 0.95 : 0.97;
        const wristMaxX = isFem ? 0.59 : 0.65;

        scene = extractFormFittingSkinnedGarment(
          tpl,
          (x, y, z, b) => {
            if (isHeadOrHandBone(b)) return false;
            if (b.startsWith('calf_') || b.startsWith('foot_') || b.startsWith('ball_')) return false;
            // Open front chest window (`|x| < 0.042 && z > 0.02`) so inner shirt shows through cleanly!
            if (Math.abs(x) < 0.042 && z > 0.02 && y < neckMaxY - 0.02) return false;
            return y >= hemMinY && y <= neckMaxY && Math.abs(x) <= wristMaxX;
          },
          (_x, y) => ({
            offset: 0.0175,
            radialFlare: isLongCoat && y < 0.95 ? (0.95 - y) * 0.14 : 0,
          }),
          (x, y, z) => {
            if (Math.abs(x) < 0.068 && z > 0.01) return colB; // Front zipper neon trim
            if (y > neckMaxY - 0.04 || y < hemMinY + 0.035 || Math.abs(x) > wristMaxX - 0.04) {
              return colB;
            }
            return colA;
          },
          { roughness: 0.45, metalness: 0.14, emissive: emissiveColor, emissiveIntensity: 0.18 }
        );
      } else if (kind.startsWith('skirt_')) {
        // Form-fitting Pleated / Idol Skirt: covers pelvis + upper thighs (`y: 0.62..1.03`) with graceful A-line flare!
        const waistTopY = isFem ? 1.02 : 1.03;
        const hemBotY = 0.62;

        scene = extractFormFittingSkinnedGarment(
          tpl,
          (_x, y, _z, b) =>
            !isHeadOrHandBone(b) &&
            !b.startsWith('upperarm_') &&
            !b.startsWith('lowerarm_') &&
            y >= hemBotY &&
            y <= waistTopY,
          (_x, y) => ({
            offset: 0.013,
            radialFlare: y < 0.92 ? (0.92 - y) * 0.24 : 0,
          }),
          (_x, y) => {
            if (y > waistTopY - 0.045 || y < hemBotY + 0.045) return colB;
            return colA;
          },
          { roughness: 0.52, metalness: 0.06 }
        );
      } else if (item.slot === 'bottom') {
        // Form-fitting Pants / Jeans / Joggers: covers waist down to ankles (`y: 0.12..1.03`) with zero bare thigh gaps!
        const waistTopY = isFem ? 1.02 : 1.03;
        const ankleBotY = 0.125;

        scene = extractFormFittingSkinnedGarment(
          tpl,
          (_x, y, _z, b) =>
            !isHeadOrHandBone(b) &&
            !b.startsWith('upperarm_') &&
            !b.startsWith('lowerarm_') &&
            !b.startsWith('foot_') &&
            !b.startsWith('ball_') &&
            y >= ankleBotY &&
            y <= waistTopY,
          () => ({ offset: 0.0105 }),
          (x, y) => {
            if (y > waistTopY - 0.045 || y < ankleBotY + 0.045) return colB;
            if (kind === 'pants_jogger' && Math.abs(x) > 0.155) return colB;
            return colA;
          },
          { roughness: 0.56, metalness: 0.06, emissive: emissiveColor, emissiveIntensity: 0.15 }
        );
      } else {
        // Form-fitting Shoes / Boots: wraps the exact ankle, heel, instep, and toes (`y <= 0.145` or `0.21` for boots) — zero exposed toes!
        const isBoot = kind === 'shoes_boots' || kind === 'shoes_cyber';
        const cuffTopY = isBoot ? 0.22 : 0.135;

        scene = extractFormFittingSkinnedGarment(
          tpl,
          (_x, y, _z, b) =>
            (b.startsWith('foot_') || b.startsWith('ball_') || b.startsWith('calf_')) &&
            y <= cuffTopY,
          (_x, y) => ({
            offset: y < 0.03 ? 0.016 : 0.0135,
          }),
          (_x, y, z) => {
            if (y < 0.028 || z > 0.085 || y > cuffTopY - 0.025) return colB;
            return colA;
          },
          { roughness: 0.42, metalness: 0.14, emissive: emissiveColor, emissiveIntensity: 0.22 }
        );
      }

      const relPath = item.modelPath.replace(/^\//, '').replace(/\.glb$/, `${suffix}.glb`);
      const outFile = path.join(PUBLIC_DIR, relPath);
      fs.mkdirSync(path.dirname(outFile), { recursive: true });
      const glbBuf = await exportToGlbBuffer(scene);
      fs.writeFileSync(outFile, glbBuf);
      count++;
    }
  }

  console.log(`[OK] Generated ${count} true SkinnedMesh & accessory .GLB files.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
