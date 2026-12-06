import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SessionPhaseGuard from '@/features/learning-session/SessionPhaseGuard';
import {
  useRecordPanoramaVisit,
  usePredictGeometry,
  useSessionProgress,
  useCompleteExploration,
} from '@/features/learning-session/hooks';
import { useHeritageAreas, useHeritageSite, usePanoramaNode } from '@/features/heritage/hooks';
import { useUiStore } from '@/store/uiStore';
import { sessionPhaseToPath } from '@/utils/session-routing';
import { captureViewport } from '@/vr/ml/capture';
import PanoramaScene from '@/vr/panorama/PanoramaScene';
import { usePreloadNeighborPanoramas } from '@/vr/panorama/preload';
import {
  resolveDirectionalTargets,
  type DirectionalTargets,
  type NavDirection,
} from '@/vr/navigation/direction';
import ProgressBar from '@/features/progress/ProgressBar';
import IdentifyButton from '@/features/ml-identification/IdentifyButton';
import IdentifyingOverlay from '@/features/ml-identification/IdentifyingOverlay';
import NoDetectionOverlay from '@/features/ml-identification/NoDetectionOverlay';
import MlErrorOverlay from '@/features/ml-identification/MlErrorOverlay';
import PredictionResultOverlay from '@/features/ml-identification/PredictionResultOverlay';
import MaterialOverlay from '@/features/ml-identification/MaterialOverlay';
import GeometryHintToast from '@/features/ml-identification/GeometryHintToast';
import GeometryShapeOverlay from '@/features/ml-identification/GeometryShapeOverlay';
import { findMatchingGeometryHint } from '@/vr/ml/povMatch';
import FinishConfirmOverlay from '@/features/learning-session/FinishConfirmOverlay';
import Spinner from '@/components/Spinner';
import ErrorState from '@/components/ErrorState';
import type { LearningSession, MlDetection, PanoramaGeometryHint } from '@/types/api';

const CONTROLS_HINT_KEY = 'vr_controls_hint_seen';
const NODE_HINT_DELAY_MS = 3000;
const HINT_DWELL_MS = 200;
// Sementara dinonaktifkan; ubah ke true untuk menampilkan tombol Identifikasi kembali.
const IDENTIFY_BUTTON_ENABLED = false;

function readControlsHintVisible(): boolean {
  try {
    return sessionStorage.getItem(CONTROLS_HINT_KEY) !== '1';
  } catch {
    return true;
  }
}

