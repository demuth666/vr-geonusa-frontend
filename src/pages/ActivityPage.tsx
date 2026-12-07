import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import SessionPhaseGuard from '@/features/learning-session/SessionPhaseGuard';
import {
  useCompleteActivities,
  useLearningActivities,
  useSaveLearningActivity,
} from '@/features/learning-session/hooks';
import { sessionPhaseToPath } from '@/utils/session-routing';
import Activity1 from '@/features/activities/Activity1';
import Activity2 from '@/features/activities/Activity2';
import Activity3 from '@/features/activities/Activity3';
import type { ActivitySnapshot } from '@/features/activities/ui';
import Spinner from '@/components/Spinner';
import ErrorState from '@/components/ErrorState';

/**
 * Aktivitas Laboratorium Spasial (1–3), dikerjakan pada fase backend
 * `activities` (setelah eksplorasi dan sebelum posttest). Setiap aktivitas
 * menyimpan capaian indikator, refleksi, dan riwayat upaya ke backend;
 * transisi ke `posttest` hanya diizinkan setelah Aktivitas 1, 2, dan 3
 * tersimpan.
 */
export const ACTIVITIES = [
  { n: 1 as const, title: 'Eksplorasi bangun', totalIndicators: 8 },
  { n: 2 as const, title: 'Temukan rumus', totalIndicators: 12 },
  { n: 3 as const, title: 'Tantangan candi', totalIndicators: 10 },
] as const;

const ACTIVITY_COMPONENTS = [Activity1, Activity2, Activity3];

function defaultSnapshot(step: 1 | 2 | 3): ActivitySnapshot {
  const meta = ACTIVITIES[step - 1];
  return {
    completed_indicators: 0,
    total_indicators: meta.totalIndicators,
    reflection: null,
    payload: {},
  };
}

