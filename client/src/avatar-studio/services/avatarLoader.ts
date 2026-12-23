/**
 * IRIS BOMBER — AVATAR STUDIO
 * Real Universal Base Characters (Male & Female glTF) + Universal Animation Library 2 (`UAL2_Standard.glb`)
 * + Rigged 3D Hairstyles (`SkinnedMesh` bound to shared skeleton) + Modular Bone-Bound 3D Garments.
 *
 * Maps `IRIS_HUMANOID_RIG_V1` canonical bone slots cleanly onto the Quaternius UE/Godot Humanoid Rig:
 *   Root          -> root
 *   Hips          -> pelvis
 *   Spine         -> spine_01 / spine_02
 *   Chest         -> spine_03
 *   Head          -> Head
 *   LeftShoulder  -> clavicle_l
 *   LeftArm       -> upperarm_l
 *   LeftForeArm   -> lowerarm_l
 *   LeftHand      -> hand_l
 *   RightShoulder -> clavicle_r
 *   RightArm      -> upperarm_r
 *   RightForeArm  -> lowerarm_r
 *   RightHand     -> hand_r
 *   LeftUpLeg     -> thigh_l
 *   LeftLeg       -> calf_l
 *   LeftFoot      -> foot_l
 *   RightUpLeg    -> thigh_r
 *   RightLeg      -> calf_r
 *   RightFoot     -> foot_r
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  AvatarAnimationClipName,
  BaseAvatarDefinition,
} from '../types/avatar';
import type { AvatarItem, EquipmentSlot } from '../types/clothing';

export const IRIS_RIG_BONE_NAMES = [
  'Root',
  'Hips',
  'Spine',
  'Chest',
  'Head',
  'LeftShoulder',
  'LeftArm',
  'LeftForeArm',
  'LeftHand',
  'RightShoulder',
  'RightArm',
  'RightForeArm',
  'RightHand',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

export type IrisBoneName = (typeof IRIS_RIG_BONE_NAMES)[number];

/** Maps canonical IRIS bone names to Quaternius Universal Humanoid bone names */
const UNIVERSAL_BONE_ALIASES: Record<IrisBoneName, string[]> = {
  Root: ['root', 'Root', 'Armature'],
  Hips: ['pelvis', 'Hips'],
  Spine: ['spine_02', 'spine_01', 'Spine'],
  Chest: ['spine_03', 'Chest'],
  Head: ['Head', 'head'],
  LeftShoulder: ['clavicle_l', 'LeftShoulder'],
  LeftArm: ['upperarm_l', 'LeftArm'],
  LeftForeArm: ['lowerarm_l', 'LeftForeArm'],
  LeftHand: ['hand_l', 'LeftHand'],
  RightShoulder: ['clavicle_r', 'RightShoulder'],
  RightArm: ['upperarm_r', 'RightArm'],
  RightForeArm: ['lowerarm_r', 'RightForeArm'],
  RightHand: ['hand_r', 'RightHand'],
  LeftUpLeg: ['thigh_l', 'LeftUpLeg'],
  LeftLeg: ['calf_l', 'LeftLeg'],
  LeftFoot: ['foot_l', 'LeftFoot'],
  RightUpLeg: ['thigh_r', 'RightUpLeg'],
  RightLeg: ['calf_r', 'RightLeg'],
  RightFoot: ['foot_r', 'RightFoot'],
};

const UAL2_LIBRARY_PATH = '/assets/avatars/animations/UAL2_Standard.glb';

export interface LoadedAvatarRig {
  rootGroup: THREE.Group;
  bones: Record<IrisBoneName, THREE.Object3D>;
  /** All raw bones by their exact name (e.g. `pelvis`, `Head`, `upperarm_l`) for SkinnedMesh rebinding */
  rawBonesByName: Map<string, THREE.Bone>;
  primarySkeleton: THREE.Skeleton | null;
  clips: THREE.AnimationClip[];
  isPlaceholder: boolean;
  sourcePath: string;
  propBombGroup: THREE.Group;
}

export interface LoadedClothingAttachment {
  slot: EquipmentSlot;
  itemId: string;
  isPlaceholder: boolean;
  sourcePath: string;
  attachedNodes: THREE.Object3D[];
}