function ExploreContent({ session }: { session: LearningSession }) {
  const sessionId = session.id;
  const navigate = useNavigate();

  const areasQuery = useHeritageAreas('borobudur');
  const siteQuery = useHeritageSite('borobudur');
  const [hintVisible, setHintVisible] = useState(readControlsHintVisible);
  const [areaPickerOpen, setAreaPickerOpen] = useState(false);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(
    session.current_panorama_node_id
  );
  const recordVisit = useRecordPanoramaVisit(sessionId);
  const progressQuery = useSessionProgress(sessionId);
  const predict = usePredictGeometry(sessionId);
  const completeExploration = useCompleteExploration(sessionId);

  const overlay = useUiStore((s) => s.overlay);
  const setOverlay = useUiStore((s) => s.setOverlay);
  const activeHeritageObjectId = useUiStore((s) => s.activeHeritageObjectId);
  const setActiveHeritageObjectId = useUiStore((s) => s.setActiveHeritageObjectId);

  const [detection, setDetection] = useState<MlDetection | null>(null);
  const [pov, setPov] = useState<{ yaw: number; pitch: number }>({ yaw: 0, pitch: 0 });
  const [dismissedHintIds, setDismissedHintIds] = useState<Set<string>>(() => new Set());
  const [selectedHint, setSelectedHint] = useState<PanoramaGeometryHint | null>(null);
  const [nodeHintsReady, setNodeHintsReady] = useState(false);
  const [hintNudgeDismissed, setHintNudgeDismissed] = useState(false);
  const [settledHintId, setSettledHintId] = useState<string | null>(null);

  const sceneRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const didInitNode = useRef(false);

  // PRD #27: jangan asumsikan session selalu mulai dari node pertama. Hanya
  // tetapkan node awal kalau backend memang belum punya current node.
  useEffect(() => {
    if (!didInitNode.current && !currentNodeId && areasQuery.data?.[0]?.panorama_node_ids?.[0]) {
      didInitNode.current = true;
      const firstNode = areasQuery.data[0].panorama_node_ids[0];
      setCurrentNodeId(firstNode);
      recordVisit.mutate(firstNode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [areasQuery.data, currentNodeId]);

  const nodeQuery = usePanoramaNode(currentNodeId);

  // Tampilkan petunjuk kontrol sekali per sesi selama 5 detik agar tidak mengganggu.
  useEffect(() => {
    if (!hintVisible) return;
    const t = setTimeout(() => {
      setHintVisible(false);
      try {
        sessionStorage.setItem(CONTROLS_HINT_KEY, '1');
      } catch {
        // Abaikan jika sessionStorage dibatasi.
      }
    }, 5000);
    return () => clearTimeout(t);
  }, [hintVisible]);
  usePreloadNeighborPanoramas(nodeQuery.data);

  const activeNodeId = nodeQuery.data?.id ?? null;

  // Tunda kemunculan hint 3 detik setelah tiba di titik panorama baru agar siswa menikmati pemandangan dulu.
  useEffect(() => {
    setNodeHintsReady(false);
    if (!activeNodeId) return;
    const timer = setTimeout(() => setNodeHintsReady(true), NODE_HINT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [activeNodeId]);

  const candidateHintId =
    nodeHintsReady && overlay === 'none' && !selectedHint && nodeQuery.data
      ? (findMatchingGeometryHint(
          nodeQuery.data.geometry_hints ?? [],
          pov.yaw,
          pov.pitch,
          dismissedHintIds
        )?.id ?? null)
      : null;

  // Tahan sejenak sebelum mengaktifkan pin & toast supaya menoleh cepat tidak berkedip.
  useEffect(() => {
    if (!candidateHintId) {
      setSettledHintId(null);
      return;
    }
    const timer = setTimeout(() => setSettledHintId(candidateHintId), HINT_DWELL_MS);
    return () => clearTimeout(timer);
  }, [candidateHintId]);

  const handleSceneRef = useCallback((sceneEl: any, cameraEl: any) => {
    sceneRef.current = sceneEl;
    cameraRef.current = cameraEl;
  }, []);

  const handlePovChange = useCallback((yaw: number, pitch: number) => {
    setPov((prev) =>
      Math.abs(prev.yaw - yaw) < 0.5 && Math.abs(prev.pitch - pitch) < 0.5
        ? prev
        : { yaw, pitch }
    );
  }, []);

  const { mutate: mutateRecordVisit } = recordVisit;

  const handleNavigate = useCallback(
    (targetNodeId: string) => {
      setCurrentNodeId(targetNodeId);
      setDismissedHintIds(new Set());
      setSelectedHint(null);
      setNodeHintsReady(false);
      setHintNudgeDismissed(false);
      setSettledHintId(null);
      setAreaPickerOpen(false);
      mutateRecordVisit(targetNodeId);
    },
    [mutateRecordVisit]
  );

  const directionalTargets = useMemo<DirectionalTargets | null>(() => {
    if (!nodeQuery.data) return null;
    return resolveDirectionalTargets({
      node: nodeQuery.data,
      povYaw: pov.yaw,
    });
  }, [nodeQuery.data, pov.yaw]);

  useEffect(() => {
    if (overlay !== 'none' || selectedHint || !directionalTargets) return;

    const keyToDirection: Record<string, NavDirection> = {
      w: 'forward',
      W: 'forward',
      ArrowUp: 'forward',
      s: 'backward',
      S: 'backward',
      ArrowDown: 'backward',
      a: 'left',
      A: 'left',
      ArrowLeft: 'left',
      d: 'right',
      D: 'right',
      ArrowRight: 'right',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const targetEl = e.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.tagName === 'INPUT' ||
          targetEl.tagName === 'TEXTAREA' ||
          targetEl.tagName === 'SELECT' ||
          targetEl.isContentEditable)
      ) {
        return;
      }

      const direction = keyToDirection[e.key];
      if (!direction) return;
      const target = directionalTargets[direction];
      if (!target) return;

      e.preventDefault();
      handleNavigate(target.nodeId);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overlay, selectedHint, directionalTargets, handleNavigate]);

  function handleSelectHint(hint: PanoramaGeometryHint) {
    if (hint.heritage_object_id) {
      setActiveHeritageObjectId(hint.heritage_object_id);
      setOverlay('material');
    } else {
      setSelectedHint(hint);
    }
  }

  function handleIdentify() {
    if (!currentNodeId || !sceneRef.current || !cameraRef.current) return;
    setOverlay('identifying');
    const capture = captureViewport(sceneRef.current, cameraRef.current);
    predict.mutate(
      {
        panoramaNodeId: currentNodeId,
        cameraYaw: capture.yaw,
        cameraPitch: capture.pitch,
        cameraFov: capture.fov,
        imageDataUrl: capture.imageDataUrl,
      },
      {
        onSuccess: (result) => {
          const top = result.detections[0];
          if (!top) {
            setOverlay('no-detection');
          } else {
            setDetection(top);
            setOverlay('prediction');
          }
        },
        onError: () => setOverlay('ml-error'),
      }
    );
  }

  function handleFinish() {
    completeExploration.mutate(undefined, {
      onSuccess: (newSession) => {
        // Setelah eksplorasi, siswa mengerjakan 3 aktivitas Laboratorium
        // Spasial dulu (langkah frontend, fase backend tetap `posttest`).
        const next =
          newSession.phase === 'posttest'
            ? `/app/borobudur/session/${newSession.id}/aktivitas/1`
            : sessionPhaseToPath(newSession.id, newSession.phase);
        navigate(next, { replace: true });
      },
    });
  }

  if (areasQuery.isLoading || !currentNodeId || nodeQuery.isLoading) {
    return (
      <div className="vr-stage" style={{ display: 'grid', placeItems: 'center' }}>
        <Spinner onDark label="Menyiapkan eksplorasi..." />
      </div>
    );
  }
  if (areasQuery.isError) {
    return (
      <div className="vr-stage" style={{ display: 'grid', placeItems: 'center', padding: 16 }}>
        <ErrorState error={areasQuery.error} onRetry={() => areasQuery.refetch()} />
      </div>
    );
  }
  if (nodeQuery.isError || !nodeQuery.data) {
    return (
      <div className="vr-stage" style={{ display: 'grid', placeItems: 'center', padding: 16 }}>
        <ErrorState error={nodeQuery.error} onRetry={() => nodeQuery.refetch()} />
      </div>
    );
  }

  const progress = progressQuery.data;
  const node = nodeQuery.data;
  const areas = areasQuery.data ?? [];
  const area = areas.find((a) => a.panorama_node_ids.includes(node.id));
  const nodeIndex = area ? area.panorama_node_ids.indexOf(node.id) + 1 : null;
  const site = siteQuery.data;
  const areaNodes =
    area?.panorama_nodes ??
    (area?.panorama_node_ids ?? []).map((nid, idx) => ({ id: nid, name: `Titik ${idx + 1}` }));
  const showAreaJump = areas.length > 1 || node.hotspots.length === 0;
  const availableHints = (node.geometry_hints ?? []).filter(
    (hint) => !dismissedHintIds.has(hint.id)
  );
  const activeHint =
    nodeHintsReady && overlay === 'none' && !selectedHint && settledHintId
      ? availableHints.find((hint) => hint.id === settledHintId) ?? null
      : null;

  return (
    <div className="vr-stage">
      <PanoramaScene
        node={node}
        onNavigate={handleNavigate}
        onSceneRef={handleSceneRef}
        onPovChange={handlePovChange}
        activeHintId={activeHint?.id ?? null}
        showHints={nodeHintsReady}
        onSelectHint={handleSelectHint}
      />

      {/* ── HUD kiri atas (LFS #hud) ── */}
      <div id="hud" style={{ display: 'block' }}>
        <div id="hud-scene">
          <div>
            <div className="hud-label">VR-GeoNusa · Tur 360°</div>
            <div className="hud-name">{site?.name ?? 'Borobudur'}</div>
            {site?.location && <div className="hud-loc">{site.location}</div>}
          </div>
        </div>
      </div>

      {/* ── Kanan atas: progress (dari backend) + selesai ── */}
      <div className="tour-chip">
        {progress && <ProgressBar percentage={progress.percentage} />}
        <button
          className="tour-finish-btn"
          aria-label="Selesaikan eksplorasi"
          disabled={!progress?.can_finish}
          onClick={() => setOverlay('finish-confirm')}
        >
          Selesai Eksplorasi
        </button>
      </div>

      {/* ── Panel area kiri bawah (ringkas; selector bisa dibuka saat perlu) ── */}
      <div id="tour-panel">
        <div className="tour-panel-head">
          <div>
            <div className="tour-area-label">Area Saat Ini</div>
            <div className="tour-area-name">{node.name}</div>
          </div>
          {showAreaJump && areas.length > 0 && (
            <button
              type="button"
              className="tour-panel-toggle"
              aria-expanded={areaPickerOpen}
              onClick={() => setAreaPickerOpen((open) => !open)}
            >
              {areaPickerOpen ? 'Tutup' : 'Pilih Area'}
            </button>
          )}
        </div>
        <div className="tour-area-pos">
          {area?.name ?? ''}
          {nodeIndex && area ? ` · Titik ${nodeIndex} dari ${area.panorama_node_ids.length}` : ''}
        </div>
        {areaPickerOpen && showAreaJump && areas.length > 0 && (
          <div className="tour-selectors">
            <select
              className="tour-select"
              aria-label="Pilih area panorama"
              value={area?.id ?? ''}
              onChange={(e) => {
                const targetArea = areas.find((a) => a.id === e.target.value);
                const firstNodeId = targetArea?.panorama_node_ids[0];
                if (firstNodeId) handleNavigate(firstNodeId);
              }}
            >
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.panorama_node_ids.length})
                </option>
              ))}
            </select>
            {areaNodes.length > 0 && (
              <select
                className="tour-select"
                aria-label="Pilih titik panorama"
                value={node.id}
                onChange={(e) => handleNavigate(e.target.value)}
              >
                {areaNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {/* PRD #49: padanan non-VR & keyboard untuk hotspot di scene — data sama dari API. */}
        {node.hotspots.length > 0 && (
          <nav className="tour-nav" aria-label="Pindah titik panorama">
            {node.hotspots.map((h) => (
              <button
                key={h.id}
                type="button"
                className="tour-nav-btn"
                onClick={() => handleNavigate(h.target_node_id)}
              >
                {h.label}
              </button>
            ))}
          </nav>
        )}
      </div>

      {/* ── Petunjuk kontrol (tampil sekali per sesi) ── */}
      <div id="controls-hint" className={hintVisible ? '' : 'hidden'}>
        Geser untuk melihat sekeliling &nbsp;·&nbsp; klik lingkaran untuk berpindah
        &nbsp;·&nbsp; WASD / panah untuk arah tautan &nbsp;·&nbsp; ikon VR untuk headset
      </div>

      {overlay === 'none' && !selectedHint && activeHint && (
        <GeometryHintToast
          hint={activeHint}
          onLearn={handleSelectHint}
          onDismiss={(hintId) =>
            setDismissedHintIds((prev) => new Set(prev).add(hintId))
          }
        />
      )}
      {overlay === 'none' &&
        !selectedHint &&
        nodeHintsReady &&
        !activeHint &&
        availableHints.length > 0 &&
        !hintNudgeDismissed && (
          <div className="vr-hint-toast vr-hint-nudge" role="status" aria-live="polite">
            <div className="vr-hint-toast-body">
              <span className="vr-hint-toast-badge">Petunjuk Geometri Aktif</span>
              <span className="vr-hint-nudge-text">
                Ada {availableHints.length} pin objek di sekitar — geser pandangan untuk melihatnya
              </span>
            </div>
            <button
              type="button"
              className="vr-hint-toast-close"
              aria-label="Tutup petunjuk pin"
              onClick={() => setHintNudgeDismissed(true)}
            >
              ×
            </button>
          </div>
        )}
      {selectedHint && (
        <GeometryShapeOverlay hint={selectedHint} onClose={() => setSelectedHint(null)} />
      )}
      {IDENTIFY_BUTTON_ENABLED && overlay === 'none' && !selectedHint && (
        <IdentifyButton onClick={handleIdentify} pending={predict.isPending} />
      )}
      {overlay === 'identifying' && <IdentifyingOverlay />}
      {overlay === 'no-detection' && <NoDetectionOverlay onClose={() => setOverlay('none')} />}
      {overlay === 'ml-error' && <MlErrorOverlay onRetry={handleIdentify} onClose={() => setOverlay('none')} />}
      {overlay === 'prediction' && detection && (
        <PredictionResultOverlay
          detection={detection}
          onLearn={() => {
            setActiveHeritageObjectId(detection.heritage_object_id);
            setDetection(null);
            setOverlay('material');
          }}
          onClose={() => {
            setDetection(null);
            setOverlay('none');
          }}
        />
      )}
      {overlay === 'material' && activeHeritageObjectId && (
        <MaterialOverlay
          sessionId={sessionId}
          heritageObjectId={activeHeritageObjectId}
          onClose={() => {
            setOverlay('none');
            setActiveHeritageObjectId(null);
          }}
        />
      )}
      {overlay === 'finish-confirm' && (
        <FinishConfirmOverlay
          pending={completeExploration.isPending}
          onConfirm={handleFinish}
          onCancel={() => setOverlay('none')}
        />
      )}
      {completeExploration.isError && (
        <div className="vr-toast">
          <ErrorState error={completeExploration.error} />
        </div>
      )}

      {/* ── Kembali ke portal (LFS #scene-btn). Sesi tetap tersimpan di backend. ── */}
      <button id="scene-btn" className="is-visible" onClick={() => navigate('/')}>
        ← Portal
      </button>
    </div>
  );
}

export default function ExplorePage() {
  const { sessionId = '' } = useParams();
  return (
    <SessionPhaseGuard sessionId={sessionId} expectedPhase="exploration">
      {(session) => <ExploreContent session={session} />}
    </SessionPhaseGuard>
  );
}
