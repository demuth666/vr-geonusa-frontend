import type { GeometryShapeStudyMaterial } from '@/types/api';

function capitalizeLabel(label: string): string {
  if (!label) return 'Titik Sudut';
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Merender lembar materi bangun ruang (gambar diagram, definisi, unsur,
 * rumus pendukung, luas permukaan, volume, dan keterangan simbol) sesuai
 * referensi dokumen pembelajaran VR-GeoNusa.
 */
export default function GeometryStudyMaterialContent({
  shapeName,
  description,
  diagramImageUrl,
  studyMaterial,
}: {
  shapeName: string;
  description?: string | null;
  diagramImageUrl?: string | null;
  studyMaterial?: GeometryShapeStudyMaterial | null;
}) {
  const definition = studyMaterial?.definition || description;
  const elements = studyMaterial?.elements;
  const prerequisites = studyMaterial?.prerequisites ?? [];
  const surfaceArea = studyMaterial?.surface_area;
  const volume = studyMaterial?.volume;
  const symbols = studyMaterial?.symbols ?? [];

  return (
    <div className="geo-study">
      {diagramImageUrl && (
        <figure className="geo-diagram">
          <img
            src={diagramImageUrl}
            alt={studyMaterial?.diagram_caption || `Diagram ${shapeName}`}
            loading="lazy"
          />
          {studyMaterial?.diagram_caption && (
            <figcaption>{studyMaterial.diagram_caption}</figcaption>
          )}
        </figure>
      )}

      {definition && (
        <div className="geo-section">
          <div className="ctx-label">Definisi</div>
          <p className="info-desc" style={{ marginTop: 0 }}>
            {definition}
          </p>
        </div>
      )}

      {elements &&
        (elements.faces !== null || elements.edges !== null || elements.vertices !== null) && (
          <div className="props" aria-label="Unsur bangun ruang">
            <div>
              <span className="prop-val">{elements.faces ?? '-'}</span>
              <span className="prop-label">Sisi</span>
            </div>
            <div>
              <span className="prop-val">{elements.edges ?? '-'}</span>
              <span className="prop-label">Rusuk</span>
            </div>
            <div>
              <span className="prop-val">{elements.vertices ?? '-'}</span>
              <span className="prop-label">
                {capitalizeLabel(elements.vertices_label ?? 'titik sudut')}
              </span>
            </div>
          </div>
        )}

      {prerequisites.map((item) => (
        <div key={item.label} className="formula-block geo-formula-card">
          <div className="geo-formula-title">{item.label}</div>
          {item.explanation && <div className="geo-formula-explain">{item.explanation}</div>}
          <div className="formula">
            <b>{item.formula}</b>
          </div>
        </div>
      ))}

      {surfaceArea?.formula && (
        <div className="formula-block geo-formula-card">
          <div className="geo-formula-title">Luas Permukaan (L)</div>
          {surfaceArea.explanation && (
            <div className="geo-formula-explain">{surfaceArea.explanation}</div>
          )}
          <div className="formula">
            <b>{surfaceArea.formula}</b>
          </div>
          {surfaceArea.variants.length > 0 && (
            <div className="geo-formula-variants">
              {surfaceArea.variants.map((variant) => (
                <div key={variant.label} className="geo-formula-variant">
                  <span className="geo-variant-label">{variant.label}:</span>{' '}
                  <b>{variant.formula}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {volume?.formula && (
        <div className="formula-block geo-formula-card">
          <div className="geo-formula-title">Volume (V)</div>
          {volume.explanation && <div className="geo-formula-explain">{volume.explanation}</div>}
          <div className="formula">
            <b>{volume.formula}</b>
          </div>
        </div>
      )}

      {symbols.length > 0 && (
        <div className="context geo-symbols">
          <div className="ctx-label">Keterangan Simbol</div>
          <table className="geo-symbols-table">
            <tbody>
              {symbols.map((item) => (
                <tr key={item.symbol}>
                  <th scope="row">{item.symbol}</th>
                  <td>{item.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