function ActivityContent({ sessionId, step }: { sessionId: string; step: 1 | 2 | 3 }) {
  const navigate = useNavigate();
  const base = `/app/borobudur/session/${sessionId}/aktivitas`;
  const isLast = step === ACTIVITIES.length;
  const Activity = ACTIVITY_COMPONENTS[step - 1];

  const activitiesQuery = useLearningActivities(sessionId);
  const saveActivity = useSaveLearningActivity(sessionId);
  const completeActivities = useCompleteActivities(sessionId);

  const snapshotRef = useRef<ActivitySnapshot>(defaultSnapshot(step));
  const prevStepRef = useRef(step);
  if (prevStepRef.current !== step) {
    prevStepRef.current = step;
    snapshotRef.current = defaultSnapshot(step);
  }
  const [statusMessage, setStatusMessage] = useState<{ text: string; tone: 'good' | 'bad' } | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setStatusMessage(null);
  }, [step]);

  const handleSnapshotChange = useCallback((snapshot: ActivitySnapshot) => {
    snapshotRef.current = snapshot;
  }, []);

  if (activitiesQuery.isLoading) {
    return (
      <div className="center-screen">
        <Spinner label="Memuat aktivitas..." />
      </div>
    );
  }

  if (activitiesQuery.isError || !activitiesQuery.data) {
    return (
      <div className="center-screen">
        <ErrorState error={activitiesQuery.error} onRetry={() => activitiesQuery.refetch()} />
      </div>
    );
  }

  const savedActivities = activitiesQuery.data.activities;
  const completedNumbers = new Set(activitiesQuery.data.completed_activity_numbers);
  const currentSubmission = savedActivities.find((item) => item.activity_number === step);
  const busy = saveActivity.isPending || completeActivities.isPending;

  async function persistCurrentStep() {
    const snap = snapshotRef.current;
    return saveActivity.mutateAsync({
      activity_number: step,
      completed_indicators: snap.completed_indicators,
      total_indicators: snap.total_indicators,
      reflection: snap.reflection,
      payload: snap.payload,
    });
  }

  async function handleSaveOnly() {
    setStatusMessage(null);
    try {
      await persistCurrentStep();
      setStatusMessage({ text: `Progres Aktivitas ${step} berhasil disimpan.`, tone: 'good' });
    } catch {
      setStatusMessage({ text: 'Gagal menyimpan progres aktivitas. Silakan coba lagi.', tone: 'bad' });
    }
  }

  async function handleSaveAndNext() {
    setStatusMessage(null);
    try {
      await persistCurrentStep();
      navigate(`${base}/${step + 1}`);
    } catch {
      setStatusMessage({ text: 'Gagal menyimpan aktivitas. Silakan coba lagi.', tone: 'bad' });
    }
  }

  async function handleCompleteActivities() {
    setStatusMessage(null);
    try {
      await persistCurrentStep();
      const updatedCompleted = new Set(completedNumbers);
      updatedCompleted.add(step);

      const missing = ACTIVITIES.map((a) => a.n).filter((n) => !updatedCompleted.has(n));
      if (missing.length > 0) {
        const missingLabels = missing.map((n) => `Aktivitas ${n}`).join(' dan ');
        setStatusMessage({
          text: `Simpan ${missingLabels} terlebih dahulu sebelum melanjutkan ke Posttest.`,
          tone: 'bad',
        });
        return;
      }

      const nextSession = await completeActivities.mutateAsync();
      navigate(sessionPhaseToPath(nextSession.id, nextSession.phase), { replace: true });
    } catch {
      setStatusMessage({
        text: 'Belum dapat melanjutkan ke Posttest. Pastikan Aktivitas 1, 2, dan 3 sudah tersimpan.',
        tone: 'bad',
      });
    }
  }

  return (
    <div className="page" style={{ paddingTop: 0 }}>
      <div className="blob-bg" aria-hidden="true" />
      <main className="act-wrap">
        <div className="act-shell-head">
          <div className="section-kicker">Laboratorium Spasial</div>
          <nav className="act-steps" aria-label="Langkah aktivitas">
            {ACTIVITIES.map((a) => {
              const isDone = completedNumbers.has(a.n);
              return (
                <Link
                  key={a.n}
                  to={`${base}/${a.n}`}
                  className={`act-step${a.n === step ? ' is-active' : ''}${isDone ? ' is-done' : ''}`}
                  aria-current={a.n === step ? 'step' : undefined}
                >
                  <span className="act-step-num">{isDone ? '✓' : a.n}</span>
                  <span className="act-step-title">{a.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* key: state aktivitas dimuat ulang dari submission tersimpan tiap pindah langkah. */}
        <div className="act">
          <Activity
            key={step}
            initialSubmission={currentSubmission}
            onSnapshotChange={handleSnapshotChange}
          />
          {statusMessage && (
            <div
              className={`notice ${statusMessage.tone}`}
              role="status"
              aria-live="polite"
              style={{ marginTop: 16 }}
            >
              {statusMessage.text}
            </div>
          )}
        </div>

        <div className="act-nav">
          {step > 1 ? (
            <Link to={`${base}/${step - 1}`} className="btn btn-outline btn-sm">
              ← Aktivitas {step - 1}
            </Link>
          ) : (
            <span />
          )}
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={busy}
              onClick={handleSaveOnly}
            >
              {saveActivity.isPending ? 'Menyimpan…' : 'Simpan Progres'}
            </button>
            {isLast ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={handleCompleteActivities}
              >
                {completeActivities.isPending ? 'Memproses…' : 'Lanjut ke Posttest →'}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={busy}
                onClick={handleSaveAndNext}
              >
                {saveActivity.isPending ? 'Menyimpan…' : `Lanjut ke Aktivitas ${step + 1} →`}
              </button>
            )}
          </div>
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
    <SessionPhaseGuard sessionId={sessionId} expectedPhase="activities">
      {() => <ActivityContent sessionId={sessionId} step={step as 1 | 2 | 3} />}
    </SessionPhaseGuard>
  );
}
