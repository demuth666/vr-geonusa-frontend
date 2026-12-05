import type { PanoramaGeometryHint } from '@/types/api';

export default function GeometryHintToast({
  hint,
  onLearn,
  onDismiss,
}: {
  hint: PanoramaGeometryHint;
  onLearn: (hint: PanoramaGeometryHint) => void;
  onDismiss: (hintId: string) => void;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(hint.confidence * 100)));
  const title = hint.heritage_object_name
    ? `${hint.heritage_object_name} · ${hint.geometry_shape.name}`
    : hint.geometry_shape.name;

  return (
    <div className="vr-hint-toast" role="status" aria-live="polite">
      <div className="vr-hint-toast-body">
        <span className="vr-hint-toast-badge">Objek Terdeteksi · {pct}%</span>
        <strong className="vr-hint-toast-title">{title}</strong>
      </div>
      <div className="vr-hint-toast-actions">
        <button type="button" className="vr-hint-toast-btn" onClick={() => onLearn(hint)}>
          Pelajari Bentuk
        </button>
        <button
          type="button"
          className="vr-hint-toast-close"
          aria-label="Abaikan notifikasi deteksi"
          onClick={() => onDismiss(hint.id)}
        >
          ×
        </button>
      </div>
    </div>
  );
}
