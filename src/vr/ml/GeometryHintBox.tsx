import type { PanoramaGeometryHint } from '@/types/api';
import { hintBoxDimensions, hintBoxPosition, hintBoxRotation } from '@/vr/navigation/position';

const HINT_RADIUS = 4.6;

/**
 * Kotak bounding box 3D di atas bola panorama untuk setiap hint geometri YOLO.
 * Bisa diklik atau ditatap (gaze) langsung untuk membuka materi bentuknya.
 */
export default function GeometryHintBox({
  hint,
  active,
  onSelect,
}: {
  hint: PanoramaGeometryHint;
  active: boolean;
  onSelect?: (hint: PanoramaGeometryHint) => void;
}) {
  const { width, height } = hintBoxDimensions(hint.width_deg, hint.height_deg, HINT_RADIUS);
  const border = active ? 0.045 : 0.03;
  const color = active ? '#34D399' : hint.heritage_object_id ? '#10B981' : '#F59E0B';
  const pct = Math.max(0, Math.min(100, Math.round(hint.confidence * 100)));
  const title = hint.heritage_object_name
    ? `${hint.heritage_object_name} · ${hint.geometry_shape.name}`
    : hint.geometry_shape.name;
  const label = `${title} (${pct}%)`;
  const pillWidth = Math.max(1.1, label.length * 0.075);

  return (
    <a-entity
      position={hintBoxPosition(hint.yaw, hint.pitch, HINT_RADIUS)}
      rotation={hintBoxRotation(hint.yaw, hint.pitch)}
    >
      <a-plane
        class="clickable"
        width={width}
        height={height}
        color={color}
        opacity={active ? 0.18 : 0.06}
        transparent="true"
        side="double"
        onClick={() => onSelect?.(hint)}
      />
      {/* 4 sisi kotak bounding box */}
      <a-plane
        position={`0 ${height / 2} 0.01`}
        width={width + border}
        height={border}
        color={color}
        opacity={active ? 0.98 : 0.85}
        side="double"
      />
      <a-plane
        position={`0 ${-height / 2} 0.01`}
        width={width + border}
        height={border}
        color={color}
        opacity={active ? 0.98 : 0.85}
        side="double"
      />
      <a-plane
        position={`${-width / 2} 0 0.01`}
        width={border}
        height={height}
        color={color}
        opacity={active ? 0.98 : 0.85}
        side="double"
      />
      <a-plane
        position={`${width / 2} 0 0.01`}
        width={border}
        height={height}
        color={color}
        opacity={active ? 0.98 : 0.85}
        side="double"
      />
      {/* Label bentuk di atas kotak */}
      <a-entity position={`0 ${height / 2 + 0.16} 0.02`}>
        <a-plane
          width={pillWidth}
          height="0.22"
          color="#0F172A"
          opacity={active ? 0.92 : 0.78}
          transparent="true"
          side="double"
        />
        <a-text value={label} align="center" color="#FFFFFF" width="2.6" position="0 0 0.01" />
      </a-entity>
    </a-entity>
  );
}
