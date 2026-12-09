import type { AssessmentItem } from '@/types/api';
import AssessmentOptions from './AssessmentOptions';

/**
 * Tidak pernah merender indikator benar/salah di sini (PRD #21, #22, #39).
 * Komponen ini murni presentasi soal (teks + foto + skema) + pilihan jawaban.
 */
export default function AssessmentQuestion({
  item,
  value,
  onChange,
}: {
  item: AssessmentItem;
  value: string | null;
  onChange: (optionId: string) => void;
}) {
  const hasPhoto = Boolean(item.photo_url);
  const hasDiagram = Boolean(item.diagram_url);
  const hasMedia = hasPhoto || hasDiagram;

  return (
    <div>
      <p className="assess-question">{item.prompt}</p>

      {hasMedia && (
        <div className="assess-media-wrap">
          <div className={`assess-media-grid${hasPhoto && hasDiagram ? ' is-pair' : ''}`}>
            {hasPhoto && item.photo_url && (
              <figure className="assess-figure assess-figure-photo">
                <div className="assess-figure-tag">Foto Candi</div>
                <img
                  src={item.photo_url}
                  alt={item.photo_caption ?? 'Foto konteks candi'}
                  className="assess-figure-img"
                />
                {item.photo_caption && (
                  <figcaption className="assess-figure-caption">{item.photo_caption}</figcaption>
                )}
              </figure>
            )}

            {hasDiagram && item.diagram_url && (
              <figure className="assess-figure assess-figure-diagram">
                <div className="assess-figure-tag">Gambar Skema</div>
                <img
                  src={item.diagram_url}
                  alt={item.diagram_caption ?? 'Gambar skema bangun ruang'}
                  className="assess-figure-img"
                />
                {item.diagram_caption && (
                  <figcaption className="assess-figure-caption">{item.diagram_caption}</figcaption>
                )}
              </figure>
            )}
          </div>

          {hasPhoto && hasDiagram && (
            <p className="assess-media-hint">
              Foto membantu membayangkan candinya. Tentukan jawaban dari gambar skema di sebelahnya.
            </p>
          )}
        </div>
      )}

      <AssessmentOptions name={item.id} options={item.options} value={value} onChange={onChange} />
    </div>
  );
}
