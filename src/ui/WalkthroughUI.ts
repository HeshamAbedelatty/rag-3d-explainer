import { FAILURE_MODES, LEARNING_SCENARIOS, STAGE_QUIZ } from '../data/learning';
import { RAG_STAGES, RagStage } from '../data/stages';
import { WalkthroughState, WalkthroughStore } from '../state/walkthroughStore';

const PART_DETAILS: Record<string, { title: string; description: string; stageIndex: number }> = {
  'black-box': {
    title: 'الصندوق الأسود',
    description: 'واجهة النظام: سؤال ووثائق تدخل، ثم إجابة يمكن ربطها بالمصادر تخرج.',
    stageIndex: 0
  },
  'raw-docs': {
    title: 'الوثائق الخام',
    description: 'تبدأ الفهرسة باستخلاص النص وتنظيفه مع الاحتفاظ بهوية المصدر.',
    stageIndex: 1
  },
  chunking: {
    title: 'مقاطع المستند',
    description: 'تُقسّم الوثائق إلى مقاطع مناسبة للسياق وتُرفق ببيانات وصفية.',
    stageIndex: 1
  },
  overlap: {
    title: 'شريط التداخل',
    description: 'يحمل جزءًا من النص بين المقاطع المتجاورة لتقليل فقدان السياق عند الحدود.',
    stageIndex: 1
  },
  encoder: {
    title: 'مشفّر التضمين',
    description: 'يحوّل النص إلى متجه عددي؛ ويلزم فضاء متوافق بين الوثائق والاستعلام.',
    stageIndex: 2
  },
  'vector-space': {
    title: 'الفضاء الدلالي',
    description: 'تقارب النقاط تقريب بصري للتشابه الدلالي، وليس إثباتًا للتطابق المنطقي.',
    stageIndex: 2
  },
  capsules: {
    title: 'السجل المحفوظ',
    description: 'يُحفظ المتجه مع نص المقطع وبياناته الوصفية كي يمكن إرجاع الدليل.',
    stageIndex: 3
  },
  'ann-index': {
    title: 'فهرس الجيران التقريبي',
    description: 'يساعد فهرس ANN مثل HNSW على تسريع البحث مقابل احتمال فوات بعض النتائج.',
    stageIndex: 3
  },
  'query-encoder': {
    title: 'ترميز الاستعلام',
    description: 'يُمثّل السؤال في فضاء متوافق مع تضمينات الوثائق.',
    stageIndex: 4
  },
  'metadata-filter': {
    title: 'مرشّح البيانات الوصفية',
    description: 'يحدّ النتائج وفق خصائص مثل التاريخ أو القسم أو الصلاحيات.',
    stageIndex: 4
  },
  reranker: {
    title: 'إعادة الترتيب',
    description: 'يعيد ترتيب المرشحين لرفع الصلة، مع كلفة زمنية إضافية.',
    stageIndex: 4
  },
  'prompt-template': {
    title: 'قالب الموجه',
    description: 'يجمع تعليمات النظام والسؤال والمقاطع المسترجعة في مدخل النموذج.',
    stageIndex: 5
  },
  'llm-core': {
    title: 'النموذج اللغوي',
    description: 'يصوغ إجابة من السياق، لكنه قد يسيء تفسيره أو يهلوس.',
    stageIndex: 5
  },
  citations: {
    title: 'الإحالات المرجعية',
    description: 'تسهّل مراجعة المصدر، لكنها لا تضمن أن المصدر حديث أو صحيح.',
    stageIndex: 5
  }
};

const CHUNK_METRICS = {
  small: { precision: 88, continuity: 34, storage: 82, labels: ['أعلى', 'أقل', 'أعلى'] },
  balanced: { precision: 72, continuity: 76, storage: 56, labels: ['متوازنة', 'جيدة', 'متوسطة'] },
  large: { precision: 48, continuity: 90, storage: 30, labels: ['أقل', 'أعلى', 'أقل'] }
} as const;

function requireElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return element as T;
}

function renderList(listEl: HTMLUListElement, items: readonly string[]): void {
  listEl.replaceChildren(
    ...items.map((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      return item;
    })
  );
}

