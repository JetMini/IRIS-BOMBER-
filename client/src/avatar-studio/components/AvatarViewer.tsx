import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { getBaseAvatarById } from '../data/characters';
import { getAvatarItemById } from '../data/clothingItems';
import {
  attachClothingItemToRig,
  detachClothingAttachment,
  disposeObject3D,
  loadBaseAvatarRig,
  resolveAnimationClip,
  type LoadedAvatarRig,
  type LoadedClothingAttachment,
} from '../services/avatarLoader';
import {
  SKELETON_STANDARD_VERSION,
  type AvatarAnimationClipName,
  type AvatarCameraPreset,
} from '../types/avatar';
import type { EquipmentSlot, EquippedItemsMap } from '../types/clothing';

export interface AvatarViewerProps {
  avatarId: string;
  equippedItems: EquippedItemsMap;
  isPreviewingUnowned?: boolean;
  previewItemNameTh?: string;
}

const ANIMATION_BUTTONS: Array<{ id: AvatarAnimationClipName; labelTh: string; icon: string }> = [
  { id: 'Idle', labelTh: 'ยืนปกติ (Idle)', icon: '🧍' },
  { id: 'Walk', labelTh: 'เดิน (Walk)', icon: '🚶' },
  { id: 'Run', labelTh: 'วิ่ง (Run)', icon: '🏃' },
  { id: 'PlaceBomb', labelTh: 'วางระเบิด', icon: '💣' },
  { id: 'Hit', labelTh: 'โดนโจมตี', icon: '💥' },
  { id: 'Victory', labelTh: 'ชนะ!', icon: '🏆' },
  { id: 'Defeat', labelTh: 'แพ้', icon: '💫' },
];

