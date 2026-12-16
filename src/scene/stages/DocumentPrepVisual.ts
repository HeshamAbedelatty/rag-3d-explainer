import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

export class DocumentPrepVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly scannerRing: THREE.Mesh;
  private readonly balancedChunksGroup = new THREE.Group();
  private readonly fragmentedChunksGroup = new THREE.Group();
  private readonly balancedBlocks: THREE.Mesh[] = [];
  private readonly modeBadgeBalanced: THREE.Sprite;
  private readonly modeBadgeFragmented: THREE.Sprite;

  constructor() {
    this.group.name = 'DocumentPrepVisual';
    this.group.position.set(-6.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٢. تجهيز المستندات', {
      borderColor: '#2dd4bf',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // Raw Documents (PDF / DOCX / MD)
    const docConfigs = [
      { title: 'سياسة_العمل.pdf', lines: ['البند الأول: الإجازات', 'تُمنح الموافقة عبر...', 'الحد السنوي ٣٠ يومًا'], accent: '#38bdf8', z: -0.75, ry: 0.25 },
      { title: 'دليل_التشغيل.docx', lines: ['خطوات الصيانة الدورية', 'التحقق من الحرارة...', 'توثيق الأعطال فورًا'], accent: '#2dd4bf', z: 0.0, ry: 0.12 },
      { title: 'أسئلة_شائعة.md', lines: ['س: كيف يُفعّل الحساب؟', 'ج: عبر البوابة الداخلية', 'مع تفعيل التحقق الثنائي'], accent: '#818cf8', z: 0.75, ry: -0.1 }
    ];

    docConfigs.forEach((doc, idx) => {
      const tex = createCardCanvasTexture(doc.title, doc.lines, doc.accent);
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.25, 0.06),
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.45,
          metalness: 0.15
        })
      );
      card.position.set(-1.18 + idx * 0.06, 1.35 + (idx - 1) * 0.1, doc.z);
      card.rotation.y = doc.ry + 0.42;
      this.group.add(card);
    });

    const rawLabel = createArabicLabelSprite('استيعاب وتنظيف النص', {
      bgColor: 'rgba(8, 25, 36, 0.9)',
      borderColor: '#38bdf8',
      fontSize: 20,
      worldHeight: 0.28
    });
    rawLabel.position.set(-1.1, 0.22, 0.85);
    this.group.add(rawLabel);

    // Optical Cleaning & Extraction Scanner Ring
    this.scannerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.75, 0.045, 16, 42),
      new THREE.MeshStandardMaterial({
        color: 0x2dd4bf,
        emissive: 0x2dd4bf,
        emissiveIntensity: 0.9
      })
    );
    this.scannerRing.position.set(-0.28, 1.35, 0);
    this.scannerRing.rotation.y = Math.PI / 2;
    this.group.add(this.scannerRing);

    // Balanced Chunks + Overlap Ribbons + Metadata Badges
    const chunkColors = [0x0ea5e9, 0x14b8a6, 0x2dd4bf, 0x38bdf8, 0x06b6d4];
    for (let i = 0; i < 5; i++) {
      const y = 2.05 - i * 0.36;
      const chunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.22, 0.52),
        new THREE.MeshStandardMaterial({
          color: chunkColors[i],
          emissive: chunkColors[i],
          emissiveIntensity: 0.35,
          roughness: 0.3,
          metalness: 0.35
        })
      );
      chunk.position.set(0.72, y, 0);
      this.balancedChunksGroup.add(chunk);
      this.balancedBlocks.push(chunk);

      // Metadata badge attached to each chunk
      const metaTag = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.14),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.55
        })
      );
      metaTag.position.set(1.18, y, 0.18);
      this.balancedChunksGroup.add(metaTag);

      // Overlap ribbon bridging adjacent chunks
      if (i < 4) {
        const overlapRibbon = new THREE.Mesh(
          new THREE.BoxGeometry(0.54, 0.12, 0.58),
          new THREE.MeshBasicMaterial({
            color: 0xfbbf24,
            transparent: true,
            opacity: 0.42
          })
        );
        overlapRibbon.position.set(0.72, y - 0.18, 0);
        this.balancedChunksGroup.add(overlapRibbon);
      }
    }

    this.modeBadgeBalanced = createArabicLabelSprite('تقطيع متوازن + تداخل (Overlap) + بيانات وصفية', {
      bgColor: 'rgba(13, 56, 56, 0.9)',
      borderColor: '#2dd4bf',
      fontSize: 19,
      worldHeight: 0.28
    });
    this.modeBadgeBalanced.position.set(0.78, 0.18, 0.65);
    this.balancedChunksGroup.add(this.modeBadgeBalanced);
    this.group.add(this.balancedChunksGroup);

    // Fragmented Small Chunks without Overlap (Interactive comparison)
    for (let i = 0; i < 8; i++) {
      const y = 2.18 - i * 0.24;
      const smallChunk = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.13, 0.42),
        new THREE.MeshStandardMaterial({
          color: 0xf97316,
          emissive: 0xea580c,
          emissiveIntensity: 0.35
        })
      );
      smallChunk.position.set(0.72 + (i % 2 === 0 ? -0.06 : 0.06), y, 0);
      this.fragmentedChunksGroup.add(smallChunk);
    }
    this.modeBadgeFragmented = createArabicLabelSprite('مقاطع صغيرة متقطعة دون تداخل (سياق أضعف)', {
      bgColor: 'rgba(67, 24, 12, 0.92)',
      borderColor: '#fb923c',
      fontSize: 19,
      worldHeight: 0.28
    });
    this.modeBadgeFragmented.position.set(0.78, 0.18, 0.65);
    this.fragmentedChunksGroup.add(this.modeBadgeFragmented);
    this.fragmentedChunksGroup.visible = false;
    this.group.add(this.fragmentedChunksGroup);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    fragmentedMode: boolean,
    reducedMotion: boolean
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.35;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;
    this.balancedChunksGroup.visible = !fragmentedMode;
    this.fragmentedChunksGroup.visible = fragmentedMode;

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
