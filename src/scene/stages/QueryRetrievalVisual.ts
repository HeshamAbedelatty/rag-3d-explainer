import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

export class QueryRetrievalVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly queryEncoder: THREE.Mesh;
  private readonly queryVectorOrb: THREE.Mesh;
  private readonly probeBeamsGroup = new THREE.Group();
  private readonly topKBlocks: THREE.Mesh[] = [];
  private readonly extraKBlocks: THREE.Mesh[] = [];
  private readonly rerankerRing: THREE.Mesh;
  private readonly modeBadgeTop3: THREE.Sprite;
  private readonly modeBadgeTop6: THREE.Sprite;

  constructor() {
    this.group.name = 'QueryRetrievalVisual';
    this.group.position.set(3.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٥. الاستعلام والاسترجاع', {
      borderColor: '#f59e0b',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // User Query Card entering at front
    const queryTex = createCardCanvasTexture(
      'سؤال المستخدم (Query)',
      ['ما شروط استحقاق', 'الإجازة السنوية؟', 'القسم: الموارد البشرية'],
      '#f59e0b',
      '#1e1406'
    );
    const queryCard = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.72, 0.06),
      new THREE.MeshStandardMaterial({ map: queryTex, roughness: 0.4 })
    );
    queryCard.position.set(-0.38, 1.85, 1.55);
    queryCard.rotation.y = -0.22;
    this.group.add(queryCard);

    // Same-Model Query Encoder (matches Stage 3 cyan octahedron to show shared vector space!)
    this.queryEncoder = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        wireframe: true
      })
    );
    this.queryEncoder.position.set(-0.38, 1.05, 0.72);
    this.group.add(this.queryEncoder);

    const encoderBadge = createArabicLabelSprite('نفس نموذج التضمين', {
      bgColor: 'rgba(8, 22, 42, 0.92)',
      borderColor: '#38bdf8',
      fontSize: 18,
      worldHeight: 0.24
    });
    encoderBadge.position.set(-0.38, 0.48, 0.82);
    this.group.add(encoderBadge);

    // Query Vector Orb
    this.queryVectorOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 18, 18),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.2
      })
    );
    this.queryVectorOrb.position.set(-0.68, 1.35, 0);
    this.group.add(this.queryVectorOrb);

    // Metadata Filter Gate (sits between Query Vector and Vector Index)
    const filterGate = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.04, 12, 32),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.65
      })
    );
    filterGate.position.set(-1.24, 1.35, 0);
    filterGate.rotation.y = Math.PI / 2;
    this.group.add(filterGate);

    const filterLabel = createArabicLabelSprite('مرشّح البيانات الوصفية', {
      bgColor: 'rgba(54, 30, 8, 0.92)',
      borderColor: '#fbbf24',
      fontSize: 18,
      worldHeight: 0.24
    });
    filterLabel.position.set(-1.24, 0.66, 0.35);
    this.group.add(filterLabel);

    // Similarity Search Probe Beams reaching back into Vector Index
    const targetOffsets = [-0.45, 0.0, 0.45, -0.7, 0.75];
    targetOffsets.forEach((dy, idx) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-0.68, 1.35, 0),
        new THREE.Vector3(-2.6, 1.35 + dy, idx % 2 === 0 ? 0.4 : -0.45)
      ]);
      const line = new THREE.Line(
        geo,
        new THREE.LineBasicMaterial({
          color: idx < 3 ? 0xfbbf24 : 0xf97316,
          transparent: true,
          opacity: idx < 3 ? 0.75 : 0.35
        })
      );
      this.probeBeamsGroup.add(line);
    });
    this.group.add(this.probeBeamsGroup);

    // Top-K Core Candidates (K=3)
    for (let i = 0; i < 3; i++) {
      const block = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.22, 0.45),
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 0.65
        })
      );
      block.position.set(0.32, 1.85 - i * 0.45, -0.15);
      this.group.add(block);
      this.topKBlocks.push(block);
    }

    // Extra K=6 marginal/noisy candidates
    for (let i = 0; i < 3; i++) {
      const extra = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.18, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0x9a3412,
          emissive: 0x7c2d12,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.8
        })
      );
      extra.position.set(0.32, 0.55 - i * 0.26, -0.55);
      extra.visible = false;
      this.group.add(extra);
      this.extraKBlocks.push(extra);
    }

    // Reranker Precision Gate
    this.rerankerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.14, 6),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.65,
        wireframe: true
      })
    );
    this.rerankerRing.position.set(0.95, 1.35, 0);
    this.rerankerRing.rotation.z = Math.PI / 2;
    this.group.add(this.rerankerRing);

    const rerankLabel = createArabicLabelSprite('إعادة الترتيب (Reranker)', {
      bgColor: 'rgba(31, 20, 56, 0.92)',
      borderColor: '#a78bfa',
      fontSize: 18,
      worldHeight: 0.25
    });
    rerankLabel.position.set(0.95, 0.72, 0.35);
    this.group.add(rerankLabel);

    this.modeBadgeTop3 = createArabicLabelSprite('Top-K = 3 (تركيز عالٍ وضوضاء أقل)', {
      bgColor: 'rgba(54, 30, 8, 0.92)',
      borderColor: '#fbbf24',
      fontSize: 18,
      worldHeight: 0.25
    });
    this.modeBadgeTop3.position.set(0.25, 0.15, 0.55);
    this.group.add(this.modeBadgeTop3);

    this.modeBadgeTop6 = createArabicLabelSprite('Top-K = 6 (مقاطع هامشية إضافية تزيد الضوضاء)', {
      bgColor: 'rgba(67, 20, 7, 0.94)',
      borderColor: '#fb923c',
      fontSize: 18,
      worldHeight: 0.25
    });
    this.modeBadgeTop6.position.set(0.25, 0.15, 0.55);
    this.modeBadgeTop6.visible = false;
    this.group.add(this.modeBadgeTop6);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    expandedTopKMode: boolean,
    reducedMotion: boolean
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.35;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;
    this.extraKBlocks.forEach((b) => {
      b.visible = expandedTopKMode;
    });
    this.modeBadgeTop3.visible = !expandedTopKMode;
    this.modeBadgeTop6.visible = expandedTopKMode;

    if (!reducedMotion) {
      this.queryEncoder.rotation.y = elapsedSeconds * (isFocused ? 1.1 : 0.45);
      this.rerankerRing.rotation.x = elapsedSeconds * (isFocused ? 0.9 : 0.35);

      this.topKBlocks.forEach((block, idx) => {
        block.position.x = 0.32 + (isFocused ? Math.sin(elapsedSeconds * 2.5 + idx) * 0.04 : 0);
      });
    }
  }
}