const gltfLoader = new GLTFLoader();
const missingGlbCache = new Set<string>();
const gltfPromiseCache = new Map<string, Promise<GLTF | null>>();

/**
 * Loads `.glb` OR multi-file `.gltf` (with external `.bin` & `.png` textures) cleanly via `gltfLoader.loadAsync`,
 * after verifying the URL does not return Vite's `text/html` SPA fallback.
 */
export async function tryLoadGltfAsset(url: string): Promise<GLTF | null> {
  if (!url || missingGlbCache.has(url)) return null;
  const cached = gltfPromiseCache.get(url);
  if (cached) return cached;

  const task = (async (): Promise<GLTF | null> => {
    try {
      const headRes = await fetch(url, { method: 'HEAD' });
      if (!headRes.ok) {
        missingGlbCache.add(url);
        return null;
      }
      const ct = (headRes.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) {
        missingGlbCache.add(url);
        return null;
      }
      const loaded = await gltfLoader.loadAsync(url);
      return loaded;
    } catch {
      missingGlbCache.add(url);
      return null;
    }
  })();

  gltfPromiseCache.set(url, task);
  return task;
}

/**
 * Loads & caches the 43 animations from `UAL2_Standard.glb`, plus synthesizes a clean non-carrying Run clip
 * and maps our 7 canonical Avatar Studio actions (`Idle`, `Walk`, `Run`, `PlaceBomb`, `Hit`, `Victory`, `Defeat`)
 * directly to the Universal rig bones!
 */
let cachedUalClipsPromise: Promise<THREE.AnimationClip[]> | null = null;

function loadUniversalAnimationClips(): Promise<THREE.AnimationClip[]> {
  if (cachedUalClipsPromise) return cachedUalClipsPromise;

  cachedUalClipsPromise = (async () => {
    const gltf = await tryLoadGltfAsset(UAL2_LIBRARY_PATH);
    if (!gltf || !gltf.animations || gltf.animations.length === 0) {
      return [];
    }

    const srcClips = gltf.animations;
    const findClip = (names: string[]): THREE.AnimationClip | undefined => {
      for (const n of names) {
        const hit = srcClips.find((c) => c.name.toLowerCase() === n.toLowerCase());
        if (hit) return hit;
      }
      return undefined;
    };

    const aliasAs = (
      src: THREE.AnimationClip | undefined,
      targetName: AvatarAnimationClipName,
      timeScale = 1,
      stripUpperArmCarry = false
    ): THREE.AnimationClip | null => {
      if (!src) return null;
      let tracks = src.tracks.map((t) => t.clone());

      // For Walk/Run derived from Walk_Carry_Loop, optionally relax upper-arm carry tracks
      // or speed up timestamps for energetic arcade Run!
      if (stripUpperArmCarry) {
        tracks = tracks.filter(
          (t) =>
            !t.name.startsWith('lowerarm_') &&
            !t.name.startsWith('hand_')
        );
      }

      if (timeScale !== 1) {
        for (const tr of tracks) {
          for (let i = 0; i < tr.times.length; i++) {
            tr.times[i] = tr.times[i] / timeScale;
          }
        }
      }

      return new THREE.AnimationClip(targetName, src.duration / timeScale, tracks);
    };

    const mapped: THREE.AnimationClip[] = [];

    const idle = aliasAs(
      findClip(['Idle_No_Loop', 'Idle_FoldArms_Loop', 'Idle_Rail_Loop']),
      'Idle'
    );
    if (idle) mapped.push(idle);

    const walk = aliasAs(
      findClip(['Walk_Carry_Loop', 'Zombie_Walk_Fwd_Loop']),
      'Walk',
      1.0,
      true
    );
    if (walk) mapped.push(walk);

    const run = aliasAs(
      findClip(['Shield_Dash', 'Walk_Carry_Loop', 'Sword_Dash']),
      'Run',
      1.35,
      true
    );
    if (run) mapped.push(run);

    const placeBomb = aliasAs(
      findClip(['Farm_PlantSeed', 'OverhandThrow', 'Chest_Open']),
      'PlaceBomb'
    );
    if (placeBomb) mapped.push(placeBomb);

    const hit = aliasAs(
      findClip(['Hit_Knockback', 'Idle_Shield_Break']),
      'Hit'
    );
    if (hit) mapped.push(hit);

    const victory = aliasAs(
      findClip(['Yes', 'Idle_Rail_Call', 'Consume']),
      'Victory'
    );
    if (victory) mapped.push(victory);

    const defeat = aliasAs(
      findClip(['Zombie_Idle_Loop', 'Idle_Shield_Break']),
      'Defeat'
    );
    if (defeat) mapped.push(defeat);

    return [...mapped, ...srcClips];
  })();

  return cachedUalClipsPromise;
}

