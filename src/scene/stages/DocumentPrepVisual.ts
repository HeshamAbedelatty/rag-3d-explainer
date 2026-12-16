import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

export type ChunkSizeMode = 'small' | 'balanced' | 'large';

function tagPartRecursive(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export class DocumentPrepVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly scannerRing: THREE.Mesh;
  private readonly balancedChunksGroup = new THREE.Group();
  private readonly smallChunksGroup = new THREE.Group();
  private readonly largeChunksGroup = new THREE.Group();
  private readonly balancedBlocks: THREE.Mesh[] = [];
  private readonly failureHalo: THREE.Mesh;

  constructor() {
    this.group.name = 'DocumentPrepVisual';
    this.group.position.set(-6.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٢. تجهيز المستندات', {
      borderColor: '#0f766e',
      textColor: '#0f766e',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // Raw Documents
    const docConfigs = [
      { title: 'سياسة_العمل.pdf', lines: ['البند الأول: الإجازات', 'يستحق الموظف ٣٠ يومًا', 'تُقدَّم عبر البوابة'], accent: '#0284c7', z: -0.75, ry: 0.25 },
      { title: 'دليل_التشغيل.docx', lines: ['إجراء نموذج HR-402', 'التحقق من الضغط', 'توثيق الأعطال فورًا'], accent: '#0f766e', z: 0.0, ry: 0.12 },
      { title: 'أسئلة_شائعة.md', lines: ['س: كيف يُفعّل الحساب؟', 'ج: عبر البوابة الداخلية', 'مع التحقق الثنائي'], accent: '#6d28d9', z: 0.75, ry: -0.1 }
    ];

    const docsGroup = new THREE.Group();
    docConfigs.forEach((doc, idx) => {
      const tex = createCardCanvasTexture(doc.title, doc.lines, doc.accent, '#ffffff');
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.25, 0.06),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.4,
          metalness: 0.08
        })
      );
      card.position.set(-1.18 + idx * 0.06, 1.35 + (idx - 1) * 0.1, doc.z);
      card.rotation.y = doc.ry + 0.42;
      docsGroup.add(card);
    });
    tagPartRecursive(docsGroup, 'raw-docs');
    this.group.add(docsGroup);

    const rawLabel = createArabicLabelSprite('استيعاب وتنظيف النص', {
      borderColor: '#0284c7',
      fontSize: 20,
      worldHeight: 0.28
    });
    rawLabel.position.set(-1.1, 0.22, 0.85);
    this.group.add(rawLabel);

    // Cleaning Scanner Ring
    this.scannerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.048, 16, 42),
      new THREE.MeshStandardMaterial({
        color: 0x0f766e,
        emissive: 0x0d9488,
        emissiveIntensity: 0.35
      })
    );
    this.scannerRing.position.set(-0.28, 1.35, 0);
    this.scannerRing.rotation.y = Math.PI / 2;
    tagPartRecursive(this.scannerRing, 'chunking');
    this.group.add(this.scannerRing);

    // 1) Balanced Chunks + Overlap + Metadata
    const chunkColors = [0x0284c7, 0x0d9488, 0x0f766e, 0x0369a1, 0x0891b2];
    for (let i = 0; i < 5; i++) {
      const y = 2.05 - i * 0.36;
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.22, 0.52),
        new THREE.MeshStandardMaterial({
          color: chunkColors[i],
          roughness: 0.32,
          metalness: 0.18
        })
      );
      chunk.position.set(0.72, y, 0);
      tagPartRecursive(chunk, 'chunking');
      this.balancedChunksGroup.add(chunk);
      this.balancedBlocks.push(chunk);

      const metaTag = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xd97706,
          roughness: 0.3
        })
      );
      metaTag.position.set(1.18, y, 0.18);
      tagPartRecursive(metaTag, 'chunking');
      this.balancedChunksGroup.add(metaTag);

      if (i < 4) {
        const overlapRibbon = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.12, 0.58),
          new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.6
          })
        );
        overlapRibbon.position.set(0.72, y - 0.18, 0);
        tagPartRecursive(overlapRibbon, 'overlap');
        this.balancedChunksGroup.add(overlapRibbon);
      }
    }

    const balancedBadge = createArabicLabelSprite('تقطيع متوازن + تداخل + بيانات وصفية', {
      borderColor: '#0f766e',
      fontSize: 19,
      worldHeight: 0.27
    });
    balancedBadge.position.set(0.78, 0.18, 0.65);
    this.balancedChunksGroup.add(balancedBadge);
    this.group.add(this.balancedChunksGroup);

    // 2) Small Fragmented Chunks (no overlap)
    for (let i = 0; i < 8; i++) {
      const y = 2.18 - i * 0.24;
      const smallChunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.12, 0.4),
        new THREE.MeshStandardMaterial({
          color: 0xea580c,
          roughness: 0.35
        })
      );
      smallChunk.position.set(0.72 + (i % 2 === 0 ? -0.06 : 0.06), y, 0);
      tagPartRecursive(smallChunk, 'chunking');
      this.smallChunksGroup.add(smallChunk);
    }
    const smallBadge = createArabicLabelSprite('مقاطع صغيرة جدًا (فقدان الترابط)', {
      borderColor: '#ea580c',
      textColor: '#9a3412',
      fontSize: 19,
      worldHeight: 0.27
    });
    smallBadge.position.set(0.78, 0.18, 0.65);
    this.smallChunksGroup.add(smallBadge);
    this.smallChunksGroup.visible = false;
    this.group.add(this.smallChunksGroup);

    // 3) Large Oversized Coarse Chunks
    for (let i = 0; i < 2; i++) {
      const largeChunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.88, 0.72, 0.66),
        new THREE.MeshStandardMaterial({
          color: 0x4f46e5,
          roughness: 0.35
        })
      );
      largeChunk.position.set(0.72, 1.82 - i * 0.9, 0);
      tagPartRecursive(largeChunk, 'chunking');
      this.largeChunksGroup.add(largeChunk);
    }
    const largeBadge = createArabicLabelSprite('مقاطع ضخمة (ضوضاء دلالية وتكلفة أعلى)', {
      borderColor: '#4f46e5',
      textColor: '#3730a3',
      fontSize: 19,
      worldHeight: 0.27
    });
    largeBadge.position.set(0.78, 0.18, 0.65);
    this.largeChunksGroup.add(largeBadge);
    this.largeChunksGroup.visible = false;
    this.group.add(this.largeChunksGroup);

    // Failure Halo (for Failure Mode Explorer)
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
    this.failureHalo.position.set(0.1, -0.42, 0);
    this.failureHalo.visible = false;
    this.group.add(this.failureHalo);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    chunkSizeMode: ChunkSizeMode,
    reducedMotion: boolean,
    hasFailureAlert = false
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.32;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;

    this.balancedChunksGroup.visible = chunkSizeMode === 'balanced';
    this.smallChunksGroup.visible = chunkSizeMode === 'small';
    this.largeChunksGroup.visible = chunkSizeMode === 'large';

    this.failureHalo.visible = hasFailureAlert;
    if (hasFailureAlert && !reducedMotion) {
      const s = 1 + 0.08 * Math.sin(elapsedSeconds * 4);
      this.failureHalo.scale.set(s, s, 1);
    }

    if (!reducedMotion) {
      this.scannerRing.rotation.x = elapsedSeconds * 0.9;
      this.scannerRing.rotation.z = Math.sin(elapsedSeconds * 1.1) * 0.15;

      this.balancedBlocks.forEach((block, i) => {
        const pulse = isFocused ? 0.03 * Math.sin(elapsedSeconds * 2.4 + i * 0.6) : 0;
        block.position.x = 0.72 + pulse;
      });
    }
  }
}
