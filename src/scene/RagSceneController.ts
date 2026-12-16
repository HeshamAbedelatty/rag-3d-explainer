import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RAG_STAGES } from '../data/stages';
import { WalkthroughState, WalkthroughStore } from '../state/walkthroughStore';
import { BlackBoxShell } from './components/BlackBoxShell';
import { PipelineBackdrop } from './components/PipelineBackdrop';
import { DocumentPrepVisual } from './stages/DocumentPrepVisual';
import { EmbeddingsVisual } from './stages/EmbeddingsVisual';
import { GenerationVisual } from './stages/GenerationVisual';
import { QueryRetrievalVisual } from './stages/QueryRetrievalVisual';
import { VectorIndexVisual } from './stages/VectorIndexVisual';

export interface SceneControllerCallbacks {
  onRenderError: (message: string) => void;
  onRenderRecovered: () => void;
  onObjectSelect: (partId: string) => void;
}

export class RagSceneController {
  private readonly canvas: HTMLCanvasElement;
  private readonly container: HTMLElement;
  private readonly store: WalkthroughStore;
  private readonly callbacks: SceneControllerCallbacks;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private animationFrameId: number | null = null;
  private unsubscribeStore: (() => void) | null = null;

  private blackBox: BlackBoxShell | null = null;
  private backdrop: PipelineBackdrop | null = null;
  private documentPrep: DocumentPrepVisual | null = null;
  private embeddings: EmbeddingsVisual | null = null;
  private vectorIndex: VectorIndexVisual | null = null;
  private queryRetrieval: QueryRetrievalVisual | null = null;
  private generation: GenerationVisual | null = null;

  private boxOpenAmount = 0;
  private targetCameraPos = new THREE.Vector3(0.4, 3.6, 13.8);
  private targetControlsTarget = new THREE.Vector3(0, 1.3, 0);
  private isCameraTransitioning = false;
  private lastStageIndex = -1;
  private lastCameraResetSeq = -1;
  private lastOverviewMode = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private pointerDown: THREE.Vector2 | null = null;
  private hoveredPartId: string | null = null;
  private selectedPartId: string | null = null;
  private readonly highlightedMaterials: Array<{
    material: THREE.MeshStandardMaterial;
    emissive: THREE.Color;
    intensity: number;
  }> = [];
  private startTimestamp = performance.now();
  private disposed = false;

  private readonly handleContextLost = (event: Event) => {
    event.preventDefault();
    this.stopAnimationLoop();
    this.callbacks.onRenderError(
      'فُقد سياق الرسوميات ثلاثية الأبعاد (WebGL Context Lost). يمكنك إعادة المحاولة أو متابعة القراءة من اللوحة.'
    );
  };

  private readonly handleContextRestored = () => {
    this.callbacks.onRenderRecovered();
    this.startAnimationLoop();
  };

  constructor(
    canvas: HTMLCanvasElement,
    container: HTMLElement,
    store: WalkthroughStore,
    callbacks: SceneControllerCallbacks
  ) {
    this.canvas = canvas;
    this.container = container;
    this.store = store;
    this.callbacks = callbacks;

    this.canvas.addEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);