/**
 * Recursively disposes Three.js geometries & materials (preserving shared cached GLTF textures).
 */
export function disposeObject3D(obj: THREE.Object3D | null | undefined, disposeTextures = false): void {
  if (!obj) return;
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (disposeTextures) {
          const std = m as THREE.MeshStandardMaterial;
          std.map?.dispose();
          std.emissiveMap?.dispose();
          std.normalMap?.dispose();
          std.roughnessMap?.dispose();
        }
        m.dispose();
      }
    }
  });
}

export function cloneGltfSceneWithSkinnedMeshes(sourceScene: THREE.Object3D): {
  clonedRoot: THREE.Object3D;
  rawBonesByName: Map<string, THREE.Bone>;
  primarySkeleton: THREE.Skeleton | null;
} {
  // Use SkeletonUtils-equivalent deep clone so SkinnedMeshes & Bones stay properly linked
  const sourceLookup = new Map<THREE.Object3D, THREE.Object3D>();
  const clonedRoot = sourceScene.clone(true);

  const traversePair = (a: THREE.Object3D, b: THREE.Object3D) => {
    sourceLookup.set(a, b);
    for (let i = 0; i < a.children.length; i++) {
      if (a.children[i] && b.children[i]) {
        traversePair(a.children[i], b.children[i]);
      }
    }
  };
  traversePair(sourceScene, clonedRoot);

  const rawBonesByName = new Map<string, THREE.Bone>();
  let primarySkeleton: THREE.Skeleton | null = null;

  clonedRoot.traverse((node) => {
    if ((node as THREE.Bone).isBone || node.type === 'Bone') {
      rawBonesByName.set(node.name, node as THREE.Bone);
    }
  });

  sourceScene.traverse((srcNode) => {
    const srcSkinned = srcNode as THREE.SkinnedMesh;
    if (!srcSkinned.isSkinnedMesh) return;

    const dstSkinned = sourceLookup.get(srcNode) as THREE.SkinnedMesh;
    const srcSkeleton = srcSkinned.skeleton;
    const dstBones = srcSkeleton.bones.map(
      (b) => (sourceLookup.get(b) as THREE.Bone) || rawBonesByName.get(b.name) || b
    );
    const dstSkeleton = new THREE.Skeleton(dstBones, srcSkeleton.boneInverses.map((m) => m.clone()));
    dstSkinned.bind(dstSkeleton, srcSkinned.bindMatrix.clone());
    dstSkinned.frustumCulled = false;

    if (!primarySkeleton || dstBones.length > primarySkeleton.bones.length) {
      primarySkeleton = dstSkeleton;
    }
  });

  return { clonedRoot, rawBonesByName, primarySkeleton };
}

/**
 * Loads the real Male or Female Universal Base Character `.gltf` and binds the `UAL2_Standard.glb` animations.
 */
