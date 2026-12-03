/** Konversi yaw/pitch (derajat, dari API) ke posisi 3D di bola panorama. */
const RADIUS = 4.5;

export function hotspotPosition(yawDeg: number, pitchDeg: number, radius = RADIUS): string {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const x = radius * Math.sin(yaw) * Math.cos(pitch);
  const y = radius * Math.sin(pitch);
  const z = -radius * Math.cos(yaw) * Math.cos(pitch);
  return `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`;
}

/** Tinggi mata default <a-camera> di A-Frame (meter). */
export const CAMERA_EYE_HEIGHT = 1.6;

/**
 * Posisi 3D kotak hint berpusat pada tinggi mata kamera (`y = 1.6m`) agar
 * sudut vertikal (`pitch`) cocok tepat dengan piksel pada `<a-sky>` tanpa
 * turun ~20° akibat offset tinggi kamera A-Frame.
 */
export function hintBoxPosition(
  yawDeg: number,
  pitchDeg: number,
  radius = 4.6,
  eyeHeight = CAMERA_EYE_HEIGHT
): string {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const x = radius * Math.sin(yaw) * Math.cos(pitch);
  const y = eyeHeight + radius * Math.sin(pitch);
  const z = -radius * Math.cos(yaw) * Math.cos(pitch);
  return `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`;
}

/** Rotasi supaya bidang kotak selalu tegak lurus menghadap kamera di pusat pandang. */
export function hintBoxRotation(yawDeg: number, pitchDeg: number): string {
  return `${-pitchDeg} ${-yawDeg} 0`;
}

/** Konversi ukuran sudut bounding box (derajat) menjadi lebar/tinggi meter di bola panorama. */
export function hintBoxDimensions(
  widthDeg?: number | null,
  heightDeg?: number | null,
  radius = 4.6
): { width: number; height: number } {
  const clampDeg = (deg: number | null | undefined, fallback: number) =>
    Math.max(4, Math.min(45, deg && deg > 0 ? deg : fallback));
  const wRad = (clampDeg(widthDeg, 12) * Math.PI) / 180;
  const hRad = (clampDeg(heightDeg, 12) * Math.PI) / 180;
  return {
    width: Number((2 * radius * Math.tan(wRad / 2)).toFixed(3)),
    height: Number((2 * radius * Math.tan(hRad / 2)).toFixed(3)),
  };
}

/**
 * Rotasi supaya ring hotspot menghadap kamera di titik pusat (pengganti
 * komponen `look-at` di LFS). A-Frame memakai urutan Euler YXZ (derajat).
 */
export function hotspotRotation(yawDeg: number, pitchDeg: number): string {
  return `${pitchDeg} ${-yawDeg} 0`;
}
