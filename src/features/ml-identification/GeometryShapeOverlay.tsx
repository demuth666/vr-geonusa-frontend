import type { PanoramaGeometryHint } from '@/types/api';
import InfoPanel from '@/vr/hud/InfoPanel';

/**
 * Panel penjelasan bentuk geometri untuk deteksi otomatis YOLO pada node
 * yang belum memiliki anotasi Heritage Object khusus.
 */
export default function GeometryShapeOverlay({
  hint,
  onClose,
}: {
  hint: PanoramaGeometryHint;
  onClose: () => void;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(hint.confidence * 100)));

  return (
    <InfoPanel label="Bentuk Geometri Terdeteksi" onClose={onClose} role="dialog">
      <div className="geo-name">{hint.geometry_shape.name}</div>
      <div className="geo-sub">Terdeteksi otomatis pada sudut pandang ini ({pct}%)</div>
      <div className="element-tag" style={{ marginTop: 8 }}>
        {hint.geometry_shape.name}
      </div>

      {hint.geometry_shape.description && (
        <p className="info-desc">{hint.geometry_shape.description}</p>
      )}

      <button id="quiz-trigger-btn" type="button" onClick={onClose}>
        Kembali ke Panorama
      </button>
    </InfoPanel>
  );
}