export async function loadBaseAvatarRig(baseDef: BaseAvatarDefinition): Promise<LoadedAvatarRig> {
  const [gltf, ualClips] = await Promise.all([
    tryLoadGltfAsset(baseDef.modelPath),
    loadUniversalAnimationClips(),
  ]);

  const rootGroup = new THREE.Group();
  rootGroup.name = `Avatar_${baseDef.avatarId}`;

  // Prop arcade bomb attached to RightHand during PlaceBomb animation
  const propBombGroup = new THREE.Group();
  propBombGroup.name = 'PropArcadeBomb';
  propBombGroup.visible = false;
  const bombBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 18, 16),
    new THREE.MeshStandardMaterial({
      color: '#1e293b',
      roughness: 0.35,
      metalness: 0.25,
      emissive: new THREE.Color('#0ea5e9'),
      emissiveIntensity: 0.25,
    })
  );
  const bombFuse = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.065, 10),
    new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: new THREE.Color('#f97316'),
      emissiveIntensity: 0.85,
    })
  );
  bombFuse.position.set(0, 0.11, 0);
  propBombGroup.add(bombBody, bombFuse);
  // In Universal rig, hand_r local +Y points down the fingers
  propBombGroup.position.set(0, 0.12, 0.08);

  if (gltf) {
    const { clonedRoot, rawBonesByName, primarySkeleton } = cloneGltfSceneWithSkinnedMeshes(
      gltf.scene
    );

    clonedRoot.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // Quaternius glTFs include Blender mask vertex colors (`COLOR_0`) that darken skin/eyebrows in Three.js
        if (mesh.geometry?.attributes?.color) {
          mesh.geometry.deleteAttribute('color');
        }
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          const std = m as THREE.MeshStandardMaterial;
          std.vertexColors = false;
          // Tint default eyebrows warm dark brown instead of raw grey texture
          if (std.name?.startsWith('MI_Hair')) {
            std.color = new THREE.Color('#3b2314');
          }
          std.needsUpdate = true;
        }
      }
    });

    const nodeByName = new Map<string, THREE.Object3D>();
    clonedRoot.traverse((n) => {
      if (n.name) nodeByName.set(n.name, n);
    });

    const bones = {} as Record<IrisBoneName, THREE.Object3D>;
    for (const canonical of IRIS_RIG_BONE_NAMES) {
      const aliases = UNIVERSAL_BONE_ALIASES[canonical];
      let found: THREE.Object3D | undefined;
      for (const alias of aliases) {
        found = rawBonesByName.get(alias) ?? nodeByName.get(alias);
        if (found) break;
      }
      bones[canonical] = found ?? clonedRoot;
    }

    rootGroup.add(clonedRoot);
    bones.RightHand.add(propBombGroup);

    const allClips = [...ualClips, ...(gltf.animations ?? [])];

    return {
      rootGroup,
      bones,
      rawBonesByName,
      primarySkeleton,
      clips: allClips,
      isPlaceholder: false,
      sourcePath: baseDef.modelPath,
      propBombGroup,
    };
  }

  // Emergency minimal fallback if glTF file was deleted manually
  const fallbackBones = {} as Record<IrisBoneName, THREE.Object3D>;
  for (const name of IRIS_RIG_BONE_NAMES) {
    fallbackBones[name] = rootGroup;
  }
  return {
    rootGroup,
    bones: fallbackBones,
    rawBonesByName: new Map(),
    primarySkeleton: null,
    clips: ualClips,
    isPlaceholder: true,
    sourcePath: baseDef.modelPath,
    propBombGroup,
  };
}

/**
 * Attaches a 3D Hairstyle (`SkinnedMesh` glTF from Universal Base Characters) or Modular 3D Garment (`.glb`)
 * directly onto the shared Universal Humanoid skeleton so every piece deforms & moves with all UAL2 animations!
 */
