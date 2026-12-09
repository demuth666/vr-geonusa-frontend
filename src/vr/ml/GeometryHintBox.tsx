import { useEffect, useRef, useState } from 'react';
import type { PanoramaGeometryHint } from '@/types/api';
import { CAMERA_EYE_HEIGHT, hintBoxPosition, hintBoxRotation } from '@/vr/navigation/position';

export const DESKTOP_HINT_RADIUS = 4.6;
export const VR_HINT_RADIUS = 18;

/**
 * Pin 3D halus di bola panorama untuk setiap hint geometri.
 * Tetap ter-mount di scene dan dikendalikan lewat `visible` agar inisialisasi
 * A-Frame konsisten. Label bentuk muncul saat pin dibidik atau disorot laser.
 *
 * Di mode VR, pin ditaruh lebih jauh (`VR_HINT_RADIUS`) dengan skala proporsional
 * terhadap `DESKTOP_HINT_RADIUS` agar ukuran sudutnya tetap sama tetapi paralaks
 * stereo dua mata terhadap `<a-sky>` jauh berkurang.
 */
export default function GeometryHintBox({
  hint,
  active,
  visible = true,
  radius = DESKTOP_HINT_RADIUS,
  eyeHeight = CAMERA_EYE_HEIGHT,
  onSelect,
}: {
  hint: PanoramaGeometryHint;
  active: boolean;
  visible?: boolean;
  radius?: number;
  eyeHeight?: number;
  onSelect?: (hint: PanoramaGeometryHint) => void;
}) {
  const hitRef = useRef<any>(null);
  const [hovered, setHovered] = useState(false);

  // A-Frame memancarkan event custom `mouseenter`/`mouseleave` langsung di elemen
  // tanpa bubble, jadi pasang listener DOM langsung agar hover laser VR bekerja.
  useEffect(() => {
    const el = hitRef.current;
    if (!el?.addEventListener) return;
    const onEnter = () => {
      if (visible) setHovered(true);
    };
    const onLeave = () => setHovered(false);
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mouseleave', onLeave);
    return () => {
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mouseleave', onLeave);
    };
  }, [visible]);

  const highlighted = active || (visible && hovered);
  const baseColor = hint.heritage_object_id ? '#10B981' : '#F59E0B';
  const ringColor = highlighted ? '#34D399' : baseColor;
  const title = hint.heritage_object_name
    ? `${hint.heritage_object_name} · ${hint.geometry_shape.name}`
    : hint.geometry_shape.name;
  const pillWidth = Math.max(1.05, title.length * 0.07);
  const scaleFactor = Number((radius / DESKTOP_HINT_RADIUS).toFixed(3));

  return (
    <a-entity
      visible={visible ? 'true' : 'false'}
      position={hintBoxPosition(hint.yaw, hint.pitch, radius, eyeHeight)}
      rotation={hintBoxRotation(hint.yaw, hint.pitch)}
      scale={`${scaleFactor} ${scaleFactor} ${scaleFactor}`}
    >
      {/* Area klik/gaze transparan di belakang pin */}
      <a-circle
        ref={hitRef}
        class={visible ? 'clickable' : ''}
        radius="0.32"
        color={ringColor}
        opacity="0"
        transparent="true"
        side="double"
        position="0 0 -0.01"
        onClick={() => {
          if (visible) onSelect?.(hint);
        }}
      />

      {/* Latar gelap tipis supaya pin tetap kontras di atas langit maupun batu candi */}
      <a-circle
        radius={highlighted ? '0.2' : '0.16'}
        color="#0F172A"
        opacity="0.62"
        transparent="true"
        side="double"
        position="0 0 0.005"
      />

      {/* Cincin luar pin */}
      <a-ring
        radius-inner={highlighted ? '0.12' : '0.095'}
        radius-outer={highlighted ? '0.185' : '0.145'}
        color={ringColor}
        opacity={highlighted ? 0.98 : 0.9}
        side="double"
        position="0 0 0.01"
      />

      {/* Titik inti pin */}
      <a-circle
        radius={highlighted ? '0.082' : '0.062'}
        color="#FFFFFF"
        opacity="0.98"
        side="double"
        position="0 0 0.015"
      />

      {/* Label bentuk muncul pada pin yang sedang dibidik atau disorot laser */}
      {visible && highlighted && (
        <a-entity position="0 0.34 0.02">
          <a-plane
            width={pillWidth}
            height="0.22"
            color="#0F172A"
            opacity="0.9"
            transparent="true"
            side="double"
          />
          <a-text value={title} align="center" color="#FFFFFF" width="2.5" position="0 0 0.01" />
        </a-entity>
      )}
    </a-entity>
  );
}
