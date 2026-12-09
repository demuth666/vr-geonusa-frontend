import { useEffect, useRef, useState } from 'react';
import 'aframe';
import type { PanoramaNode } from '@/types/api';
import Hotspot from '@/vr/navigation/Hotspot';
import GeometryHintBox from '@/vr/ml/GeometryHintBox';
import Spinner from '@/components/Spinner';
import { useUiStore } from '@/store/uiStore';
import { povFromCameraRotation, wrapYawDeg } from '@/vr/ml/povMatch';

const CONTROLLER_RAYCASTER = 'objects: .clickable; far: 25; lineColor: #00e5ff; lineOpacity: 0.85';
const SNAP_TURN_DEG = 30;
const THUMBSTICK_TRIGGER_THRESHOLD = 0.7;
const THUMBSTICK_RESET_THRESHOLD = 0.3;

interface Props {
  node: PanoramaNode;
  onNavigate: (targetNodeId: string) => void;
  /** dipanggil host (ExplorePage) supaya identifikasi bisa mengambil screenshot + sudut kamera saat ini. */
  onSceneRef?: (sceneEl: any, cameraEl: any) => void;
  /** dipanggil berkala ketika arah POV kamera siswa berubah. */
  onPovChange?: (yaw: number, pitch: number) => void;
  activeHintId?: string | null;
  showHints?: boolean;
  onSelectHint?: (hint: import('@/types/api').PanoramaGeometryHint) => void;
}

/**
 * Lapisan WebXR/A-Frame murni untuk render panorama + navigasi hotspot.
 * Tidak tahu apa-apa soal learning session / API — itu tanggung jawab
 * ExplorePage. <a-scene> dipertahankan tetap ter-mount saat pindah node
 * agar sesi WebXR + controller headset (mis. Meta Quest 2 / BoboVR M2 Pro)
 * tidak terputus keluar dari mode VR.
 */