export async function attachClothingItemToRig(
  rig: LoadedAvatarRig,
  item: AvatarItem,
  isFemale: boolean
): Promise<LoadedClothingAttachment> {
  // For form-fitting SkinnedMesh garments (top, jacket, bottom, shoes), load the gender-tailored `.glb`!
  const isBodyFittedSlot =
    item.slot === 'top' ||
    item.slot === 'jacket' ||
    item.slot === 'bottom' ||
    item.slot === 'shoes';
  const candidatePath =
    isFemale && isBodyFittedSlot && item.modelPath.endsWith('.glb')
      ? item.modelPath.replace(/\.glb$/, '_female.glb')
      : item.modelPath;

  const gltf = (await tryLoadGltfAsset(candidatePath)) ?? (await tryLoadGltfAsset(item.modelPath));
  const attachedNodes: THREE.Object3D[] = [];

  if (gltf) {
    const { clonedRoot } = cloneGltfSceneWithSkinnedMeshes(gltf.scene);

    // Apply rich hair color tint onto Quaternius greyscale `T_Hair_*_BaseColor.png` hairstyles & beard!
    const isQuaterniusHairGltf = item.modelPath.endsWith('.gltf');
    const hairTint = new THREE.Color(item.placeholderStyle.primaryColor);

    const skinnedMeshes: THREE.SkinnedMesh[] = [];
    clonedRoot.traverse((child) => {
      const sm = child as THREE.SkinnedMesh;
      if (sm.isSkinnedMesh) {
        skinnedMeshes.push(sm);
      }
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (isQuaterniusHairGltf) {
          if (mesh.geometry?.attributes?.color) {
            mesh.geometry.deleteAttribute('color');
          }
          const clonedMats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).map(
            (m) => {
              const cm = (m as THREE.MeshStandardMaterial).clone();
              cm.vertexColors = false;
              cm.color = hairTint;
              return cm;
            }
          );
          mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
        }
      }
    });

    if (skinnedMeshes.length > 0 && rig.rawBonesByName.size > 0) {
      // Rebind every SkinnedMesh bone directly to the live base character's animated bones by name!
      for (const sm of skinnedMeshes) {
        const oldSkel = sm.skeleton;
        const reboundBones = oldSkel.bones.map(
          (b) => rig.rawBonesByName.get(b.name) || b
        );
        const newSkel = new THREE.Skeleton(
          reboundBones,
          oldSkel.boneInverses.map((inv) => inv.clone())
        );
        // Attach the SkinnedMesh cleanly under the character rootGroup while discarding its duplicate idle armature bones
        const worldBind = sm.bindMatrix.clone();
        rig.rootGroup.add(sm);
        sm.bind(newSkel, worldBind);
        sm.frustumCulled = false;
        attachedNodes.push(sm);
      }

      return {
        slot: item.slot,
        itemId: item.itemId,
        isPlaceholder: false,
        sourcePath: item.modelPath,
        attachedNodes,
      };
    }

    // 2. Multi-limb bone-bound modular garment `.glb` (`Bind_<BoneName>` or `userData.attachBone`)
    const boundParts: Array<{ boneName: IrisBoneName; part: THREE.Object3D }> = [];
    for (const child of [...clonedRoot.children]) {
      const metaBone = child.userData?.attachBone as string | undefined;
      const nameBone = child.name.startsWith('Bind_') ? child.name.slice(5) : undefined;
      const resolved = (metaBone || nameBone) as IrisBoneName | undefined;
      if (resolved && resolved in rig.bones) {
        boundParts.push({ boneName: resolved, part: child });
      }
    }

    if (boundParts.length > 0) {
      for (const { boneName, part } of boundParts) {
        part.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            c.castShadow = true;
            c.receiveShadow = true;
          }
        });
        rig.bones[boneName].add(part);
        attachedNodes.push(part);
      }
    } else {
      const targetBone: IrisBoneName =
        item.slot === 'hair' || item.slot === 'hat' || item.slot === 'glasses' || item.slot === 'faceAccessory'
          ? 'Head'
          : item.slot === 'backAccessory' || item.slot === 'top' || item.slot === 'jacket'
          ? 'Chest'
          : item.slot === 'bottom'
          ? 'Hips'
          : 'Root';
      rig.bones[targetBone].add(clonedRoot);
      attachedNodes.push(clonedRoot);
    }

    return {
      slot: item.slot,
      itemId: item.itemId,
      isPlaceholder: false,
      sourcePath: item.modelPath,
      attachedNodes,
    };
  }

  return {
    slot: item.slot,
    itemId: item.itemId,
    isPlaceholder: true,
    sourcePath: item.modelPath,
    attachedNodes,
  };
}

export function detachClothingAttachment(att: LoadedClothingAttachment | undefined): void {
  if (!att) return;
  for (const node of att.attachedNodes) {
    node.parent?.remove(node);
    disposeObject3D(node, false);
  }
}

export function resolveAnimationClip(
  clips: THREE.AnimationClip[],
  desired: AvatarAnimationClipName
): { clip: THREE.AnimationClip | null; usedFallback: boolean } {
  if (clips.length === 0) return { clip: null, usedFallback: true };
  const exact = clips.find((c) => c.name.toLowerCase() === desired.toLowerCase());
  if (exact) return { clip: exact, usedFallback: false };
  const idle = clips.find((c) => c.name.toLowerCase() === 'idle') ?? clips[0];
  return { clip: idle, usedFallback: true };
}
