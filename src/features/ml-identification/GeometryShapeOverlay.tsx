import type { PanoramaGeometryHint } from '@/types/api';
import InfoPanel from '@/vr/hud/InfoPanel';
import GeometryStudyMaterialContent from '@/features/ml-identification/GeometryStudyMaterialContent';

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
  const shape = hint.geometry_shape;
  const hasStudyMaterial = Boolean(shape.diagram_image_url || shape.study_material);

  return (
    <InfoPanel
      label="Bentuk Geometri Terdeteksi"
      onClose={onClose}
      role="dialog"
      className={hasStudyMaterial ? 'info-overlay-study' : undefined}
    >
      <div className="geo-name">{shape.name}</div>
      <div className="geo-sub">Terdeteksi otomatis pada sudut pandang ini ({pct}%)</div>
      <div className="element-tag" style={{ marginTop: 8 }}>
        {shape.name}
      </div>

      <GeometryStudyMaterialContent
        shapeName={shape.name}
        description={shape.description}
        diagramImageUrl={shape.diagram_image_url}
        studyMaterial={shape.study_material}
      />

      <button id="quiz-trigger-btn" type="button" onClick={onClose}>
        Kembali ke Panorama
      </button>
    </InfoPanel>
  );
}
