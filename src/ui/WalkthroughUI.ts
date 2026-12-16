import { RAG_STAGES, RagStage } from '../data/stages';
import { WalkthroughState, WalkthroughStore } from '../state/walkthroughStore';

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return el as T;
}

function renderList(listEl: HTMLUListElement, items: readonly string[]): void {
  listEl.replaceChildren(
    ...items.map((text) => {
      const li = document.createElement('li');
      li.textContent = text;
      return li;
    })
  );
}

export interface WalkthroughUICallbacks {
  onRetryWebGL: () => void;
}

export class WalkthroughUI {
  private readonly store: WalkthroughStore;
  private readonly callbacks: WalkthroughUICallbacks;

  private readonly stepperList: HTMLOListElement;
  private readonly panelScroll: HTMLElement;
  private readonly stageNumberTag: HTMLElement;
  private readonly stagePhaseTag: HTMLElement;
  private readonly stageTitle: HTMLElement;
  private readonly stageSubtitle: HTMLElement;
  private readonly stageSummary: HTMLElement;
  private readonly stageInput: HTMLElement;
  private readonly stageOperation: HTMLElement;
  private readonly stageOutput: HTMLElement;
  private readonly requiredList: HTMLUListElement;
  private readonly choicesList: HTMLUListElement;
  private readonly tradeoffsList: HTMLUListElement;
  private readonly limitationsList: HTMLUListElement;
  private readonly stageRationale: HTMLElement;
  private readonly stageUncertainty: HTMLElement;

  private readonly hudPhasePill: HTMLElement;
  private readonly hudPhaseText: HTMLElement;
  private readonly hudStageBadge: HTMLElement;
  private readonly stageControlWrap: HTMLElement;
  private readonly btnStageInteractive: HTMLButtonElement;
  private readonly stageInteractiveCaption: HTMLElement;

  private readonly btnPrev: HTMLButtonElement;
  private readonly btnNext: HTMLButtonElement;
  private readonly btnRestartTop: HTMLButtonElement;
  private readonly btnResetCamera: HTMLButtonElement;
  private readonly progressFill: HTMLElement;
  private readonly progressLabel: HTMLElement;

  private readonly webglErrorPanel: HTMLElement;
  private readonly webglErrorMessage: HTMLElement;
  private readonly btnRetryWebgl: HTMLButtonElement;

  private readonly stepperButtons: HTMLButtonElement[] = [];
  private lastRenderedStageIndex = -1;
  private unsubscribeStore: (() => void) | null = null;
  private motionMediaQuery: MediaQueryList | null = null;

