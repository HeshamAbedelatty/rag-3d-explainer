import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

function tagPartRecursive(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export class QueryRetrievalVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly queryEncoder: THREE.Mesh;
  private readonly queryVectorOrb: THREE.Mesh;
  private readonly probeBeamsGroup = new THREE.Group();
  private readonly hybridBeamsGroup = new THREE.Group();
  private readonly topKBlocks: THREE.Mesh[] = [];
  private readonly extraKBlocks: THREE.Mesh[] = [];
  private readonly rerankerRing: THREE.Mesh;
  private readonly modeBadge: THREE.Sprite;
  private readonly hybridBadge: THREE.Sprite;
  private readonly failureHalo: THREE.Mesh;

  constructor() {
    this.group.name = 'QueryRetrievalVisual';
    this.group.position.set(3.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٥. الاستعلام والاسترجاع', {
      borderColor: '#b45309',
      textColor: '#92400e',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    const queryTex = createCardCanvasTexture(
      'سؤال المستخدم (Query)',
      ['كم يومًا أستحق من', 'الإجازة السنوية؟', 'نموذج: HR-402'],
      '#d97706',
      '#ffffff'
    );
    const queryCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.72, 0.06),
      new THREE.MeshStandardMaterial({ map: queryTex, roughness: 0.4 })
    );
    queryCard.position.set(-0.38, 1.85, 1.55);
    queryCard.rotation.y = -0.22;
    tagPartRecursive(queryCard, 'query-encoder');
    this.group.add(queryCard);

    this.queryEncoder = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        wireframe: true
      })
    );
    this.queryEncoder.position.set(-0.38, 1.05, 0.72);
    tagPartRecursive(this.queryEncoder, 'query-encoder');
    this.group.add(this.queryEncoder);

    const encoderBadge = createArabicLabelSprite('نفس نموذج التضمين', {
      borderColor: '#0284c7',
      fontSize: 18,
      worldHeight: 0.24
    });
    encoderBadge.position.set(-0.38, 0.48, 0.82);
    this.group.add(encoderBadge);

    this.queryVectorOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xd97706,
        emissiveIntensity: 0.35
      })
    );
    this.queryVectorOrb.position.set(-0.68, 1.35, 0);
    this.group.add(this.queryVectorOrb);

    const filterGate = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xb45309,
        roughness: 0.3
      })
    );
    filterGate.position.set(-1.24, 1.35, 0);
    filterGate.rotation.y = Math.PI / 2;
    tagPartRecursive(filterGate, 'metadata-filter');
    this.group.add(filterGate);

    const filterLabel = createArabicLabelSprite('مرشّح البيانات الوصفية', {
      borderColor: '#b45309',
      fontSize: 18,
      worldHeight: 0.24
    });
    filterLabel.position.set(-1.24, 0.66, 0.35);
    this.group.add(filterLabel);

    // Dense Vector Search Probe Rays
    const targetOffsets = [-0.45, 0.0, 0.45, -0.7, 0.75];
    targetOffsets.forEach((dy, idx) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.68, 1.35, 0),
        new THREE.Vector3(-2.6, 1.35 + dy, idx % 2 === 0 ? 0.4 : -0.45)
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          color: idx < 3 ? 0xd97706 : 0xea580c,
          transparent: true,
          opacity: idx < 3 ? 0.85 : 0.45
        })
      );
      this.probeBeamsGroup.add(line);
    });
    this.group.add(this.probeBeamsGroup);

    // Hybrid BM25 Exact Keyword Rays (shown when searchMode === 'hybrid')
    [-0.18, 0.22].forEach((dy) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.68, 1.48, 0.2),
        new THREE.Vector3(-2.6, 1.48 + dy, 0.65)
      ]);
      this.hybridBeamsGroup.add(
        new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: 0x0f766e, transparent: true, opacity: 0.9 })
        )
      );
    });
    this.hybridBeamsGroup.visible = false;
    this.group.add(this.hybridBeamsGroup);

    for (let i = 0; i < 3; i++) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.22, 0.45),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3 })
      );
      block.position.set(0.32, 1.85 - i * 0.45, -0.15);
      tagPartRecursive(block, 'reranker');
      this.group.add(block);
      this.topKBlocks.push(block);
    }

    for (let i = 0; i < 3; i++) {
      const extra = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.18, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0xb91c1c,
          transparent: true,
          opacity: 0.82
        })
      );
      extra.position.set(0.32, 0.55 - i * 0.26, -0.55);
      extra.visible = false;
      this.group.add(extra);
      this.extraKBlocks.push(extra);
    }

    this.rerankerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.14, 6),
      new THREE.MeshStandardMaterial({
        color: 0x6d28d9,
        wireframe: true
      })
    );
    this.rerankerRing.position.set(0.95, 1.35, 0);
    this.rerankerRing.rotation.z = Math.PI / 2;
    tagPartRecursive(this.rerankerRing, 'reranker');
    this.group.add(this.rerankerRing);

    const rerankLabel = createArabicLabelSprite('إعادة الترتيب (Reranker)', {
      borderColor: '#6d28d9',
      textColor: '#5b21b6',
      fontSize: 18,
      worldHeight: 0.24
    });
    rerankLabel.position.set(0.95, 0.72, 0.35);
    this.group.add(rerankLabel);

    this.modeBadge = createArabicLabelSprite('Top-K = 6 (مقاطع هامشية إضافية)', {
      borderColor: '#b91c1c',
      textColor: '#991b1b',
      fontSize: 18,
      worldHeight: 0.24
    });
    this.modeBadge.position.set(0.25, 0.14, 0.55);
    this.modeBadge.visible = false;
    this.group.add(this.modeBadge);

    this.hybridBadge = createArabicLabelSprite('بحث هجين (متجهات + BM25 للمعرفات)', {
      borderColor: '#0f766e',
      textColor: '#0f766e',
      fontSize: 18,
      worldHeight: 0.24
    });
    this.hybridBadge.position.set(-0.4, 2.35, 0.15);
    this.hybridBadge.visible = false;
    this.group.add(this.hybridBadge);

    this.failureHalo = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.32, 36),
      new THREE.MeshBasicMaterial({
        color: 0xdc2626,
        transparent: true,
        opacity: 0.75,
        side: THREE.DoubleSide
      })
    );
    this.failureHalo.rotation.x = -Math.PI / 2;
    this.failureHalo.position.set(0, -0.42, 0);
    this.failureHalo.visible = false;
    this.group.add(this.failureHalo);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    expandedTopKMode: boolean,
    hybridMode: boolean,
    reducedMotion: boolean,
    hasFailureAlert = false
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.32;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;

    this.extraKBlocks.forEach((b) => {
      b.visible = expandedTopKMode;
    });
    this.modeBadge.visible = expandedTopKMode;
    this.hybridBeamsGroup.visible = hybridMode;
    this.hybridBadge.visible = hybridMode;

    this.failureHalo.visible = hasFailureAlert;
    if (hasFailureAlert && !reducedMotion) {
      const s = 1 + 0.08 * Math.sin(elapsedSeconds * 4);
      this.failureHalo.scale.set(s, s, 1);
    }

    if (!reducedMotion) {
      this.queryEncoder.rotation.y = elapsedSeconds * (isFocused ? 1.1 : 0.45);
      this.rerankerRing.rotation.x = elapsedSeconds * (isFocused ? 0.9 : 0.35);

      this.topKBlocks.forEach((block, idx) => {
        block.position.x = 0.32 + (isFocused ? Math.sin(elapsedSeconds * 2.5 + idx) * 0.04 : 0);
      });
    }
  }
}
