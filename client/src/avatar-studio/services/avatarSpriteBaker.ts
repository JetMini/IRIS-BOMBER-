/**
 * Bakes a 3D avatar (base body + equipped outfit) into 2D sprites for UI cards and the in-game arena.
 * Renders 4 facings (down/up/left/right) x (1 idle + N walk frames) with a transparent background.
 * Serialized through a single async queue so parallel requests never spawn competing WebGL contexts.
 */
import * as THREE from 'three';
import type { Direction } from '@iris-bomber/shared';
import type { BakedAvatarSprite } from '../../game/avatarSpriteRegistry';
import { getBaseAvatarById } from '../data/characters';
import { getAvatarItemById } from '../data/clothingItems';
import type { EquipmentSlot, EquippedItemsMap } from '../types/clothing';
import {
  attachClothingItemToRig,
  disposeObject3D,
  loadBaseAvatarRig,
  resolveAnimationClip,
} from './avatarLoader';

const FRAME_W = 320;
const FRAME_H = 426;
const WALK_FRAMES = 6;

const BAKE_SLOTS: EquipmentSlot[] = [
  'hair',
  'top',
  'jacket',
  'bottom',
  'shoes',
  'hat',
  'glasses',
  'faceAccessory',
  'backAccessory',
  'specialEffect',
];

/** Rotation of the model around Y so it faces the given 2D map direction (model front is +Z, camera at +Z). */
const FACING_ROTATION: Record<Direction, number> = {
  down: 0,
  right: Math.PI / 2,
  up: Math.PI,
  left: -Math.PI / 2,
};

const DIRECTIONS: Direction[] = ['down', 'up', 'left', 'right'];

function snapshot(renderer: THREE.WebGLRenderer): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = FRAME_W;
  c.height = FRAME_H;
  const g = c.getContext('2d');
  g?.drawImage(renderer.domElement, 0, 0);
  return c;
}

export interface BakeRequest {
  avatarId: string;
  equipped: EquippedItemsMap;
}

let bakeQueuePromise: Promise<void> = Promise.resolve();

async function runBakeBatch(
  requests: BakeRequest[],
  onProgress?: (done: number, total: number) => void
): Promise<BakedAvatarSprite[]> {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(FRAME_W, FRAME_H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#8899bb', 1.55));
  const key = new THREE.DirectionalLight('#ffffff', 1.85);
  key.position.set(1.8, 3.2, 4.2);
  scene.add(key);
  const fill = new THREE.DirectionalLight('#bcd8ff', 0.85);
  fill.position.set(-2.2, 1.4, -3);
  scene.add(fill);

  const worldH = 1.90;
  const worldW = (worldH * FRAME_W) / FRAME_H;
  const camera = new THREE.OrthographicCamera(
    -worldW / 2,
    worldW / 2,
    worldH / 2,
    -worldH / 2,
    0.1,
    20
  );
  camera.position.set(0, 0.93, 6);
  camera.lookAt(0, 0.93, 0);

  const results: BakedAvatarSprite[] = [];

  try {
    for (let i = 0; i < requests.length; i++) {
      const req = requests[i];
      const baseDef = getBaseAvatarById(req.avatarId);
      const isFemale = baseDef.gender === 'female';
      const rig = await loadBaseAvatarRig(baseDef);
      scene.add(rig.rootGroup);
      rig.propBombGroup.visible = false;

      for (const slot of BAKE_SLOTS) {
        const item = getAvatarItemById(req.equipped[slot] ?? null);
        if (item) {
          await attachClothingItemToRig(rig, item, isFemale);
        }
      }

      const mixer = new THREE.AnimationMixer(rig.rootGroup);
      const idleClip = resolveAnimationClip(rig.clips, 'Idle').clip;
      const walkClip = resolveAnimationClip(rig.clips, 'Walk').clip;

      const pose = (clip: THREE.AnimationClip | null, t: number) => {
        if (!clip) return;
        mixer.stopAllAction();
        const action = mixer.clipAction(clip);
        action.reset();
        action.play();
        mixer.setTime(t);
        rig.rootGroup.updateMatrixWorld(true);
      };

      const idle = {} as Record<Direction, HTMLCanvasElement>;
      const walk = {} as Record<Direction, HTMLCanvasElement[]>;

      for (const dir of DIRECTIONS) {
        rig.rootGroup.rotation.y = FACING_ROTATION[dir];

        pose(idleClip, 0);
        renderer.render(scene, camera);
        idle[dir] = snapshot(renderer);

        walk[dir] = [];
        const dur = walkClip?.duration ?? 1;
        for (let f = 0; f < WALK_FRAMES; f++) {
          pose(walkClip, (f / WALK_FRAMES) * dur);
          renderer.render(scene, camera);
          walk[dir].push(snapshot(renderer));
        }
      }

      results.push({ aspect: FRAME_W / FRAME_H, idle, walk });

      mixer.stopAllAction();
      scene.remove(rig.rootGroup);
      disposeObject3D(rig.rootGroup, false);
      onProgress?.(i + 1, requests.length);
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }

  return results;
}

export function bakeAvatarSprites(
  requests: BakeRequest[],
  onProgress?: (done: number, total: number) => void
): Promise<BakedAvatarSprite[]> {
  const next = bakeQueuePromise.then(
    () => runBakeBatch(requests, onProgress),
    () => runBakeBatch(requests, onProgress)
  );
  bakeQueuePromise = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}