export default function PanoramaScene({
  node,
  onNavigate,
  onSceneRef,
  onPovChange,
  activeHintId,
  showHints = true,
  onSelectHint,
}: Props) {
  const sceneRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const leftControllerRef = useRef<any>(null);
  const rightControllerRef = useRef<any>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<any>(null);
  // Simpan id node yang texture-nya SUDAH termuat, bukan boolean. Dengan
  // begitu status "loaded" otomatis false begitu node berganti (dihitung saat
  // render, tanpa effect reset yang bisa kalah balapan dengan event texture).
  const [loadedNodeId, setLoadedNodeId] = useState<string | null>(null);
  const [isVrMode, setIsVrMode] = useState(false);
  const [hasVrController, setHasVrController] = useState(false);
  const [rigYaw, setRigYaw] = useState(node.initial_yaw);
  const rigYawRef = useRef(node.initial_yaw);
  const connectedHandsRef = useRef<Set<'left' | 'right'>>(new Set());
  const thumbstickSnappedRef = useRef<Record<'left' | 'right', boolean>>({
    left: false,
    right: false,
  });
  const textureLoaded = loadedNodeId === node.id;
  const setLastCamera = useUiStore((s) => s.setLastCamera);

  useEffect(() => {
    rigYawRef.current = rigYaw;
  }, [rigYaw]);

  // Reset arah awal kamera/rig tiap pindah node panorama tanpa membongkar
  // <a-scene>, supaya sesi WebXR tetap aktif.
  useEffect(() => {
    setRigYaw(node.initial_yaw);
    rigYawRef.current = node.initial_yaw;

    const lookControls = cameraRef.current?.components?.['look-controls'];
    if (lookControls?.yawObject && lookControls?.pitchObject) {
      lookControls.yawObject.rotation.y = 0;
      lookControls.pitchObject.rotation.x = (node.initial_pitch * Math.PI) / 180;
    }
  }, [node.id, node.initial_pitch, node.initial_yaw]);

  // PRD #26/#47: spinner mengikuti texture panorama (a-sky), bukan event
  // 'loaded' scene. Listener dipasang SEKALI di wrapper div dan menangkap
  // event 'materialtextureloaded' yang bubble dari <a-sky>.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const handleTextureLoaded = (e: Event) => {
      const target = e.target as Element | null;
      const nodeId = target?.getAttribute?.('data-node-id');
      if (nodeId) setLoadedNodeId(nodeId);
    };
    wrapper.addEventListener('materialtextureloaded', handleTextureLoaded);
    return () => wrapper.removeEventListener('materialtextureloaded', handleTextureLoaded);
  }, []);

  // Fallback: A-Frame tidak meng-emit event saat texture gagal dimuat.
  // Jangan biarkan spinner menutup layar selamanya.
  useEffect(() => {
    const timer = setTimeout(() => setLoadedNodeId(node.id), 15000);
    return () => clearTimeout(timer);
  }, [node.id]);

  // PRD #50: lepas texture panorama lama saat pindah node / unmount supaya
  // memori GPU tidak menumpuk walau <a-scene> tetap ter-mount.
  useEffect(() => {
    const sky = skyRef.current;
    return () => {
      const mesh = sky?.getObject3D?.('mesh');
      const material = mesh?.material;
      material?.map?.dispose?.();
      material?.dispose?.();
    };
  }, [node.id]);

  useEffect(() => {
    const sceneEl = sceneRef.current;
    if (sceneEl && cameraRef.current) {
      onSceneRef?.(sceneEl, cameraRef.current);
    }
  }, [onSceneRef, node.id]);

  useEffect(() => {
    const sceneEl = sceneRef.current;
    if (!sceneEl?.addEventListener) return;
    const onEnterVr = () => setIsVrMode(true);
    const onExitVr = () => {
      setIsVrMode(false);
      connectedHandsRef.current.clear();
      setHasVrController(false);
    };
    sceneEl.addEventListener('enter-vr', onEnterVr);
    sceneEl.addEventListener('exit-vr', onExitVr);
    return () => {
      sceneEl.removeEventListener('enter-vr', onEnterVr);
      sceneEl.removeEventListener('exit-vr', onExitVr);
    };
  }, []);

  // Lacak koneksi controller WebXR (kiri/kanan) + snap-turn lewat thumbstick
  // agar controller headset bisa menunjuk, klik trigger, dan menoleh nyaman.
  useEffect(() => {
    const hands: Array<{ hand: 'left' | 'right'; el: any }> = [
      { hand: 'left', el: leftControllerRef.current },
      { hand: 'right', el: rightControllerRef.current },
    ];
    const cleanups: Array<() => void> = [];

    for (const { hand, el } of hands) {
      if (!el?.addEventListener) continue;

      const onConnected = () => {
        connectedHandsRef.current.add(hand);
        setHasVrController(true);
      };
      const onDisconnected = () => {
        connectedHandsRef.current.delete(hand);
        setHasVrController(connectedHandsRef.current.size > 0);
      };
      const onThumbstickMoved = (evt: Event) => {
        const detail = (evt as CustomEvent<{ x?: number; y?: number }>).detail;
        const x = detail?.x ?? 0;
        const y = detail?.y ?? 0;
        if (Math.abs(x) < THUMBSTICK_RESET_THRESHOLD) {
          thumbstickSnappedRef.current[hand] = false;
          return;
        }
        if (
          !thumbstickSnappedRef.current[hand] &&
          Math.abs(x) >= THUMBSTICK_TRIGGER_THRESHOLD &&
          Math.abs(x) > Math.abs(y)
        ) {
          thumbstickSnappedRef.current[hand] = true;
          const deltaYaw = x > 0 ? -SNAP_TURN_DEG : SNAP_TURN_DEG;
          setRigYaw((prev) => wrapYawDeg(prev + deltaYaw));
        }
      };

      el.addEventListener('controllerconnected', onConnected);
      el.addEventListener('controllerdisconnected', onDisconnected);
      el.addEventListener('thumbstickmoved', onThumbstickMoved);
      cleanups.push(() => {
        el.removeEventListener('controllerconnected', onConnected);
        el.removeEventListener('controllerdisconnected', onDisconnected);
        el.removeEventListener('thumbstickmoved', onThumbstickMoved);
      });
    }

    return () => {
      for (const cleanup of cleanups) cleanup();
    };
  }, []);

  // Catat yaw/pitch terakhir + kabari ExplorePage saat POV berubah agar
  // notifikasi deteksi geometri otomatis muncul tanpa call ML per frame.
  useEffect(() => {
    onPovChange?.(node.initial_yaw, node.initial_pitch);
    let ticks = 0;
    const interval = setInterval(() => {
      const rot = cameraRef.current?.getAttribute?.('rotation');
      if (!rot) return;
      const worldRotY = (rot.y ?? 0) + rigYawRef.current;
      ticks += 1;
      if (ticks % 4 === 0) {
        setLastCamera(worldRotY, rot.x);
      }
      const pov = povFromCameraRotation(rot.x ?? 0, worldRotY);
      onPovChange?.(pov.yaw, pov.pitch);
    }, 250);
    return () => clearInterval(interval);
  }, [node.id, node.initial_pitch, node.initial_yaw, onPovChange, setLastCamera]);

  // Gaze fuse hanya dipakai sebagai fallback headset VR tanpa controller
  // (mis. Cardboard). Begitu controller WebXR terhubung, laser-controls mengambil alih.
  const useGazeFuse = isVrMode && !hasVrController;
  const hideGazeCursor = isVrMode && hasVrController;

  return (
    <div ref={wrapperRef} className="vr-stage">
      {/* Loading texture: #loading-bar + #tour-fade LFS (vr.css). */}
      <div id="loading-bar" className={textureLoaded ? '' : 'is-loading'} aria-hidden="true" />
      <div id="tour-fade" className={textureLoaded ? '' : 'active'} aria-hidden="true" />
      {!textureLoaded && (
        <div className="tour-loading-label">
          <Spinner onDark label="Memuat panorama..." />
        </div>
      )}
      <a-scene
        ref={sceneRef}
        embedded
        renderer="colorManagement: true; preserveDrawingBuffer: true; antialias: true"
        cursor={isVrMode ? undefined : 'rayOrigin: mouse'}
        raycaster={isVrMode ? undefined : 'objects: .clickable; far: 25'}
        xr-mode-ui="enabled: true; XRMode: vr"
        loading-screen="enabled: false"
        style={{ width: '100%', height: '100%' }}
      >
        {/* key={node.id} hanya di <a-sky> (bukan <a-scene>) agar texture berganti bersih tanpa keluar dari mode VR. */}
        <a-sky
          key={node.id}
          ref={skyRef}
          data-node-id={node.id}
          src={node.image_url}
          crossOrigin="anonymous"
          rotation="0 0 0"
        />
        <a-entity id="camera-rig" rotation={`0 ${rigYaw} 0`}>
          <a-camera
            ref={cameraRef}
            rotation={`${node.initial_pitch} 0 0`}
            look-controls="pointerLockEnabled: false; reverseMouseDrag: false"
            wasd-controls="enabled: false"
          >
            <a-cursor
              fuse={useGazeFuse ? 'true' : 'false'}
              fuse-timeout="1500"
              visible={hideGazeCursor ? 'false' : 'true'}
              color="#00e5ff"
              opacity={useGazeFuse ? '0.85' : '0.35'}
              scale={useGazeFuse ? '1 1 1' : '0.55 0.55 0.55'}
              raycaster={
                useGazeFuse
                  ? 'enabled: true; objects: .clickable; far: 25'
                  : 'enabled: false; objects: .clickable; far: 25'
              }
              animation__fusing="property: scale; from: 1 1 1; to: 0.5 0.5 0.5; dur: 1500; startEvents: fusing"
              animation__defuse="property: scale; to: 1 1 1; dur: 200; startEvents: mouseleave"
            />
          </a-camera>
          {/* Controller WebXR kiri & kanan (Meta Touch / Quest 2, Pico, Vive, generic). */}
          <a-entity
            ref={leftControllerRef}
            id="vr-controller-left"
            laser-controls="hand: left"
            raycaster={CONTROLLER_RAYCASTER}
          />
          <a-entity
            ref={rightControllerRef}
            id="vr-controller-right"
            laser-controls="hand: right"
            raycaster={CONTROLLER_RAYCASTER}
          />
        </a-entity>
        {(node.geometry_hints ?? []).map((hint) => (
          <GeometryHintBox
            key={hint.id}
            hint={hint}
            active={hint.id === activeHintId}
            visible={showHints}
            onSelect={onSelectHint}
          />
        ))}
        {node.hotspots.map((h) => (
          <Hotspot key={h.id} hotspot={h} onActivate={onNavigate} />
        ))}
      </a-scene>
    </div>
  );
}