const ALL_SLOTS: EquipmentSlot[] = [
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

export const AvatarViewer: React.FC<AvatarViewerProps> = ({
  avatarId,
  equippedItems,
  isPreviewingUnowned = false,
  previewItemNameTh,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rigRef = useRef<LoadedAvatarRig | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);
  const attachmentsRef = useRef<Partial<Record<EquipmentSlot, LoadedClothingAttachment>>>({});
  const equippedRef = useRef<EquippedItemsMap>(equippedItems);
  equippedRef.current = equippedItems;

  const [activeClip, setActiveClip] = useState<AvatarAnimationClipName>('Idle');
  const [cameraPreset, setCameraPreset] = useState<AvatarCameraPreset>('front');
  const [isAvatarPlaceholder, setIsAvatarPlaceholder] = useState<boolean>(true);
  const [placeholderSlotCount, setPlaceholderSlotCount] = useState<number>(0);
  const [rigReadyVersion, setRigReadyVersion] = useState<number>(0);

  const activeClipRef = useRef<AvatarAnimationClipName>(activeClip);
  activeClipRef.current = activeClip;

  // 1. Initialize Three.js Studio Scene, Lighting, Shadows, Pedestal & OrbitControls once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(280, container.clientWidth);
    const height = Math.max(340, container.clientHeight);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 30);
    camera.position.set(0, 1.15, 3.65);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // OrbitControls: 360-degree mouse & mobile touch drag, smooth zoom, clamped polar angles (no upside-down flip!)
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.92, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 1.9;
    controls.maxDistance = 5.4;
    controls.minPolarAngle = Math.PI * 0.18; // Prevent flipping over top
    controls.maxPolarAngle = Math.PI * 0.56; // Prevent flipping below studio floor
    controls.update();
    controlsRef.current = controls;

    // Smooth 3-point Arcade Studio Lighting
    const hemiLight = new THREE.HemisphereLight('#e0f2fe', '#1e1b4b', 1.25);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#ffffff', 1.75);
    keyLight.position.set(2.4, 3.8, 2.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimCyan = new THREE.DirectionalLight('#38bdf8', 0.95);
    rimCyan.position.set(-2.6, 2.1, -2.2);
    scene.add(rimCyan);

    const rimPink = new THREE.DirectionalLight('#f472b6', 0.65);
    rimPink.position.set(2.4, 1.4, -2.0);
    scene.add(rimPink);

    // Glowing Arcade Studio Stage Pedestal
    const pedestalGroup = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.96, 0.09, 44),
      new THREE.MeshStandardMaterial({
        color: '#0f172a',
        roughness: 0.35,
        metalness: 0.35,
      })
    );
    disc.position.set(0, -0.045, 0);
    disc.receiveShadow = true;

    const neonRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.87, 0.018, 12, 56),
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#06b6d4',
        emissiveIntensity: 0.9,
        roughness: 0.2,
      })
    );
    neonRing.rotation.x = Math.PI / 2;
    neonRing.position.set(0, 0.002, 0);

    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.01, 10, 48),
      new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#a855f7',
        emissiveIntensity: 0.75,
        roughness: 0.2,
      })
    );
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.set(0, 0.004, 0);

    pedestalGroup.add(disc, neonRing, innerRing);
    scene.add(pedestalGroup);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, entry.contentRect.width);
        const h = Math.max(300, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Main Render & Animation Loop (pauses automatically when browser tab is hidden)
    let rafId = 0;
    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      mixerRef.current?.update(dt);

      // Rotate any orbiting special effect attachment smoothly
      const fxAtt = attachmentsRef.current.specialEffect;
      if (fxAtt) {
        for (const node of fxAtt.attachedNodes) {
          node.rotation.y += dt * 1.35;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      mixerRef.current?.stopAllAction();
      for (const slot of ALL_SLOTS) {
        detachClothingAttachment(attachmentsRef.current[slot]);
      }
      attachmentsRef.current = {};
      if (rigRef.current) {
        scene.remove(rigRef.current.rootGroup);
        disposeObject3D(rigRef.current.rootGroup);
        rigRef.current = null;
      }
      disposeObject3D(pedestalGroup);
      renderer.dispose();
    };
  }, []);

  // 2. Load / Switch Base Male or Female Avatar Rig (keeps camera & immediately syncs clothing)
  useEffect(() => {
    let cancelled = false;
    const scene = sceneRef.current;
    if (!scene) return;

    const baseDef = getBaseAvatarById(avatarId);

    (async () => {
      const loadedRig = await loadBaseAvatarRig(baseDef);
      if (cancelled) {
        disposeObject3D(loadedRig.rootGroup);
        return;
      }

      // Clean up previous base rig & attachments before mounting new base rig
      mixerRef.current?.stopAllAction();
      for (const slot of ALL_SLOTS) {
        detachClothingAttachment(attachmentsRef.current[slot]);
      }
      attachmentsRef.current = {};
      if (rigRef.current) {
        scene.remove(rigRef.current.rootGroup);
        disposeObject3D(rigRef.current.rootGroup);
      }

      rigRef.current = loadedRig;
      scene.add(loadedRig.rootGroup);
      setIsAvatarPlaceholder(loadedRig.isPlaceholder);

      const mixer = new THREE.AnimationMixer(loadedRig.rootGroup);
      mixerRef.current = mixer;

      const { clip } = resolveAnimationClip(loadedRig.clips, activeClipRef.current);
      loadedRig.propBombGroup.visible = activeClipRef.current === 'PlaceBomb';
      if (clip) {
        const action = mixer.clipAction(clip);
        action.play();
        currentActionRef.current = action;
      }

      // Trigger modular clothing reconciliation for the newly mounted rig
      setRigReadyVersion((v) => v + 1);
    })();

    return () => {
      cancelled = true;
    };
  }, [avatarId]);

  // 3. Reconcile Modular 10-Slot Clothing Attachments incrementally (avatar stays visible while swapping clothes!)
  useEffect(() => {
    let cancelled = false;
    const rig = rigRef.current;
    if (!rig) return;

    const baseDef = getBaseAvatarById(avatarId);
    const isFemale = baseDef.gender === 'female';

    (async () => {
      for (const slot of ALL_SLOTS) {
        const desiredItemId = equippedItems[slot] ?? null;
        const currentAtt = attachmentsRef.current[slot];

        if ((currentAtt?.itemId ?? null) === desiredItemId) {
          continue; // Unchanged slot — zero reload or flicker!
        }

        // Detach & dispose old item occupying this slot (prevents duplicate clothing in same slot)
        if (currentAtt) {
          detachClothingAttachment(currentAtt);
          delete attachmentsRef.current[slot];
        }

        if (desiredItemId) {
          const itemDef = getAvatarItemById(desiredItemId);
          if (itemDef) {
            const newAtt = await attachClothingItemToRig(rig, itemDef, isFemale);
            if (cancelled || rigRef.current !== rig || (equippedRef.current[slot] ?? null) !== desiredItemId) {
              detachClothingAttachment(newAtt);
              continue;
            }
            attachmentsRef.current[slot] = newAtt;
          }
        }
      }

      if (!cancelled) {
        const count = Object.values(attachmentsRef.current).filter((a) => a?.isPlaceholder).length;
        setPlaceholderSlotCount(count);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [equippedItems, avatarId, rigReadyVersion]);

  // 4. Switch Animation Clips smoothly (Idle, Walk, Run, PlaceBomb, Hit, Victory, Defeat)
  useEffect(() => {
    const rig = rigRef.current;
    const mixer = mixerRef.current;
    if (!rig || !mixer) return;

    const { clip } = resolveAnimationClip(rig.clips, activeClip);
    rig.propBombGroup.visible = activeClip === 'PlaceBomb';
    if (!clip) return;

    const nextAction = mixer.clipAction(clip);
    if (currentActionRef.current && currentActionRef.current !== nextAction) {
      currentActionRef.current.fadeOut(0.18);
    }
    nextAction.reset().fadeIn(0.18).play();
    currentActionRef.current = nextAction;
  }, [activeClip]);

  // Camera Preset & Zoom Helpers
  const applyCameraPreset = (preset: AvatarCameraPreset) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;

    const dist = cam.position.distanceTo(ctrl.target);
    const r = Math.min(4.8, Math.max(2.3, dist));
    ctrl.target.set(0, 0.92, 0);

    if (preset === 'front') {
      cam.position.set(0, 1.15, 3.65);
    } else if (preset === 'side') {
      cam.position.set(r, 1.12, 0);
    } else if (preset === 'back') {
      cam.position.set(0, 1.15, -r);
    }
    ctrl.update();
    setCameraPreset(preset);
  };

  const adjustZoom = (delta: number) => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const dir = new THREE.Vector3().subVectors(cam.position, ctrl.target);
    const nextLen = Math.min(ctrl.maxDistance, Math.max(ctrl.minDistance, dir.length() + delta));
    dir.setLength(nextLen);
    cam.position.copy(ctrl.target).add(dir);
    ctrl.update();
  };

  return (
    <div className="as-viewer-shell">
      {/* Top Overlay: Rig Standard & Honest Placeholder Status Badge */}
      <div className="as-viewer-topbar">
        <div className="as-rig-pill">
          <span className="as-dot-cyan" />
          <span>Rig: {SKELETON_STANDARD_VERSION}</span>
        </div>

        {isAvatarPlaceholder || placeholderSlotCount > 0 ? (
          <div
            className="as-placeholder-badge"
            title="ขณะนี้กำลังแสดงหุ่น 3D Placeholder ชั่วคราว สามารถนำไฟล์ .glb จริงมาวางในโฟลเดอร์ public/assets/ เพื่อแทนที่ได้ทันที"
          >
            ⚠️ โหมดหุ่น 3D Placeholder ชั่วคราว
          </div>
        ) : (
          <div
            className="as-rig-pill"
            style={{ borderColor: 'rgba(74, 222, 128, 0.65)', color: '#86efac' }}
            title="โหลดโมเดล .GLB และเสื้อผ้า 3D จากโฟลเดอร์ public/assets/ สำเร็จครบทุกชิ้น"
          >
            ✅ โหลดโมเดล 3D .GLB จริงครบทุกชิ้น
          </div>
        )}
      </div>

      {/* Unowned Item Try-On Banner */}
      {isPreviewingUnowned && previewItemNameTh && (
        <div className="as-tryon-banner">
          👁️ กำลังทดลองสวมใส่ (Preview): <b>{previewItemNameTh}</b> — ซื้อเพื่อปลดล็อกใช้งานจริง
        </div>
      )}

      {/* Interactive Three.js Canvas Mount */}
      <div
        ref={mountRef}
        className="as-canvas-mount"
        onPointerDown={() => {
          if (cameraPreset !== 'free') setCameraPreset('free');
        }}
      />

      {/* Camera View Presets, Zoom & Reset Controls */}
      <div className="as-camera-toolbar">
        <div className="as-cam-group">
          <button
            type="button"
            className={`as-cam-btn ${cameraPreset === 'front' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('front')}
          >
            ด้านหน้า
          </button>
          <button
            type="button"
            className={`as-cam-btn ${cameraPreset === 'side' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('side')}
          >
            ด้านข้าง
          </button>
          <button
            type="button"
            className={`as-cam-btn ${cameraPreset === 'back' ? 'active' : ''}`}
            onClick={() => applyCameraPreset('back')}
          >
            ด้านหลัง
          </button>
        </div>

        <div className="as-cam-group">
          <button
            type="button"
            className="as-cam-btn"
            onClick={() => adjustZoom(-0.45)}
            title="ซูมเข้า (Zoom In)"
          >
            <ZoomIn size={15} />
          </button>
          <button
            type="button"
            className="as-cam-btn"
            onClick={() => adjustZoom(0.45)}
            title="ซูมออก (Zoom Out)"
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            className="as-cam-btn"
            onClick={() => applyCameraPreset('front')}
            title="รีเซ็ตมุมกล้อง (Reset Camera)"
          >
            <RotateCcw size={15} /> รีเซ็ตมุมกล้อง
          </button>
        </div>
      </div>

      {/* 7-Clip Animation Controller Bar */}
      <div className="as-anim-toolbar">
        {ANIMATION_BUTTONS.map((anim) => (
          <button
            key={anim.id}
            type="button"
            className={`as-anim-chip ${activeClip === anim.id ? 'active' : ''}`}
            onClick={() => setActiveClip(anim.id)}
          >
            <span>{anim.icon}</span>
            <span>{anim.labelTh}</span>
          </button>
        ))}
      </div>

      <div className="as-viewer-hint">
        🖱️ ลากเมาส์หรือนิ้วเพื่อหมุนตัวละคร 360° • เลื่อนลูกกลิ้งเพื่อซูมเข้า-ออก
      </div>
    </div>
  );
};
