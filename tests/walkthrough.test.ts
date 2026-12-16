import { describe, expect, it } from 'vitest';
import { RAG_STAGES } from '../src/data/stages';
import { WalkthroughStore } from '../src/state/walkthroughStore';

describe('RAG_STAGES educational curriculum and integrity', () => {
  it('defines all six ordered stages with indexing separated from query-time', () => {
    expect(RAG_STAGES).toHaveLength(6);
    expect(RAG_STAGES.map((s) => s.index)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(RAG_STAGES[0].phase).toBe('overview');
    expect(RAG_STAGES.slice(1, 4).every((s) => s.phase === 'indexing')).toBe(true);
    expect(RAG_STAGES.slice(4, 6).every((s) => s.phase === 'query')).toBe(true);
  });

  it('includes complete structured technical fields in Arabic for every stage', () => {
    const arabicCharPattern = /[\u0600-\u06FF]/;
    for (const stage of RAG_STAGES) {
      expect(stage.title).toMatch(arabicCharPattern);
      expect(stage.subtitle).toMatch(arabicCharPattern);
      expect(stage.summary).toMatch(arabicCharPattern);
      expect(stage.ioFlow.input).toMatch(arabicCharPattern);
      expect(stage.ioFlow.operation).toMatch(arabicCharPattern);
      expect(stage.ioFlow.output).toMatch(arabicCharPattern);
      expect(stage.distinction.requiredConcepts.length).toBeGreaterThanOrEqual(2);
      expect(stage.distinction.commonChoices.length).toBeGreaterThanOrEqual(2);
      expect(stage.tradeOffs.length).toBeGreaterThanOrEqual(2);
      expect(stage.limitations.length).toBeGreaterThanOrEqual(2);
      expect(stage.verification.rationale).toMatch(arabicCharPattern);
      expect(stage.verification.uncertaintyNote).toMatch(arabicCharPattern);
      expect(stage.camera.position).toHaveLength(3);
      expect(stage.camera.target).toHaveLength(3);
    }
  });

  it('explicitly clarifies non-retraining, illustrative nature, and lack of accuracy guarantee', () => {
    expect(RAG_STAGES[0].summary).toContain('دون الحاجة لإعادة تدريب');
    expect(RAG_STAGES[0].limitations.join(' ')).toContain('محاكاة بصرية تعليمية');
    expect(RAG_STAGES[5].limitations.join(' ')).toContain('لا يضمن RAG إجابة صحيحة');
  });
});

describe('WalkthroughStore navigation and state transitions', () => {
  it('progresses sequentially from stage 1 to 6 and steps back cleanly', () => {
    const store = new WalkthroughStore();
    expect(store.getState().currentStageIndex).toBe(0);
    expect(store.canGoPrev()).toBe(false);
    expect(store.canGoNext()).toBe(true);
    expect(store.prevStage()).toBe(false);

    for (let expected = 1; expected < 6; expected++) {
      expect(store.nextStage()).toBe(true);
      expect(store.getState().currentStageIndex).toBe(expected);
    }

    expect(store.canGoNext()).toBe(false);
    expect(store.nextStage()).toBe(false);

    expect(store.prevStage()).toBe(true);
    expect(store.getState().currentStageIndex).toBe(4);
  });

  it('supports jumping directly to a selected stage and restarting walkthrough', () => {
    const store = new WalkthroughStore();
    expect(store.goToStage(3)).toBe(true);
    expect(store.getCurrentStage().id).toBe('vector-storage');

    store.toggleInteractiveControl('annComparison');
    expect(store.getInteractiveState('annComparison')).toBe(true);

    // Out-of-bounds stage numbers clamp cleanly
    expect(store.goToStage(99)).toBe(true);
    expect(store.getState().currentStageIndex).toBe(5);
    expect(store.goToStage(-5)).toBe(true);
    expect(store.getState().currentStageIndex).toBe(0);

    const prevResetSeq = store.getState().cameraResetSeq;
    store.goToStage(4);
    store.toggleInteractiveControl('topK');
    store.restart();

    expect(store.getState().currentStageIndex).toBe(0);
    expect(store.getInteractiveState('annComparison')).toBe(false);
    expect(store.getInteractiveState('topK')).toBe(false);
    expect(store.getState().cameraResetSeq).toBe(prevResetSeq + 1);
  });

  it('tracks reduced motion and camera reset triggers', () => {
    const store = new WalkthroughStore(true);
    expect(store.getState().reducedMotion).toBe(true);

    store.setReducedMotion(false);
    expect(store.getState().reducedMotion).toBe(false);

    const seqBefore = store.getState().cameraResetSeq;
    store.triggerCameraReset();
    expect(store.getState().cameraResetSeq).toBe(seqBefore + 1);
  });

  it('coordinates learning controls and exits overview when a stage is selected', () => {
    const store = new WalkthroughStore();
    store.setScenario('outdated');
    store.setChunkSizeMode('large');
    store.setHybridSearch(true);
    store.setSelectedFailure('retrieval-noise');
    store.recordQuizAnswer(4, 1);
    store.setOverviewMode(true);

    expect(store.goToStage(0)).toBe(true);
    expect(store.getState()).toMatchObject({
      scenarioId: 'outdated',
      chunkSizeMode: 'large',
      hybridSearch: true,
      selectedFailureId: 'retrieval-noise',
      overviewMode: false
    });
    expect(store.getState().quizAnswers[4]).toBe(1);

    store.restart();
    expect(store.getState()).toMatchObject({
      scenarioId: 'success',
      chunkSizeMode: 'balanced',
      hybridSearch: false,
      selectedFailureId: null,
      overviewMode: false
    });
    expect(store.getState().quizAnswers.every((answer) => answer === null)).toBe(true);
  });
});