export interface WalkthroughUICallbacks {
  onRetryWebGL: () => void;
}

export class WalkthroughUI {
  private readonly store: WalkthroughStore;
  private readonly callbacks: WalkthroughUICallbacks;
  private readonly panelScroll = requireElement<HTMLElement>('panel-scroll');
  private readonly stepperList = requireElement<HTMLOListElement>('stepper-list');
  private readonly stageNumberTag = requireElement<HTMLElement>('stage-number-tag');
  private readonly stagePhaseTag = requireElement<HTMLElement>('stage-phase-tag');
  private readonly stageTitle = requireElement<HTMLElement>('stage-title');
  private readonly stageSubtitle = requireElement<HTMLElement>('stage-subtitle');
  private readonly stageSummary = requireElement<HTMLElement>('stage-summary');
  private readonly stageInput = requireElement<HTMLElement>('stage-input');
  private readonly stageOperation = requireElement<HTMLElement>('stage-operation');
  private readonly stageOutput = requireElement<HTMLElement>('stage-output');
  private readonly requiredList = requireElement<HTMLUListElement>('stage-required-list');
  private readonly choicesList = requireElement<HTMLUListElement>('stage-choices-list');
  private readonly tradeoffsList = requireElement<HTMLUListElement>('stage-tradeoffs-list');
  private readonly limitationsList = requireElement<HTMLUListElement>('stage-limitations-list');
  private readonly stageRationale = requireElement<HTMLElement>('stage-rationale');
  private readonly stageUncertainty = requireElement<HTMLElement>('stage-uncertainty');
  private readonly scenarioPills = requireElement<HTMLElement>('scenario-pills');
  private readonly scenarioStatusBadge = requireElement<HTMLElement>('scenario-status-badge');
  private readonly scenarioStageNote = requireElement<HTMLElement>('scenario-stage-note');
  private readonly scenarioStageSample = requireElement<HTMLElement>('scenario-stage-sample');
  private readonly quizScorePill = requireElement<HTMLElement>('quiz-score-pill');
  private readonly quizQuestion = requireElement<HTMLElement>('quiz-question');
  private readonly quizOptions = requireElement<HTMLElement>('quiz-options');
  private readonly quizFeedback = requireElement<HTMLElement>('quiz-feedback');
  private readonly chunkSimulationCard = requireElement<HTMLElement>('chunk-simulation-card');
  private readonly chunkModeOptions = requireElement<HTMLElement>('chunk-mode-options');
  private readonly retrievalSimulationCard = requireElement<HTMLElement>('retrieval-simulation-card');
  private readonly retrievalSimulationNote = requireElement<HTMLElement>('retrieval-simulation-note');
  private readonly btnHybridSearch = requireElement<HTMLButtonElement>('btn-hybrid-search');
  private readonly metricBars = {
    precision: requireElement<HTMLElement>('metric-precision'),
    continuity: requireElement<HTMLElement>('metric-continuity'),
    storage: requireElement<HTMLElement>('metric-storage')
  };
  private readonly metricValues = {
    precision: requireElement<HTMLElement>('metric-precision-value'),
    continuity: requireElement<HTMLElement>('metric-continuity-value'),
    storage: requireElement<HTMLElement>('metric-storage-value')
  };
  private readonly hudPhasePill = requireElement<HTMLElement>('hud-phase-pill');
  private readonly hudPhaseText = requireElement<HTMLElement>('hud-phase-text');
  private readonly hudStageBadge = requireElement<HTMLElement>('hud-stage-badge');
  private readonly stageControlWrap = requireElement<HTMLElement>('stage-control-wrap');
  private readonly stageControlButtons = requireElement<HTMLElement>('stage-control-buttons');
  private readonly stageInteractiveCaption = requireElement<HTMLElement>('stage-interactive-caption');
  private readonly btnPrev = requireElement<HTMLButtonElement>('btn-prev');
  private readonly btnNext = requireElement<HTMLButtonElement>('btn-next');
  private readonly btnRestartTop = requireElement<HTMLButtonElement>('btn-restart-top');
  private readonly btnResetCamera = requireElement<HTMLButtonElement>('btn-reset-camera');
  private readonly btnOverview = requireElement<HTMLButtonElement>('btn-overview-pipeline');
  private readonly btnAutoplay = requireElement<HTMLButtonElement>('btn-autoplay');
  private readonly btnMobileExpand = requireElement<HTMLButtonElement>('btn-mobile-expand');
  private readonly viewport = requireElement<HTMLElement>('scene-viewport');
  private readonly progressFill = requireElement<HTMLElement>('progress-fill');
  private readonly progressLabel = requireElement<HTMLElement>('progress-label');
  private readonly hudFailureToggle = requireElement<HTMLButtonElement>('btn-failure-drawer');
  private readonly failureOverlay = requireElement<HTMLElement>('failure-overlay-bar');
  private readonly failureChips = requireElement<HTMLElement>('failure-chips');
  private readonly failureDetailText = requireElement<HTMLElement>('failure-detail-text');
  private readonly popover = requireElement<HTMLElement>('scene-part-popover');
  private readonly popoverTitle = requireElement<HTMLElement>('popover-title');
  private readonly popoverDesc = requireElement<HTMLElement>('popover-desc');
  private readonly popoverJump = requireElement<HTMLButtonElement>('btn-popover-jump');
  private readonly webglErrorPanel = requireElement<HTMLElement>('webgl-error-panel');
  private readonly webglErrorMessage = requireElement<HTMLElement>('webgl-error-message');
  private readonly btnRetryWebgl = requireElement<HTMLButtonElement>('btn-retry-webgl');

