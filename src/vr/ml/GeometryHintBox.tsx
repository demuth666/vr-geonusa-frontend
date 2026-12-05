import type { PanoramaGeometryHint } from '@/types/api';
import { hintBoxPosition, hintBoxRotation } from '@/vr/navigation/position';

const HINT_RADIUS = 4.6;

/**
 * Pin 3D halus di bola panorama untuk setiap hint geometri.
 * Tetap ter-mount di scene dan dikendalikan lewat `visible` agar inisialisasi
 * A-Frame konsisten. Label bentuk baru muncul saat pin sedang dibidik.
 */
export default function GeometryHintBox({
  hint,
  active,
  visible = true,
  onSelect,
}: {
  hint: PanoramaGeometryHint;
  active: boolean;
  visible?: boolean;
  onSelect?: (hint: PanoramaGeometryHint) => void;
}) {
  const baseColor = hint.heritage_object_id ? '#10B981' : '#F59E0B';
  const ringColor = active ? '#34D399' : baseColor;
  const title = hint.heritage_object_name
    ? `${hint.heritage_object_name} · ${hint.geometry_shape.name}`
    : hint.geometry_shape.name;
  const pillWidth = Math.max(1.05, title.length * 0.07);

  return (
    <a-entity
      visible={visible ? 'true' : 'false'}
      position={hintBoxPosition(hint.yaw, hint.pitch, HINT_RADIUS)}
      rotation={hintBoxRotation(hint.yaw, hint.pitch)}
    >
      {/* Area klik/gaze transparan di belakang pin */}
      <a-circle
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
        radius={active ? '0.2' : '0.16'}
        color="#0F172A"
        opacity="0.62"
        transparent="true"
        side="double"
        position="0 0 0.005"
      />

      {/* Cincin luar pin */}
      <a-ring
        radius-inner={active ? '0.12' : '0.095'}
        radius-outer={active ? '0.185' : '0.145'}
        color={ringColor}
        opacity={active ? 0.98 : 0.9}
        side="double"
        position="0 0 0.01"
      />

      {/* Titik inti pin */}
      <a-circle
        radius={active ? '0.082' : '0.062'}
        color="#FFFFFF"
        opacity="0.98"
        side="double"
        position="0 0 0.015"
      />

      {/* Label bentuk hanya muncul pada pin yang sedang dibidik */}
      {visible && active && (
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