  private readonly handleMotionChange = (event: MediaQueryListEvent) => {
    this.store.setReducedMotion(event.matches);
  };

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    switch (event.key) {
      case 'ArrowLeft':
        // In RTL reading order, ArrowLeft advances to the next step
        event.preventDefault();
        this.store.nextStage();
        break;
      case 'ArrowRight':
        // In RTL reading order, ArrowRight returns to the previous step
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
        break;
    }
  };

  constructor(store: WalkthroughStore, callbacks: WalkthroughUICallbacks) {
    this.store = store;
    this.callbacks = callbacks;

    this.stepperList = requireElement<HTMLOListElement>('stepper-list');
    this.panelScroll = requireElement<HTMLElement>('panel-scroll');
    this.stageNumberTag = requireElement<HTMLElement>('stage-number-tag');
    this.stagePhaseTag = requireElement<HTMLElement>('stage-phase-tag');
    this.stageTitle = requireElement<HTMLElement>('stage-title');
    this.stageSubtitle = requireElement<HTMLElement>('stage-subtitle');
    this.stageSummary = requireElement<HTMLElement>('stage-summary');
    this.stageInput = requireElement<HTMLElement>('stage-input');
    this.stageOperation = requireElement<HTMLElement>('stage-operation');
    this.stageOutput = requireElement<HTMLElement>('stage-output');
    this.requiredList = requireElement<HTMLUListElement>('stage-required-list');
    this.choicesList = requireElement<HTMLUListElement>('stage-choices-list');
    this.tradeoffsList = requireElement<HTMLUListElement>('stage-tradeoffs-list');
    this.limitationsList = requireElement<HTMLUListElement>('stage-limitations-list');
    this.stageRationale = requireElement<HTMLElement>('stage-rationale');
    this.stageUncertainty = requireElement<HTMLElement>('stage-uncertainty');

    this.hudPhasePill = requireElement<HTMLElement>('hud-phase-pill');
    this.hudPhaseText = requireElement<HTMLElement>('hud-phase-text');
    this.hudStageBadge = requireElement<HTMLElement>('hud-stage-badge');
    this.stageControlWrap = requireElement<HTMLElement>('stage-control-wrap');
    this.btnStageInteractive = requireElement<HTMLButtonElement>('btn-stage-interactive');
    this.stageInteractiveCaption = requireElement<HTMLElement>('stage-interactive-caption');

    this.btnPrev = requireElement<HTMLButtonElement>('btn-prev');
    this.btnNext = requireElement<HTMLButtonElement>('btn-next');
    this.btnRestartTop = requireElement<HTMLButtonElement>('btn-restart-top');
    this.btnResetCamera = requireElement<HTMLButtonElement>('btn-reset-camera');
    this.progressFill = requireElement<HTMLElement>('progress-fill');
    this.progressLabel = requireElement<HTMLElement>('progress-label');

    this.webglErrorPanel = requireElement<HTMLElement>('webgl-error-panel');
    this.webglErrorMessage = requireElement<HTMLElement>('webgl-error-message');
    this.btnRetryWebgl = requireElement<HTMLButtonElement>('btn-retry-webgl');

    const sceneHint = document.getElementById('scene-hint');
    if (sceneHint) {
      sceneHint.textContent =
        'اسحب للتدوير • مرّر للتقريب • الأسهم (يسار/يمين) أو الأرقام ١-٦ للتنقل';
    }

    this.buildStepper();
    this.bindEvents();
    this.setupReducedMotionWatcher();
    this.unsubscribeStore = this.store.subscribe((state) => this.render(state));
  }

  private buildStepper(): void {
    const items = RAG_STAGES.map((stage, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stepper-btn';
      btn.dataset.stageIndex = String(idx);
      btn.dataset.phase = stage.phase;
      btn.setAttribute('aria-label', `الانتقال إلى المرحلة ${stage.arabicNumber}: ${stage.shortLabel}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'stepper-num';
      numSpan.textContent = stage.arabicNumber;

      const textSpan = document.createElement('span');
      textSpan.className = 'stepper-text';
      textSpan.textContent = stage.shortLabel;

      btn.append(numSpan, textSpan);
      btn.addEventListener('click', () => this.store.goToStage(idx));
      this.stepperButtons.push(btn);
      li.appendChild(btn);
      return li;
    });
    this.stepperList.replaceChildren(...items);
  }

  private bindEvents(): void {
    this.btnPrev.addEventListener('click', () => this.store.prevStage());
    this.btnNext.addEventListener('click', () => {
      if (this.store.canGoNext()) {
        this.store.nextStage();
      } else {
        this.store.restart();
      }
    });
    this.btnRestartTop.addEventListener('click', () => this.store.restart());
    this.btnResetCamera.addEventListener('click', () => this.store.triggerCameraReset());
    this.btnRetryWebgl.addEventListener('click', () => this.callbacks.onRetryWebGL());

    this.btnStageInteractive.addEventListener('click', () => {
      const control = this.store.getCurrentStage().interactiveControl;
      if (control) {
        this.store.toggleInteractiveControl(control.key);
      }
    });

    window.addEventListener('keydown', this.handleKeyDown);
  }

  private setupReducedMotionWatcher(): void {
    if (typeof window.matchMedia !== 'function') {
      return;
    }
    this.motionMediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.store.setReducedMotion(this.motionMediaQuery.matches);
    this.motionMediaQuery.addEventListener('change', this.handleMotionChange);
  }

  private render(state: Readonly<WalkthroughState>): void {
    const stage = RAG_STAGES[state.currentStageIndex];
    const stageChanged = state.currentStageIndex !== this.lastRenderedStageIndex;

    if (stageChanged) {
      this.renderStageContent(stage);
      this.lastRenderedStageIndex = state.currentStageIndex;
      this.panelScroll.scrollTo({
        top: 0,
        behavior: state.reducedMotion ? 'auto' : 'smooth'
      });
    }

    this.renderStepperAndControls(stage, state);
  }

  private renderStageContent(stage: RagStage): void {
    this.stageNumberTag.textContent = `المرحلة ${stage.arabicNumber} / ٦`;
    this.stagePhaseTag.textContent = stage.phaseLabel;
    this.stagePhaseTag.dataset.phase = stage.phase;

    this.stageTitle.textContent = stage.title;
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
  }

  private renderStepperAndControls(stage: RagStage, state: Readonly<WalkthroughState>): void {
    this.stepperButtons.forEach((btn, idx) => {
      if (idx === state.currentStageIndex) {
        btn.setAttribute('aria-current', 'step');
      } else {
        btn.removeAttribute('aria-current');
      }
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

    const percent = ((state.currentStageIndex + 1) / RAG_STAGES.length) * 100;
    this.progressFill.style.width = `${percent}%`;
    this.progressLabel.textContent = `${state.currentStageIndex + 1} / ${RAG_STAGES.length}`;

    if (stage.interactiveControl) {
      const isActive = state.interactiveModes[stage.interactiveControl.key];
      this.stageControlWrap.hidden = false;
      this.btnStageInteractive.setAttribute('aria-pressed', String(isActive));
      this.btnStageInteractive.textContent = isActive
        ? stage.interactiveControl.labelActive
        : stage.interactiveControl.labelDefault;
      this.stageInteractiveCaption.textContent = isActive
        ? stage.interactiveControl.captionActive
        : stage.interactiveControl.captionDefault;
    } else {
      this.stageControlWrap.hidden = true;
    }
  }

  showWebGLError(message: string): void {
    this.webglErrorMessage.textContent = message;
    this.webglErrorPanel.hidden = false;
  }

  hideWebGLError(): void {
    this.webglErrorPanel.hidden = true;
  }

  dispose(): void {
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    this.motionMediaQuery?.removeEventListener('change', this.handleMotionChange);
    window.removeEventListener('keydown', this.handleKeyDown);
  }
}