  private readonly stepperButtons: HTMLButtonElement[] = [];
  private readonly tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.tab-btn'));
  private readonly tabPanels = Array.from(document.querySelectorAll<HTMLElement>('.tab-panel'));
  private selectedTab = 'flow';
  private lastRenderedStageIndex = -1;
  private autoplayTimer: number | null = null;
  private autoplayActive = false;
  private unsubscribeStore: (() => void) | null = null;
  private motionMediaQuery: MediaQueryList | null = null;
  private selectedPartStage = 0;

  private readonly handleMotionChange = (event: MediaQueryListEvent) => {
    this.store.setReducedMotion(event.matches);
  };

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' ||
      target.tagName === 'SELECT' || target.isContentEditable)) return;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        this.store.nextStage();
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.store.prevStage();
        break;
      case 'Home':
        event.preventDefault();
        this.store.goToStage(0);
        break;
      case 'End':
        event.preventDefault();
        this.store.goToStage(RAG_STAGES.length - 1);
        break;
      case 'r':
      case 'R':
        this.store.triggerCameraReset();
        break;
      default:
        if (event.key >= '1' && event.key <= String(RAG_STAGES.length)) {
          this.store.goToStage(Number(event.key) - 1);
        }
    }
  };

  constructor(store: WalkthroughStore, callbacks: WalkthroughUICallbacks) {
    this.store = store;
    this.callbacks = callbacks;
    this.buildStepper();
    this.buildScenarioSwitcher();
    this.buildFailureChips();
    this.buildChunkOptions();
    this.bindEvents();
    this.setupReducedMotionWatcher();
    this.unsubscribeStore = this.store.subscribe((state) => this.render(state));
  }

  private buildStepper(): void {
    const items = RAG_STAGES.map((stage, index) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'stepper-btn';
      button.dataset.stageIndex = String(index);
      button.dataset.phase = stage.phase;
      button.setAttribute('aria-label', `الانتقال إلى المرحلة ${stage.arabicNumber}: ${stage.shortLabel}`);
      const number = document.createElement('span');
      number.className = 'stepper-num';
      number.textContent = stage.arabicNumber;
      const label = document.createElement('span');
      label.className = 'stepper-text';
      label.textContent = stage.shortLabel;
      button.append(number, label);
      button.addEventListener('click', () => this.store.goToStage(index));
      this.stepperButtons.push(button);
      item.appendChild(button);
      return item;
    });
    this.stepperList.replaceChildren(...items);
  }

  private buildScenarioSwitcher(): void {
    this.scenarioPills.replaceChildren(...LEARNING_SCENARIOS.map((scenario) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'scenario-pill-btn';
      button.dataset.scenario = scenario.id;
      button.textContent = scenario.label;
      button.addEventListener('click', () => this.store.setScenario(scenario.id));
      return button;
    }));
  }

  private buildFailureChips(): void {
    this.failureChips.replaceChildren(...FAILURE_MODES.map((failure) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'failure-chip-btn';
      button.dataset.failure = failure.id;
      button.textContent = failure.label;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => {
        this.store.setSelectedFailure(failure.id);
        this.store.goToStage(failure.stageIndex);
      });
      return button;
    }));
  }

  private buildChunkOptions(): void {
    const options = [
      { id: 'small', label: 'صغير جدًا' },
      { id: 'balanced', label: 'متوازن بتداخل' },
      { id: 'large', label: 'كبير جدًا' }
    ] as const;
    this.chunkModeOptions.replaceChildren(...options.map((option) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'simulation-option-btn';
      button.dataset.chunkMode = option.id;
      button.textContent = option.label;
      button.addEventListener('click', () => this.store.setChunkSizeMode(option.id));
      return button;
    }));
  }

  private bindEvents(): void {
    this.btnPrev.addEventListener('click', () => this.store.prevStage());
    this.btnNext.addEventListener('click', () => {
      if (this.store.canGoNext()) this.store.nextStage();
      else this.store.restart();
    });
    this.btnRestartTop.addEventListener('click', () => {
      this.stopAutoplay();
      this.store.restart();
    });
    this.btnResetCamera.addEventListener('click', () => this.store.triggerCameraReset());
    this.btnRetryWebgl.addEventListener('click', () => this.callbacks.onRetryWebGL());
    this.btnOverview.addEventListener('click', () => {
      this.store.setOverviewMode(!this.store.getState().overviewMode);
      this.btnOverview.setAttribute('aria-pressed', String(this.store.getState().overviewMode));
    });
    this.btnAutoplay.addEventListener('click', () => {
      if (this.autoplayActive) this.stopAutoplay();
      else this.startAutoplay();
    });
    this.btnMobileExpand.addEventListener('click', () => {
      const expanded = this.viewport.classList.toggle('scene-viewport--expanded');
      this.btnMobileExpand.setAttribute('aria-pressed', String(expanded));
      this.btnMobileExpand.textContent = expanded ? 'تصغير المشهد' : 'تكبير المشهد';
      window.setTimeout(() => window.dispatchEvent(new Event('resize')), 240);
    });
    this.hudFailureToggle.addEventListener('click', () => this.toggleFailureOverlay());
    requireElement<HTMLButtonElement>('btn-close-failures').addEventListener('click', () => this.closeFailureOverlay());
    requireElement<HTMLButtonElement>('btn-close-popover').addEventListener('click', () => {
      this.popover.hidden = true;
    });
    this.popoverJump.addEventListener('click', () => {
      this.store.goToStage(this.selectedPartStage);
      this.popover.hidden = true;
    });
    this.btnHybridSearch.addEventListener('click', () => {
      this.store.setHybridSearch(!this.store.getState().hybridSearch);
    });
    this.tabButtons.forEach((button, index) => {
      button.addEventListener('click', () => this.selectTab(button.dataset.tab ?? 'flow'));
      button.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') return;
        event.preventDefault();
        const nextIndex = event.key === 'Home' ? 0
          : event.key === 'End' ? this.tabButtons.length - 1
          : (index + (event.key === 'ArrowLeft' ? 1 : -1) + this.tabButtons.length) % this.tabButtons.length;
        this.tabButtons[nextIndex].focus();
        this.selectTab(this.tabButtons[nextIndex].dataset.tab ?? 'flow');
      });
    });
    window.addEventListener('keydown', this.handleKeyDown);
  }

  private selectTab(tab: string): void {
    this.selectedTab = tab;
    this.tabButtons.forEach((button) => {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    this.tabPanels.forEach((panel) => {
      panel.hidden = panel.id !== `tab-panel-${tab}`;
    });
  }

  private toggleFailureOverlay(): void {
    const open = this.failureOverlay.hidden;
    this.failureOverlay.hidden = !open;
    this.hudFailureToggle.setAttribute('aria-expanded', String(open));
    if (!open) this.store.setSelectedFailure(null);
  }

  private closeFailureOverlay(): void {
    this.failureOverlay.hidden = true;
    this.hudFailureToggle.setAttribute('aria-expanded', 'false');
    this.store.setSelectedFailure(null);
  }

  private startAutoplay(): void {
    this.autoplayActive = true;
    this.btnAutoplay.setAttribute('aria-pressed', 'true');
    this.btnAutoplay.textContent = 'إيقاف التلقائي';
    this.autoplayTimer = window.setInterval(() => {
      if (this.store.canGoNext()) this.store.nextStage();
      else this.stopAutoplay();
    }, 5500);
  }

  private stopAutoplay(): void {
    this.autoplayActive = false;
    this.btnAutoplay.setAttribute('aria-pressed', 'false');
    this.btnAutoplay.textContent = 'تشغيل تلقائي';
    if (this.autoplayTimer !== null) {
      window.clearInterval(this.autoplayTimer);
      this.autoplayTimer = null;
    }
  }

  private setupReducedMotionWatcher(): void {
    if (typeof window.matchMedia !== 'function') return;
    this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.store.setReducedMotion(this.motionMediaQuery.matches);
    this.motionMediaQuery.addEventListener('change', this.handleMotionChange);
  }

  private render(state: Readonly<WalkthroughState>): void {
    const stage = RAG_STAGES[state.currentStageIndex];
    if (state.currentStageIndex !== this.lastRenderedStageIndex) {
      this.renderStageContent(stage);
      this.lastRenderedStageIndex = state.currentStageIndex;
      this.panelScroll.scrollTo({ top: 0, behavior: state.reducedMotion ? 'auto' : 'smooth' });
    }
    this.renderScenario(state, stage);
    this.renderQuiz(state);
    this.renderSimulations(state, stage);
    this.renderStepperAndControls(stage, state);
    this.renderFailures(state);
    this.btnOverview.setAttribute('aria-pressed', String(state.overviewMode));
  }

  private renderStageContent(stage: RagStage): void {
    this.stageNumberTag.textContent = `المرحلة ${stage.arabicNumber} / ٦`;
    this.stagePhaseTag.textContent = stage.phaseLabel;
    this.stagePhaseTag.dataset.phase = stage.phase;
    this.renderBidiHeading(stage.title);
    this.stageSubtitle.textContent = stage.subtitle;
    this.stageSummary.textContent = stage.summary;
    this.stageInput.textContent = stage.ioFlow.input;
    this.stageOperation.textContent = stage.ioFlow.operation;
    this.stageOutput.textContent = stage.ioFlow.output;
    renderList(this.requiredList, stage.distinction.requiredConcepts);
    renderList(this.choicesList, stage.distinction.commonChoices);
    renderList(this.tradeoffsList, stage.tradeOffs);
    renderList(this.limitationsList, stage.limitations);
    this.stageRationale.textContent = stage.verification.rationale;
    this.stageUncertainty.textContent = stage.verification.uncertaintyNote;
    this.hudPhasePill.className = `hud-pill hud-pill--${stage.phase}`;
    this.hudPhaseText.textContent = stage.phaseLabel;
    this.hudStageBadge.textContent = `المرحلة ${stage.index + 1} من ${RAG_STAGES.length}`;
    this.selectTab(this.selectedTab);
  }

  private renderBidiHeading(title: string): void {
    const fragment = document.createDocumentFragment();
    const englishTerms = /\([^()]*[A-Za-z][^()]*\)/g;
    let lastIndex = 0;
    for (const match of title.matchAll(englishTerms)) {
      const start = match.index ?? 0;
      fragment.append(document.createTextNode(title.slice(lastIndex, start)));
      const isolatedTerm = document.createElement('bdi');
      isolatedTerm.dir = 'ltr';
      isolatedTerm.textContent = match[0];
      fragment.appendChild(isolatedTerm);
      lastIndex = start + match[0].length;
    }
    fragment.append(document.createTextNode(title.slice(lastIndex)));
    this.stageTitle.replaceChildren(fragment);
  }

  private renderScenario(state: Readonly<WalkthroughState>, stage: RagStage): void {
    const scenario = LEARNING_SCENARIOS.find((item) => item.id === state.scenarioId);
    if (!scenario) throw new Error(`Unknown learning scenario: ${state.scenarioId}`);
    this.scenarioPills.querySelectorAll<HTMLButtonElement>('.scenario-pill-btn').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.scenario === scenario.id));
    });
    this.scenarioStatusBadge.textContent = scenario.status;
    this.scenarioStageNote.textContent = scenario.stageNotes[stage.index];
    this.scenarioStageSample.textContent = scenario.stageSamples[stage.index];
  }

  private renderQuiz(state: Readonly<WalkthroughState>): void {
    const stageIndex = state.currentStageIndex;
    const question = STAGE_QUIZ[stageIndex];
    const selected = state.quizAnswers[stageIndex];
    const score = state.quizAnswers.reduce<number>((total, answer, index) =>
      total + (answer === STAGE_QUIZ[index].correctIndex ? 1 : 0), 0);
    this.quizScorePill.textContent = `${score} / ${STAGE_QUIZ.length}`;
    this.quizQuestion.textContent = question.question;
    this.quizOptions.replaceChildren(...question.options.map((option, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'quiz-option-btn';
      button.textContent = option;
      button.disabled = selected !== null;
      if (selected !== null) {
        if (index === question.correctIndex) button.dataset.status = 'correct';
        else if (index === selected) button.dataset.status = 'wrong';
      }
      button.addEventListener('click', () => this.store.recordQuizAnswer(stageIndex, index));
      return button;
    }));
    this.quizFeedback.hidden = selected === null;
    if (selected !== null) {
      const isCorrect = selected === question.correctIndex;
      this.quizFeedback.dataset.status = isCorrect ? 'correct' : 'wrong';
      this.quizFeedback.textContent = `${isCorrect ? 'إجابة صحيحة. ' : 'ليست الإجابة الصحيحة. '}${question.explanation}`;
    }
  }

  private renderSimulations(state: Readonly<WalkthroughState>, stage: RagStage): void {
    this.chunkSimulationCard.hidden = stage.index !== 1;
    this.retrievalSimulationCard.hidden = stage.index !== 4;
    this.chunkModeOptions.querySelectorAll<HTMLButtonElement>('.simulation-option-btn').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.chunkMode === state.chunkSizeMode));
    });
    const metrics = CHUNK_METRICS[state.chunkSizeMode];
    this.metricBars.precision.style.width = `${metrics.precision}%`;
    this.metricBars.continuity.style.width = `${metrics.continuity}%`;
    this.metricBars.storage.style.width = `${metrics.storage}%`;
    this.metricValues.precision.textContent = metrics.labels[0];
    this.metricValues.continuity.textContent = metrics.labels[1];
    this.metricValues.storage.textContent = metrics.labels[2];
    this.btnHybridSearch.setAttribute('aria-pressed', String(state.hybridSearch));
    this.btnHybridSearch.textContent = state.hybridSearch ? 'إيقاف البحث الهجين' : 'تفعيل البحث الهجين';
    this.retrievalSimulationNote.textContent = state.hybridSearch
      ? 'البحث الهجين يجمع التشابه الدلالي مع المطابقة المعجمية، ما يساعد على التقاط المعرّف الدقيق HR-402.'
      : 'البحث المتجهي قد يجد المعنى القريب، لكنه قد يفوّت رمزًا حرفيًا مثل HR-402؛ جرّب البحث الهجين.';
  }

  private renderStepperAndControls(stage: RagStage, state: Readonly<WalkthroughState>): void {
    this.stepperButtons.forEach((button, index) => {
      if (index === state.currentStageIndex) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    this.btnPrev.disabled = !this.store.canGoPrev();
    if (state.currentStageIndex === 0) {
      this.btnNext.textContent = 'افتح الصندوق: التالي';
      this.btnNext.setAttribute('aria-label', 'فتح الصندوق الأسود والانتقال للمرحلة الثانية');
    } else if (this.store.canGoNext()) {
      this.btnNext.textContent = 'التالي';
      this.btnNext.setAttribute('aria-label', 'الانتقال إلى المرحلة التالية');
    } else {
      this.btnNext.textContent = 'إعادة الجولة';
      this.btnNext.setAttribute('aria-label', 'إعادة بدء الجولة من المرحلة الأولى');
    }
    this.progressFill.style.width = `${((state.currentStageIndex + 1) / RAG_STAGES.length) * 100}%`;
    this.progressLabel.textContent = `${state.currentStageIndex + 1} / ${RAG_STAGES.length}`;
    this.renderStageControl(stage, state);
  }

  private renderStageControl(stage: RagStage, state: Readonly<WalkthroughState>): void {
    this.stageControlButtons.replaceChildren();
    let caption = '';
    let button: HTMLButtonElement | null = null;
    if (stage.index === 0) {
      button = this.makeControlButton(
        state.interactiveModes.openBox ? 'إغلاق الصندوق' : 'معاينة فتح الصندوق',
        state.interactiveModes.openBox,
        () => this.store.toggleInteractiveControl('openBox')
      );
      caption = state.interactiveModes.openBox
        ? 'تم كشف المسارين داخل الصندوق.'
        : 'الصندوق مغلق؛ افتحه لمعاينة البنية الداخلية.';
    } else if (stage.index === 3) {
      button = this.makeControlButton(
        state.interactiveModes.annComparison ? 'إبراز السجلات المحفوظة' : 'إبراز طبقات ANN',
        state.interactiveModes.annComparison,
        () => this.store.toggleInteractiveControl('annComparison')
      );
      caption = state.interactiveModes.annComparison
        ? 'المشهد يبرز اقتران المتجه والنص والبيانات.'
        : 'المشهد يبرز طبقات الفهرس التقريبي.';
    } else if (stage.index === 4) {
      button = this.makeControlButton(
        state.interactiveModes.topK ? 'حصر النتائج في Top-K=3' : 'توسيع النتائج إلى Top-K=6',
        state.interactiveModes.topK,
        () => this.store.toggleInteractiveControl('topK')
      );
      caption = state.interactiveModes.topK
        ? 'نتائج أوسع قد تزيد التغطية والضوضاء.'
        : 'نتائج مركّزة تقلل الضوضاء وقد تفوّت فقرة.';
    }
    this.stageControlWrap.hidden = button === null;
    if (button) this.stageControlButtons.appendChild(button);
    this.stageInteractiveCaption.textContent = caption;
  }

  private makeControlButton(label: string, active: boolean, action: () => void): HTMLButtonElement {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stage-interactive-btn';
    button.setAttribute('aria-pressed', String(active));
    button.textContent = label;
    button.addEventListener('click', action);
    return button;
  }

  private renderFailures(state: Readonly<WalkthroughState>): void {
    this.failureChips.querySelectorAll<HTMLButtonElement>('.failure-chip-btn').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.failure === state.selectedFailureId));
    });
    const selectedFailure = FAILURE_MODES.find((item) => item.id === state.selectedFailureId);
    this.failureDetailText.textContent = selectedFailure?.detail ?? 'اختر نمط فشل لإبراز المرحلة التي قد يبدأ منها.';
  }

  showObjectDetails(partId: string): void {
    const detail = PART_DETAILS[partId];
    if (!detail) return;
    this.selectedPartStage = detail.stageIndex;
    this.popoverTitle.textContent = detail.title;
    this.popoverDesc.textContent = detail.description;
    this.popoverJump.hidden = detail.stageIndex === this.store.getState().currentStageIndex;
    this.popover.hidden = false;
  }

  showWebGLError(message: string): void {
    this.webglErrorMessage.textContent = message;
    this.webglErrorPanel.hidden = false;
  }

  hideWebGLError(): void {
    this.webglErrorPanel.hidden = true;
  }

  dispose(): void {
    this.stopAutoplay();
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    this.motionMediaQuery?.removeEventListener('change', this.handleMotionChange);
    window.removeEventListener('keydown', this.handleKeyDown);
  }
}
