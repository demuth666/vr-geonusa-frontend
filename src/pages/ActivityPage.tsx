import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import SessionPhaseGuard from '@/features/learning-session/SessionPhaseGuard';
import { sessionPhaseToPath } from '@/utils/session-routing';

/**
 * Aktivitas Laboratorium Spasial (1–3), dikerjakan setelah eksplorasi candi
 * dan sebelum posttest. Isi aktivitas adalah halaman statis mandiri di
 * public/aktivitas/ (kanvas 3D + JS vanilla), dimuat lewat iframe satu-origin
 * supaya tingginya bisa diikuti otomatis. Fase backend tetap `posttest`;
 * halaman ini murni langkah frontend dan tidak mengubah session.
 */
export const ACTIVITIES = [
  { n: 1, title: 'Eksplorasi bangun', heading: 'Menemukan sifat bangun ruang' },
  { n: 2, title: 'Temukan rumus', heading: 'Menemukan rumus volume dan luas' },
  { n: 3, title: 'Tantangan candi', heading: 'Tantangan geometri candi' },
] as const;

function ActivityFrame({ step }: { step: number }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const [height, setHeight] = useState(900);

  const handleLoad = useCallback(() => {
    const doc = ref.current?.contentDocument;
    if (!doc) return;
    const measure = () => setHeight(doc.documentElement.scrollHeight);
    measure();
    observer.current?.disconnect();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(doc.body);
  }, []);

  useEffect(() => () => observer.current?.disconnect(), []);

  return (
    <iframe
      ref={ref}
      key={step}
      src={`/aktivitas/aktivitas-${step}.html`}
      title={`Aktivitas ${step}: ${ACTIVITIES[step - 1].heading}`}
      className="act-frame"
      style={{ height }}
      onLoad={handleLoad}
    />
  );
}

function ActivityContent({ sessionId, step }: { sessionId: string; step: number }) {
  const navigate = useNavigate();
  const base = `/app/borobudur/session/${sessionId}/aktivitas`;
  const isLast = step === ACTIVITIES.length;

  useEffect(() => window.scrollTo(0, 0), [step]);

  return (
    <div className="page" style={{ paddingTop: 0 }}>
      <div className="blob-bg" aria-hidden="true" />
      <main className="act-wrap">
        <div className="act-shell-head">
          <div className="section-kicker">Laboratorium Spasial</div>
          <nav className="act-steps" aria-label="Langkah aktivitas">
            {ACTIVITIES.map((a) => (
              <Link
                key={a.n}
                to={`${base}/${a.n}`}
                className={`act-step${a.n === step ? ' is-active' : ''}${a.n < step ? ' is-done' : ''}`}
                aria-current={a.n === step ? 'step' : undefined}
              >
                <span className="act-step-num">{a.n}</span>
                <span className="act-step-title">{a.title}</span>
              </Link>
            ))}
          </nav>
        </div>

        <ActivityFrame step={step} />

        <div className="act-nav">
          {step > 1 ? (
            <Link to={`${base}/${step - 1}`} className="btn btn-outline btn-sm">
              ← Aktivitas {step - 1}
            </Link>
          ) : (
            <span />
          )}
          {isLast ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigate(sessionPhaseToPath(sessionId, 'posttest'))}
            >
              Lanjut ke Posttest →
            </button>
          ) : (
            <Link to={`${base}/${step + 1}`} className="btn btn-primary btn-sm">
              Lanjut ke Aktivitas {step + 1} →
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ActivityPage() {
  const { sessionId = '', step: stepParam = '1' } = useParams();
  const step = Number(stepParam);
  if (!Number.isInteger(step) || step < 1 || step > ACTIVITIES.length) {
    return <Navigate to={`/app/borobudur/session/${sessionId}/aktivitas/1`} replace />;
  }
  return (
    <SessionPhaseGuard sessionId={sessionId} expectedPhase="posttest">
      {() => <ActivityContent sessionId={sessionId} step={step} />}
    </SessionPhaseGuard>
  );
}
