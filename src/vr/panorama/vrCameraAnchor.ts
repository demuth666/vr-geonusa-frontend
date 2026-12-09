import { CAMERA_EYE_HEIGHT } from '@/vr/navigation/position';

export const VR_CAMERA_ANCHOR_COMPONENT = 'vr-camera-anchor';

interface Vector3Like {
  x: number;
  y: number;
  z: number;
  set: (x: number, y: number, z: number) => void;
}

interface AnchorObjectLike {
  object3D?: {
    position: Vector3Like;
  };
}

interface SceneWithCameraLike {
  is?: (state: string) => boolean;
  camera?: {
    matrixWorld?: {
      elements: ArrayLike<number>;
    };
  };
  querySelector?: (selector: string) => AnchorObjectLike | null;
}

/**
 * Sinkronkan posisi anchor ruang dunia (mis. wadah pin geometri) ke posisi
 * kepala aktual kamera saat mode WebXR VR aktif agar pin tidak mengalami
 * paralaks terhadap `<a-sky>` ketika pengguna duduk, berdiri, atau bergeser.
 * Di mode non-VR desktop, posisi dikunci ke tinggi mata standar (0, 1.6, 0).
 */
export function syncWorldAnchorToCamera(
  anchorEl: AnchorObjectLike | null | undefined,
  sceneEl: SceneWithCameraLike | null | undefined
): void {
  const pos = anchorEl?.object3D?.position;
  if (!pos) return;

  if (!sceneEl?.is?.('vr-mode')) {
    pos.set(0, CAMERA_EYE_HEIGHT, 0);
    return;
  }

  const elements = sceneEl.camera?.matrixWorld?.elements;
  if (!elements || elements.length < 15) return;
  pos.set(elements[12], elements[13], elements[14]);
}

/**
 * Sinkronkan anchor di dalam `#camera-rig` (mis. tombol Exit VR) ke posisi
 * lokal kamera terhadap rig agar posisinya selalu konsisten di bawah pandangan
 * mata baik pada ruang `local-floor` (duduk/berdiri) maupun `local`.
 */
export function syncRigLocalAnchorToCamera(
  anchorEl: AnchorObjectLike | null | undefined,
  cameraEl: AnchorObjectLike | null | undefined
): void {
  const targetPos = anchorEl?.object3D?.position;
  const camPos = cameraEl?.object3D?.position;
  if (!targetPos || !camPos) return;
  targetPos.set(camPos.x, camPos.y, camPos.z);
}

/**
 * Daftarkan komponen A-Frame `vr-camera-anchor` secara idempoten.
 * Berjalan di loop `tick` milik A-Frame sehingga tetap aktif pada
 * `xrSession.requestAnimationFrame` saat sesi WebXR `immersive-vr` berlangsung.
 */
export function registerVrCameraAnchor(): void {
  const globalObj = globalThis as unknown as {
    AFRAME?: {
      components?: Record<string, unknown>;
      registerComponent?: (name: string, definition: Record<string, unknown>) => void;
    };
  };

  const aframe = globalObj.AFRAME;
  if (!aframe?.registerComponent || aframe.components?.[VR_CAMERA_ANCHOR_COMPONENT]) {
    return;
  }

  aframe.registerComponent(VR_CAMERA_ANCHOR_COMPONENT, {
    schema: {
      mode: { type: 'string', default: 'world' },
    },
    init() {
      (this as unknown as { cameraEl: AnchorObjectLike | null }).cameraEl = null;
    },
    tick() {
      const self = this as unknown as {
        el: AnchorObjectLike & { sceneEl?: SceneWithCameraLike };
        data: { mode: string };
        cameraEl: AnchorObjectLike | null;
      };
      const sceneEl = self.el?.sceneEl;
      if (self.data.mode === 'rig-local') {
        if (!self.cameraEl) {
          self.cameraEl = sceneEl?.querySelector?.('a-camera') ?? null;
        }
        syncRigLocalAnchorToCamera(self.el, self.cameraEl);
        return;
      }
      syncWorldAnchorToCamera(self.el, sceneEl);
    },
  });
}
