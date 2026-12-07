import { describe, expect, it } from 'vitest';
import {
  completeActivities,
  completeExploration,
  createSession,
  getLearningActivities,
  getSessionProgress,
  markMaterialAsViewed,
  recordPanoramaVisit,
  saveLearningActivity,
} from './learning-session';
import { submitQuizAttempt, startQuizAttempt, answerQuizQuestion } from './quiz';
import { startAssessmentAttempt, submitAssessmentAttempt } from './assessment';
import { MOCK_HERITAGE_OBJECT_ID, MOCK_MICRO_QUIZ } from './data';

/**
 * Tes ini memverifikasi logika progress/can_finish di mock layer — supaya
 * progress eksplorasi tetap terukur sementara siswa dapat menyelesaikan
 * eksplorasi kapan saja selama berada di fase exploration.
 */
describe('mock learning-session progress flow', () => {
  it('can_finish is true during exploration regardless of progress percentage', async () => {
    const session = await createSession('site-borobudur');

    // Session baru selalu mulai di phase "pretest" (PRD #17) — harus lewat
    // pretest dulu sebelum masuk "exploration", baru can_finish true.
    let progress = await getSessionProgress(session.id);
    expect(progress.can_finish).toBe(false);

    const pretestAttempt = await startAssessmentAttempt(session.id, 'pretest');
    await submitAssessmentAttempt(pretestAttempt.id);

    progress = await getSessionProgress(session.id);
    expect(progress.can_finish).toBe(true);
    expect(progress.percentage).toBe(0);
    expect(progress.requirements.required_panorama_visited).toBe(false);

    await recordPanoramaVisit(session.id, 'node-1');
    await recordPanoramaVisit(session.id, 'node-2');

    progress = await getSessionProgress(session.id);
    expect(progress.requirements.required_panorama_visited).toBe(true);
    expect(progress.can_finish).toBe(true);

    await markMaterialAsViewed(session.id, MOCK_HERITAGE_OBJECT_ID);
    progress = await getSessionProgress(session.id);
    expect(progress.requirements.learning_material_viewed).toBe(true);

    const attempt = await startQuizAttempt(session.id, MOCK_MICRO_QUIZ.id);
    await answerQuizQuestion(attempt.id, 'q1', 'b');
    await submitQuizAttempt(attempt.id);

    progress = await getSessionProgress(session.id);
    expect(progress.requirements.micro_quiz_completed).toBe(true);
    expect(progress.can_finish).toBe(true);
    expect(progress.percentage).toBe(100);

    const newSession = await completeExploration(session.id);
    expect(newSession.phase).toBe('activities');
  });

  it('allows completing exploration at 0% progress during exploration and requires activities 1-3 before posttest (409)', async () => {
    const session = await createSession('site-borobudur');
    await expect(completeExploration(session.id)).rejects.toMatchObject({ status: 409 });

    const pretestAttempt = await startAssessmentAttempt(session.id, 'pretest');
    await submitAssessmentAttempt(pretestAttempt.id);

    const inActivities = await completeExploration(session.id);
    expect(inActivities.phase).toBe('activities');

    await expect(completeExploration(session.id)).rejects.toMatchObject({ status: 409 });
    await expect(completeActivities(session.id)).rejects.toMatchObject({ status: 409 });

    await saveLearningActivity(session.id, {
      activity_number: 1,
      completed_indicators: 4,
      total_indicators: 8,
      reflection: 'Catatan 1',
      payload: {},
    });
    await saveLearningActivity(session.id, {
      activity_number: 2,
      completed_indicators: 6,
      total_indicators: 12,
      reflection: null,
      payload: {},
    });
    await expect(completeActivities(session.id)).rejects.toMatchObject({ status: 409 });

    await saveLearningActivity(session.id, {
      activity_number: 3,
      completed_indicators: 5,
      total_indicators: 10,
      reflection: 'Catatan 3',
      payload: {},
    });

    const list = await getLearningActivities(session.id);
    expect(list.completed_activity_numbers).toEqual([1, 2, 3]);
    expect(list.all_completed).toBe(true);

    const posttestSession = await completeActivities(session.id);
    expect(posttestSession.phase).toBe('posttest');
    await expect(completeActivities(session.id)).rejects.toMatchObject({ status: 409 });
  });
});
