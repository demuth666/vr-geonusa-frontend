import type { PanoramaGeometryHint } from '@/types/api';

export function wrapYawDeg(yawDeg: number): number {
  return (((yawDeg + 180) % 360) + 360) % 360 - 180;
}

export function clampPitchDeg(pitchDeg: number): number {
  return Math.max(-90, Math.min(90, pitchDeg));
}

/**
 * Konversi rotasi kamera A-Frame `{ x: pitch, y: rotY }` ke koordinat
 * `(yaw, pitch)` yang sama dengan `hotspotPosition` dan hasil pra-deteksi ML.
 */
export function povFromCameraRotation(rotX: number, rotY: number): { yaw: number; pitch: number } {
  return {
    yaw: wrapYawDeg(-rotY),
    pitch: clampPitchDeg(rotX),
  };
}

export function angularDistanceDeg(
  yaw1: number,
  pitch1: number,
  yaw2: number,
  pitch2: number
): number {
  const toRad = Math.PI / 180;
  const y1 = yaw1 * toRad;
  const p1 = pitch1 * toRad;
  const y2 = yaw2 * toRad;
  const p2 = pitch2 * toRad;

  const dot =
    Math.sin(y1) * Math.cos(p1) * Math.sin(y2) * Math.cos(p2) +
    Math.sin(p1) * Math.sin(p2) +
    Math.cos(y1) * Math.cos(p1) * Math.cos(y2) * Math.cos(p2);

  return (Math.acos(Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
}

export const DEFAULT_HINT_MATCH_ANGLE_DEG = 25;

export function findMatchingGeometryHint(
  hints: readonly PanoramaGeometryHint[],
  cameraYaw: number,
  cameraPitch: number,
  dismissedIds: ReadonlySet<string>,
  maxAngleDeg = DEFAULT_HINT_MATCH_ANGLE_DEG
): PanoramaGeometryHint | null {
  let best: { hint: PanoramaGeometryHint; distance: number } | null = null;

  for (const hint of hints) {
    if (dismissedIds.has(hint.id)) continue;
    const distance = angularDistanceDeg(cameraYaw, cameraPitch, hint.yaw, hint.pitch);
    if (distance > maxAngleDeg) continue;

    if (
      !best ||
      hint.confidence > best.hint.confidence ||
      (hint.confidence === best.hint.confidence && distance < best.distance)
    ) {
      best = { hint, distance };
    }
  }

  return best?.hint ?? null;
}
