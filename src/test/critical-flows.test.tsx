import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderApp } from './render';
import {
  createMockSession,
  getMockSession,
  setCurrentPanoramaNode,
  setMockAuthed,
  setSessionPhase,
} from '@/api/mock/db';
import * as mockSessionApi from '@/api/mock/learning-session';
import * as mockAssessmentApi from '@/api/mock/assessment';
import * as mockQuizApi from '@/api/mock/quiz';
import { ApiError } from '@/api/error';
import { getSessionWriteToken, setSessionWriteToken } from '@/api/session-token';
import { hotspotPosition } from '@/vr/navigation/position';
import MicroQuizPanel from '@/features/quiz/MicroQuizPanel';
import { MOCK_MICRO_QUIZ } from '@/api/mock/data';
import type { SessionPhase } from '@/types/api';

vi.mock('@/api/mock/learning-session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/mock/learning-session')>();
  return {
    ...actual,
    getActiveSession: vi.fn(actual.getActiveSession),
    predictGeometry: vi.fn(actual.predictGeometry),
    recordPanoramaVisit: vi.fn(actual.recordPanoramaVisit),
  };
});
vi.mock('@/api/mock/assessment', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/mock/assessment')>();
  return {
    ...actual,
    startAssessmentAttempt: vi.fn(actual.startAssessmentAttempt),
  };
});
vi.mock('@/api/mock/quiz', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/mock/quiz')>();
  return { ...actual, answerQuizQuestion: vi.fn(actual.answerQuizQuestion) };
});

const NEXT_STEP: Record<SessionPhase, string> = {
  pretest: 'pretest',
  exploration: 'explore',
  activities: 'activities',
  posttest: 'posttest',
  self_efficacy: 'self-efficacy',
  completed: 'result',
};

function authedSession(phase: SessionPhase) {
  setMockAuthed(true);
  const s = createMockSession('site-borobudur');
  setSessionPhase(s.id, phase, NEXT_STEP[phase]);
  return s;
}

const base = (id: string) => `/app/borobudur/session/${id}`;
// Deskripsi pretest sah menyebut "dinilai salah" ("Tidak ada jawaban yang
// dinilai salah"), jadi cari indikator feedback/skor, bukan kata lepas.
const NO_CORRECTNESS = /^(benar|salah|belum tepat)|✓|skor|score/i;