    this.initialize();
  }

  retryInitialize(): boolean {
    this.teardownRenderer();
    return this.initialize();
  }

  private initialize(): boolean {
    try {
      const gl =
        this.canvas.getContext('webgl2', { antialias: true, alpha: false }) ??
        this.canvas.getContext('webgl', { antialias: true, alpha: false });
      if (!gl) {
        this.callbacks.onRenderError(
          'المتصفح أو بيئة التشغيل الحالية لا تدعم WebGL لتشغيل العرض ثلاثي الأبعاد.'
        );
        return false;
      }

      const renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        context: gl as WebGLRenderingContext,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      this.renderer = renderer;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf1f5f9);
      scene.fog = new THREE.FogExp2(0xf1f5f9, 0.012);
      this.scene = scene;

      const { width, height } = this.measureViewport();
      const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
      this.camera = camera;

      const controls = new OrbitControls(camera, this.canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.enablePan = true;
      controls.minDistance = 2.6;
      controls.maxDistance = 30;
      controls.maxPolarAngle = Math.PI * 0.56;
      controls.minPolarAngle = 0.22;
      controls.addEventListener('start', () => {
        this.isCameraTransitioning = false;
      });
      this.controls = controls;

      this.setupLighting(scene);
      this.buildSceneObjects(scene);
      this.resizeViewport();

      this.resizeObserver = new ResizeObserver(() => this.resizeViewport());
      this.resizeObserver.observe(this.container);

      this.unsubscribeStore = this.store.subscribe((state) => this.syncToState(state));
      this.callbacks.onRenderRecovered();
      this.startAnimationLoop();
      return true;
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'خطأ غير متوقع في تهيئة WebGL.';
      this.callbacks.onRenderError(`تعذّر تشغيل محرّك WebGL ثلاثي الأبعاد: ${detail}`);
      return false;
    }
  }

  private setupLighting(scene: THREE.Scene): void {
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 1.75);
    keyLight.position.set(6, 10, 9);
    scene.add(keyLight);

    const indexingRim = new THREE.PointLight(0x2dd4bf, 3.2, 18);
    indexingRim.position.set(-4.5, 4.2, 3.5);
    scene.add(indexingRim);

    const queryRim = new THREE.PointLight(0xf59e0b, 3.2, 18);
    queryRim.position.set(4.5, 4.2, 3.5);
    scene.add(queryRim);
  }

  private buildSceneObjects(scene: THREE.Scene): void {
    this.blackBox = new BlackBoxShell();
    this.backdrop = new PipelineBackdrop();
    this.documentPrep = new DocumentPrepVisual();
    this.embeddings = new EmbeddingsVisual();
    this.vectorIndex = new VectorIndexVisual();
    this.queryRetrieval = new QueryRetrievalVisual();
    this.generation = new GenerationVisual();

    scene.add(
      this.blackBox.group,
      this.backdrop.group,
      this.documentPrep.group,
      this.embeddings.group,
      this.vectorIndex.group,
      this.queryRetrieval.group,
      this.generation.group
    );
  }

  private measureViewport(): { width: number; height: number } {
    const rect = this.container.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || this.container.clientWidth || 800));
    const height = Math.max(1, Math.round(rect.height || this.container.clientHeight || 500));
    return { width, height };
  }

  private resizeViewport(): void {
    if (!this.renderer || !this.camera) {
      return;
    }
    const { width, height } = this.measureViewport();
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private syncToState(state: Readonly<WalkthroughState>): void {
    const isInitialSync = this.lastStageIndex === -1;
    const stageChanged = state.currentStageIndex !== this.lastStageIndex;
    const resetTriggered = state.cameraResetSeq !== this.lastCameraResetSeq;
    const overviewChanged = state.overviewMode !== this.lastOverviewMode;

    if (!stageChanged && !resetTriggered && !overviewChanged) {
      return;
    }

    this.lastStageIndex = state.currentStageIndex;
    this.lastCameraResetSeq = state.cameraResetSeq;
    this.lastOverviewMode = state.overviewMode;

    const stage = RAG_STAGES[state.currentStageIndex];
    const [px, py, pz] = state.overviewMode ? [0, 7.1, 24] : stage.camera.position;
    const [tx, ty, tz] = state.overviewMode ? [0, 1.25, 0] : stage.camera.target;

    // Pull camera back gently on narrow portrait screens so the 3D stage stays well-framed
    const aspect = this.camera ? this.camera.aspect : 1.5;
    const portraitBoost = aspect < 1 ? 1 + (1 - aspect) * 0.45 : 1;

    this.targetControlsTarget.set(tx, ty, tz);
    this.targetCameraPos.set(
      tx + (px - tx) * portraitBoost,
      ty + (py - ty) * portraitBoost,
      tz + (pz - tz) * portraitBoost
    );

    if (isInitialSync || state.reducedMotion || this.camera === null || this.controls === null) {
      this.camera?.position.copy(this.targetCameraPos);
      this.controls?.target.copy(this.targetControlsTarget);
      this.controls?.update();
      this.boxOpenAmount = state.currentStageIndex === 0 && !state.overviewMode ? 0 : 1;
      this.isCameraTransitioning = false;
    } else {
      this.isCameraTransitioning = true;
    }
  }

  private startAnimationLoop(): void {
    if (this.animationFrameId !== null || this.disposed) {
      return;
    }
    const tick = (now: number) => {
      if (this.disposed) {
        return;
      }
      this.animationFrameId = requestAnimationFrame(tick);
      this.renderFrame((now - this.startTimestamp) / 1000);
    };
    this.animationFrameId = requestAnimationFrame(tick);
  }

  private stopAnimationLoop(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  private renderFrame(elapsedSeconds: number): void {
    if (!this.renderer || !this.scene || !this.camera || !this.controls) {
      return;
    }

    const state = this.store.getState();
    const targetOpen = state.currentStageIndex === 0 && !state.overviewMode ? 0 : 1;

    if (state.reducedMotion) {
      this.boxOpenAmount = targetOpen;
    } else {
      this.boxOpenAmount = THREE.MathUtils.lerp(this.boxOpenAmount, targetOpen, 0.08);
      if (Math.abs(this.boxOpenAmount - targetOpen) < 0.002) {
        this.boxOpenAmount = targetOpen;
      }
    }

    if (this.isCameraTransitioning && !state.reducedMotion) {
      this.camera.position.lerp(this.targetCameraPos, 0.075);
      this.controls.target.lerp(this.targetControlsTarget, 0.085);
      if (
        this.camera.position.distanceTo(this.targetCameraPos) < 0.04 &&
        this.controls.target.distanceTo(this.targetControlsTarget) < 0.04
      ) {
        this.isCameraTransitioning = false;
      }
    }

    const interiorVisible = this.boxOpenAmount > 0.05 || (state.currentStageIndex === 0 && state.interactiveModes.openBox);

    this.blackBox?.update(
      this.boxOpenAmount,
      elapsedSeconds,
      state.interactiveModes.openBox,
      state.reducedMotion
    );
    this.backdrop?.update(elapsedSeconds, interiorVisible, state.reducedMotion);

    const idx = state.currentStageIndex;
    this.documentPrep?.update(
      elapsedSeconds,
      state.overviewMode || idx === 1,
      state.chunkSizeMode,
      state.reducedMotion,
      state.selectedFailureId === 'bad-chunking'
    );
    this.embeddings?.update(
      elapsedSeconds,
      state.overviewMode || idx === 2,
      state.reducedMotion,
      state.selectedFailureId === 'embedding-mismatch'
    );
    this.vectorIndex?.update(
      elapsedSeconds,
      state.overviewMode || idx === 3,
      state.interactiveModes.annComparison,
      state.reducedMotion
    );
    this.queryRetrieval?.update(
      elapsedSeconds,
      state.overviewMode || idx === 4,
      state.interactiveModes.topK,
      state.hybridSearch,
      state.reducedMotion,
      state.selectedFailureId === 'retrieval-noise'
    );
    this.generation?.update(
      elapsedSeconds,
      state.overviewMode || idx === 5,
      state.reducedMotion,
      state.selectedFailureId === 'generation-hallucination'
    );

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private getIntersectedPart(event: PointerEvent): string | null {
    if (!this.camera || !this.scene) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointerNdc.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const intersections = this.raycaster.intersectObjects(this.scene.children, true);
    for (const intersection of intersections) {
      let candidate: THREE.Object3D | null = intersection.object;
      while (candidate && !candidate.userData.partId) candidate = candidate.parent;
      if (candidate?.userData.partId && typeof candidate.userData.partId === 'string') {
        const partId = candidate.userData.partId as string;
        const state = this.store.getState();
        const shellIsOpen = state.currentStageIndex !== 0 || state.interactiveModes.openBox || state.overviewMode;
        if (partId === 'black-box' && shellIsOpen) continue;
        return partId;
      }
    }
    return null;
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    this.pointerDown = new THREE.Vector2(event.clientX, event.clientY);
  };

  private readonly handlePointerUp = (event: PointerEvent) => {
    if (!this.pointerDown) return;
    const moved = this.pointerDown.distanceTo(new THREE.Vector2(event.clientX, event.clientY));
    this.pointerDown = null;
    if (moved > 6) return;
    const partId = this.getIntersectedPart(event);
    this.selectedPartId = partId;
    this.refreshPartHighlight();
    if (partId) this.callbacks.onObjectSelect(partId);
  };

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (this.pointerDown) return;
    const partId = this.getIntersectedPart(event);
    this.canvas.style.cursor = partId ? 'pointer' : '';
    if (partId !== this.hoveredPartId) {
      this.hoveredPartId = partId;
      this.refreshPartHighlight();
    }
  };

  private readonly handlePointerLeave = () => {
    this.hoveredPartId = null;
    this.canvas.style.cursor = '';
    this.refreshPartHighlight();
  };

  private refreshPartHighlight(): void {
    this.highlightedMaterials.forEach(({ material, emissive, intensity }) => {
      material.emissive.copy(emissive);
      material.emissiveIntensity = intensity;
    });
    this.highlightedMaterials.length = 0;
    if (!this.scene) return;
    const partId = this.hoveredPartId ?? this.selectedPartId;
    if (!partId) return;

    const matchingParts: THREE.Object3D[] = [];
    this.scene.traverse((object) => {
      if (object.userData.partId === partId) matchingParts.push(object);
    });
    const part = matchingParts[0];
    if (!part) return;
    part.traverse((object) => {
      const materials = Array.isArray((object as THREE.Mesh).material)
        ? (object as THREE.Mesh).material as THREE.Material[]
        : [(object as THREE.Mesh).material].filter((material): material is THREE.Material => material instanceof THREE.Material);
      materials.forEach((material) => {
        if (!(material instanceof THREE.MeshStandardMaterial)) return;
        this.highlightedMaterials.push({
          material,
          emissive: material.emissive.clone(),
          intensity: material.emissiveIntensity
        });
        material.emissive.set(0x38bdf8);
        material.emissiveIntensity = Math.max(0.65, material.emissiveIntensity);
      });
    });
  };

  private teardownRenderer(): void {
    this.stopAnimationLoop();
    this.unsubscribeStore?.();
    this.unsubscribeStore = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.controls?.dispose();
    this.controls = null;
    this.renderer?.dispose();
    this.lastStageIndex = -1;
    this.lastCameraResetSeq = -1;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
  }

  dispose(): void {
    this.disposed = true;
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.teardownRenderer();
  }
}
