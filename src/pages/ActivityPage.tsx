import { useEffect } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import SessionPhaseGuard from '@/features/learning-session/SessionPhaseGuard';
import { sessionPhaseToPath } from '@/utils/session-routing';
import Activity1 from '@/features/activities/Activity1';
import Activity2 from '@/features/activities/Activity2';
import Activity3 from '@/features/activities/Activity3';

/**
 * Aktivitas Laboratorium Spasial (1–3), dikerjakan setelah eksplorasi candi
 * dan sebelum posttest. Tiap aktivitas adalah komponen React di
 * src/features/activities (viewer 3D kanvas + soal). Fase backend tetap
 * `posttest`; halaman ini murni langkah frontend dan tidak mengubah session.
 */
export const ACTIVITIES = [
  { n: 1, title: 'Eksplorasi bangun' },
  { n: 2, title: 'Temukan rumus' },
  { n: 3, title: 'Tantangan candi' },
] as const;

const ACTIVITY_COMPONENTS = [Activity1, Activity2, Activity3];

function ActivityContent({ sessionId, step }: { sessionId: string; step: number }) {
  const navigate = useNavigate();
  const base = `/app/borobudur/session/${sessionId}/aktivitas`;
  const isLast = step === ACTIVITIES.length;
  const Activity = ACTIVITY_COMPONENTS[step - 1];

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

        {/* key: state aktivitas (jawaban, skor) mulai bersih tiap pindah langkah. */}
        <div className="act">
          <Activity key={step} />
        </div>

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
