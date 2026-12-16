import {
  InteractiveControlKey,
  RAG_STAGES,
  RagStage
} from '../data/stages';
import { ChunkSizeMode, ScenarioId } from '../data/learning';

export interface InteractiveModesState {
  openBox: boolean;
  chunkBalance: boolean;
  annComparison: boolean;
  topK: boolean;
}

export interface WalkthroughState {
  currentStageIndex: number;
  reducedMotion: boolean;
  interactiveModes: InteractiveModesState;
  cameraResetSeq: number;
  scenarioId: ScenarioId;
  chunkSizeMode: ChunkSizeMode;
  hybridSearch: boolean;
  overviewMode: boolean;
  selectedFailureId: string | null;
  quizAnswers: readonly (number | null)[];
}

export type WalkthroughListener = (state: Readonly<WalkthroughState>) => void;

const DEFAULT_INTERACTIVE_MODES: InteractiveModesState = {
  openBox: false,
  chunkBalance: false,
  annComparison: false,
  topK: false
};

export class WalkthroughStore {
  private state: WalkthroughState;
  private readonly listeners = new Set<WalkthroughListener>();

  constructor(initialReducedMotion = false) {
    this.state = {
      currentStageIndex: 0,
      reducedMotion: initialReducedMotion,
      interactiveModes: { ...DEFAULT_INTERACTIVE_MODES },
      cameraResetSeq: 0,
      scenarioId: 'success',
      chunkSizeMode: 'balanced',
      hybridSearch: false,
      overviewMode: false,
      selectedFailureId: null,
      quizAnswers: Array(RAG_STAGES.length).fill(null)
    };
  }

  getState(): Readonly<WalkthroughState> {
    return this.state;
  }

  getCurrentStage(): RagStage {
    return RAG_STAGES[this.state.currentStageIndex];
  }

  getStageCount(): number {
    return RAG_STAGES.length;
  }

  canGoPrev(): boolean {
    return this.state.currentStageIndex > 0;
  }

  canGoNext(): boolean {
    return this.state.currentStageIndex < RAG_STAGES.length - 1;
  }

  goToStage(index: number): boolean {
    const clamped = Math.max(0, Math.min(RAG_STAGES.length - 1, Math.trunc(index)));
    if (clamped === this.state.currentStageIndex && !this.state.overviewMode) {
      return false;
    }
    this.state = {
      ...this.state,
      currentStageIndex: clamped,
      overviewMode: false
    };
    this.emit();
    return true;
  }

  nextStage(): boolean {
    if (!this.canGoNext()) {
      return false;
    }
    return this.goToStage(this.state.currentStageIndex + 1);
  }

  prevStage(): boolean {
    if (!this.canGoPrev()) {
      return false;
    }
    return this.goToStage(this.state.currentStageIndex - 1);
  }

  restart(): void {
    this.state = {
      ...this.state,
      currentStageIndex: 0,
      interactiveModes: { ...DEFAULT_INTERACTIVE_MODES },
      cameraResetSeq: this.state.cameraResetSeq + 1,
      scenarioId: 'success',
      chunkSizeMode: 'balanced',
      hybridSearch: false,
      overviewMode: false,
      selectedFailureId: null,
      quizAnswers: Array(RAG_STAGES.length).fill(null)
    };
    this.emit();
  }

  toggleInteractiveControl(key: InteractiveControlKey): boolean {
    const nextValue = !this.state.interactiveModes[key];
    this.state = {
      ...this.state,
      interactiveModes: {
        ...this.state.interactiveModes,
        [key]: nextValue
      }
    };
    this.emit();
    return nextValue;
  }

  getInteractiveState(key: InteractiveControlKey): boolean {
    return this.state.interactiveModes[key];
  }

  setReducedMotion(reducedMotion: boolean): void {
    if (this.state.reducedMotion === reducedMotion) {
      return;
    }
    this.state = {
      ...this.state,
      reducedMotion
    };
    this.emit();
  }

  triggerCameraReset(): void {
    this.state = {
      ...this.state,
      cameraResetSeq: this.state.cameraResetSeq + 1
    };
    this.emit();
  }

  setScenario(scenarioId: ScenarioId): void {
    if (this.state.scenarioId === scenarioId) {
      return;
    }
    this.state = { ...this.state, scenarioId };
    this.emit();
  }

  setChunkSizeMode(chunkSizeMode: ChunkSizeMode): void {
    this.state = { ...this.state, chunkSizeMode };
    this.emit();
  }

  setHybridSearch(hybridSearch: boolean): void {
    this.state = { ...this.state, hybridSearch };
    this.emit();
  }

  setOverviewMode(overviewMode: boolean): void {
    if (this.state.overviewMode === overviewMode) {
      return;
    }
    this.state = { ...this.state, overviewMode };
    this.emit();
  }

  setSelectedFailure(selectedFailureId: string | null): void {
    this.state = { ...this.state, selectedFailureId };
    this.emit();
  }

  recordQuizAnswer(stageIndex: number, answerIndex: number): void {
    if (stageIndex < 0 || stageIndex >= RAG_STAGES.length) {
      return;
    }
    const quizAnswers = [...this.state.quizAnswers];
    quizAnswers[stageIndex] = answerIndex;
    this.state = { ...this.state, quizAnswers };
    this.emit();
  }

  subscribe(listener: WalkthroughListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }
}