describe('PRD #55 critical frontend tests', () => {
  it('1. unauthenticated student is redirected to login', async () => {
    const { location } = renderApp('/app/borobudur/intro');
    expect(await screen.findByRole('heading', { name: 'Masuk' })).toBeTruthy();
    expect(location.pathname).toBe('/login');
  });

  it('2. successful login returns to intended destination', async () => {
    const user = userEvent.setup();
    const { location } = renderApp('/app/borobudur/intro');
    await screen.findByRole('heading', { name: 'Masuk' });
    await user.type(screen.getByLabelText('Email'), 'student@example.test');
    await user.type(screen.getByLabelText('Kata Sandi'), 'rahasia');
    await user.click(screen.getByRole('button', { name: 'Masuk' }));
    await waitFor(() => expect(location.pathname).toBe('/app/borobudur/intro'));
    expect(await screen.findByText('Candi Borobudur')).toBeTruthy();
  });

  it('3. active session resumes correctly', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    const { location } = renderApp('/app/borobudur/intro');
    await user.click(await screen.findByRole('button', { name: 'Lanjutkan Eksplorasi' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/explore`));
  });

  it('4. session route follows backend phase', async () => {
    const s = authedSession('posttest');
    const { location } = renderApp(`${base(s.id)}/pretest`);
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/posttest`));
  });

  it('5. pretest does not reveal correct answer', async () => {
    const user = userEvent.setup();
    const s = authedSession('pretest');
    const { location } = renderApp(`${base(s.id)}/pretest`);

    await user.click(await screen.findByLabelText('Bola'));
    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await user.click(await screen.findByLabelText('V = 4/3 × π × r³'));
    expect(screen.queryByText(NO_CORRECTNESS)).toBeNull();
    expect(document.body.innerHTML).not.toMatch(/is_correct|correct_answer/);

    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/explore`));
  });

  it('6. panorama navigation uses API data', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);

    const panorama = await screen.findByTestId('panorama');
    expect(panorama.getAttribute('data-node-id')).toBe('node-1');
    // Label & target hotspot berasal dari GET /panorama-nodes/node-1.
    await user.click(screen.getByRole('button', { name: 'Maju' }));
    await waitFor(() =>
      expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-2')
    );
    // Kunjungan dilaporkan ke backend.
    await waitFor(() => expect(getMockSession(s.id).current_panorama_node_id).toBe('node-2'));
    // Posisi hotspot dihitung dari yaw/pitch API, bukan hardcode.
    expect(hotspotPosition(90, 0)).toBe('4.50 0.00 -0.00');
    expect(hotspotPosition(0, 0)).toBe('0.00 0.00 -4.50');
  });

  it('identify button is hidden while disabled', async () => {
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    expect(
      screen.queryByRole('button', { name: 'Identifikasi objek pada pandangan saat ini' })
    ).toBeNull();
  });

  // Dinonaktifkan sementara selama IDENTIFY_BUTTON_ENABLED = false di ExplorePage.
  it.skip('7. ML no-detection state is handled', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    await user.click(screen.getByRole('button', { name: 'Identifikasi objek pada pandangan saat ini' }));
    expect(await screen.findByText(/Belum ada objek yang dapat diidentifikasi/)).toBeTruthy();
    expect(screen.getByTestId('panorama')).toBeTruthy();
  });

  it.skip('7b. ML prediction result shows label + confidence before material', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    setCurrentPanoramaNode(s.id, 'node-2');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    await user.click(screen.getByRole('button', { name: 'Identifikasi objek pada pandangan saat ini' }));
    expect(await screen.findByText('STUPA')).toBeTruthy();
    expect(screen.getByText('Keyakinan Model')).toBeTruthy();
    expect(screen.getByText('94%')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Pelajari Bentuk' }));
    // Overlay materi terbuka, lalu panel kuis dari tombol "Uji Pemahaman".
    expect(await screen.findByText('Dapat didekati sebagai setengah bola')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Uji Pemahaman/ }));
    expect(await screen.findByText(MOCK_MICRO_QUIZ.title)).toBeTruthy();
  });

  it.skip('8. ML unavailable state does not crash exploration', async () => {
    vi.mocked(mockSessionApi.predictGeometry).mockRejectedValueOnce(
      new ApiError(503, 'ml_unavailable', 'ML service temporarily unavailable')
    );
    const user = userEvent.setup();
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    await user.click(screen.getByRole('button', { name: 'Identifikasi objek pada pandangan saat ini' }));
    expect(await screen.findByText('Identifikasi sedang tidak tersedia.')).toBeTruthy();
    expect(screen.getByTestId('panorama')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Coba Lagi' })).toBeTruthy();
  });

  it('9. micro quiz uses server correctness', async () => {
    // Server bilang "benar" untuk opsi yang menurut kunci mock salah:
    // UI harus mengikuti server, bukan menghitung sendiri.
    vi.mocked(mockQuizApi.answerQuizQuestion).mockResolvedValueOnce({
      question_id: 'q1',
      is_correct: true,
      feedback: 'Dari server.',
    });
    const user = userEvent.setup();
    const s = authedSession('exploration');
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MicroQuizPanel sessionId={s.id} quizId={MOCK_MICRO_QUIZ.id} onComplete={() => {}} />
      </QueryClientProvider>
    );
    await user.click(await screen.findByLabelText('8 meter'));
    await user.click(screen.getByRole('button', { name: 'Jawab' }));
    expect(await screen.findByText('Benar ✓')).toBeTruthy();
    expect(screen.getByText('Dari server.')).toBeTruthy();
  });

  it('10. finish button is enabled at any exploration progress', async () => {
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    const btn = (await screen.findByRole('button', {
      name: 'Selesaikan eksplorasi',
    })) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
  });

  it('finishing exploration at 0% progress opens the 3 spatial activities, persists each, then advances to posttest', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    const { location } = renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    const btn = screen.getByRole('button', { name: 'Selesaikan eksplorasi' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    await user.click(btn);
    await user.click(await screen.findByRole('button', { name: 'Selesai' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/aktivitas/1`));
    expect(await screen.findByRole('heading', { name: 'Menemukan sifat kubus, balok, limas, dan prisma' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Lanjut ke Aktivitas 2 →' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/aktivitas/2`));
    expect(await screen.findByRole('heading', { name: 'Menemukan rumus volume dan luas permukaan' })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Lanjut ke Aktivitas 3 →' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/aktivitas/3`));
    expect(await screen.findByRole('heading', { name: /Tantangan geometri terinspirasi Borobudur/ })).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Lanjut ke Posttest →' }));
    await waitFor(() => expect(location.pathname).toBe(`${base(s.id)}/posttest`));
  });

  it('blocks skipping to posttest while in activities until activities 1, 2, and 3 are saved', async () => {
    const user = userEvent.setup();
    const s = authedSession('activities');

    // Direct navigation to /posttest redirects back to /aktivitas/1.
    const { location: guardedLocation } = renderApp(`${base(s.id)}/posttest`);
    await waitFor(() => expect(guardedLocation.pathname).toBe(`${base(s.id)}/aktivitas/1`));

    // Jumping directly to Aktivitas 3 without saving 1 and 2 cannot advance to posttest.
    const { location } = renderApp(`${base(s.id)}/aktivitas/3`);
    expect(await screen.findByRole('heading', { name: /Tantangan geometri terinspirasi Borobudur/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Lanjut ke Posttest →' }));
    expect(await screen.findByText(/Simpan Aktivitas 1 dan Aktivitas 2 terlebih dahulu/)).toBeTruthy();
    expect(location.pathname).toBe(`${base(s.id)}/aktivitas/3`);
  });

  it('11. posttest does not reveal correctness', async () => {
    const user = userEvent.setup();
    const s = authedSession('posttest');
    const { location } = renderApp(`${base(s.id)}/posttest`);
    await user.click(await screen.findByLabelText('Bola'));
    await user.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await user.click(await screen.findByLabelText('V = 4/3 × π × r³'));
    expect(screen.queryByText(NO_CORRECTNESS)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    await waitFor(() =>
      expect(location.pathname).toBe(`${base(s.id)}/self-efficacy`)
    );
  });

  it('12. completed session renders result', async () => {
    const s = authedSession('completed');
    renderApp(`${base(s.id)}/result`);
    expect(await screen.findByRole('heading', { name: 'Eksplorasi Selesai' })).toBeTruthy();
    expect(screen.getByText('Panorama dikunjungi')).toBeTruthy();
    expect(screen.queryByText(/pretest|posttest|skor|score/i)).toBeNull();
  });

  it('restores session write token after page refresh (PRD #20)', async () => {
    const s = authedSession('exploration');
    // setup.ts mengosongkan token -> sama seperti refresh browser.
    expect(getSessionWriteToken()).toBeNull();
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    expect(getSessionWriteToken()).toBe(s.write_token);
  });

  it('does not refetch active session or rotate token when write token is already in memory', async () => {
    const s = authedSession('self_efficacy');
    setSessionWriteToken(s.write_token ?? 'existing-token');
    vi.mocked(mockSessionApi.getActiveSession).mockClear();
    renderApp(`${base(s.id)}/self-efficacy`);
    expect(await screen.findByRole('heading', { name: 'Kuesioner Self-Efficacy' })).toBeTruthy();
    expect(mockSessionApi.getActiveSession).not.toHaveBeenCalled();
  });

  it('shows error state instead of spinning forever when starting an assessment fails', async () => {
    const s = authedSession('self_efficacy');
    setSessionWriteToken(s.write_token ?? 'existing-token');
    vi.mocked(mockAssessmentApi.startAssessmentAttempt).mockRejectedValueOnce(
      new ApiError(403, 'FORBIDDEN', 'Forbidden')
    );
    renderApp(`${base(s.id)}/self-efficacy`);
    expect(await screen.findByText('Kamu tidak memiliki akses ke eksplorasi ini.')).toBeTruthy();
  });

  it('401 in the middle of a session redirects to login (PRD #43)', async () => {
    vi.mocked(mockSessionApi.recordPanoramaVisit).mockRejectedValueOnce(
      new ApiError(401, 'not_authenticated', 'Not authenticated')
    );
    const user = userEvent.setup();
    const s = authedSession('exploration');
    setCurrentPanoramaNode(s.id, 'node-1');
    const { location } = renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    await user.click(screen.getByRole('button', { name: 'Maju' }));
    await waitFor(() => expect(location.pathname).toBe('/login'));
    expect(getSessionWriteToken()).toBeNull();
  });

  it('hotspot navigation is keyboard accessible (PRD #49)', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');
    const nav = screen.getByRole('navigation', { name: 'Pindah titik panorama' });
    const maju = within(nav).getByRole('button', { name: 'Maju' });
    maju.focus();
    await user.keyboard('{Enter}');
    await waitFor(() =>
      expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-2')
    );
  });

  it('WASD and arrow keys follow backend hotspot links without inventing unlinked hotspots', async () => {
    const user = userEvent.setup();
    const s = authedSession('exploration');
    renderApp(`${base(s.id)}/explore`);
    await screen.findByTestId('panorama');

    const nav = screen.getByRole('navigation', { name: 'Pindah titik panorama' });
    expect(within(nav).getByRole('button', { name: 'Maju' })).toBeTruthy();
    expect(within(nav).queryByRole('button', { name: /Kanan:/i })).toBeNull();

    // node-1 hanya punya hotspot ke depan (node-2); tombol kiri tidak mengarang tujuan.
    await user.keyboard('a');
    expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-1');

    await user.keyboard('w');
    await waitFor(() =>
      expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-2')
    );

    await user.keyboard('{ArrowUp}');
    await waitFor(() =>
      expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-3')
    );

    await user.keyboard('s');
    await waitFor(() =>
      expect(screen.getByTestId('panorama').getAttribute('data-node-id')).toBe('node-2')
    );
  });
});
