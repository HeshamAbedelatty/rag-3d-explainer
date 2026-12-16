import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

export class GenerationVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly llmCore: THREE.Mesh;
  private readonly llmRingA: THREE.Mesh;
  private readonly llmRingB: THREE.Mesh;
  private readonly citationArcsGroup = new THREE.Group();

  constructor() {
    this.group.name = 'GenerationVisual';
    this.group.position.set(6.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٦. التوليد المسند', {
      borderColor: '#a78bfa',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // 1. Prompt Assembly Stack (System + Query + Retrieved Passages)
    const slotDefs = [
      { y: 1.95, color: 0x64748b, label: 'تعليمات النظام والالتزام بالسياق' },
      { y: 1.45, color: 0xf59e0b, label: 'سؤال المستخدم' },
      { y: 0.95, color: 0x2dd4bf, label: 'المقاطع المسترجعة [1] [2] [3]' }
    ];

    slotDefs.forEach((slot) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.28, 0.72),
        new THREE.MeshStandardMaterial({
          color: slot.color,
          emissive: slot.color,
          emissiveIntensity: 0.45
        })
      );
      bar.position.set(-0.78, slot.y, 0);
      this.group.add(bar);
    });

    const promptLabel = createArabicLabelSprite('قالب الموجه (Prompt)', {
      bgColor: 'rgba(15, 23, 42, 0.92)',
      borderColor: '#94a3b8',
      fontSize: 18,
      worldHeight: 0.24
    });
    promptLabel.position.set(-0.92, 0.42, 0.52);
    this.group.add(promptLabel);

    // 2. LLM Neural Transformer Core
    this.llmCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.4, 1),
      new THREE.MeshStandardMaterial({
        color: 0xa78bfa,
        emissive: 0x7c3aed,
        emissiveIntensity: 0.95,
        roughness: 0.2,
        metalness: 0.45
      })
    );
    this.llmCore.position.set(0.15, 1.42, 0);
    this.group.add(this.llmCore);

    this.llmRingA = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.03, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.75 })
    );
    this.llmRingA.position.set(0.15, 1.42, 0);
    this.group.add(this.llmRingA);

    this.llmRingB = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.025, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 })
    );
    this.llmRingB.position.set(0.15, 1.42, 0);
    this.llmRingB.rotation.x = Math.PI / 3;
    this.group.add(this.llmRingB);

    const llmLabel = createArabicLabelSprite('النموذج اللغوي (LLM)', {
      bgColor: 'rgba(31, 20, 56, 0.92)',
      borderColor: '#a78bfa',
      fontSize: 18,
      worldHeight: 0.24
    });
    llmLabel.position.set(0.18, 0.42, 0.65);
    this.group.add(llmLabel);

    // 3. Grounded Output Card with Source Citations
    const outputTex = createCardCanvasTexture(
      'الإجابة المسندة بمصادر',
      [
        'يُستحق ٣٠ يومًا سنويًا [1]',
        'عبر بوابة الخدمة الذاتية [2]',
        'تنبيه: راجع المصدر للتحقق'
      ],
      '#a78bfa',
      '#130f26'
    );
    const outputCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.85, 0.06),
      new THREE.MeshStandardMaterial({
        map: outputTex,
        roughness: 0.4
      })
    );
    outputCard.position.set(1.05, 1.42, 0.65);
    outputCard.rotation.y = -0.38;
    this.group.add(outputCard);

    // Curved Citation Trace Arcs connecting Answer -> Retrieved Passages
    const arcTargets = [
      new THREE.Vector3(-0.78, 0.95, 0.22),
      new THREE.Vector3(-2.3, 1.4, -0.15)
    ];
    arcTargets.forEach((target, idx) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.88, 1.55 - idx * 0.2, 0.52),
        new THREE.Vector3(0.0, 2.35 + idx * 0.25, 0.45),
        target
      ]);
      const arc = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 24, 0.022, 8, false),
        new THREE.MeshBasicMaterial({
          color: 0x2dd4bf,
          transparent: true,
          opacity: 0.65
        })
      );
      this.citationArcsGroup.add(arc);
    });
    this.group.add(this.citationArcsGroup);

    const verifyBadge = createArabicLabelSprite('الإسناد ييسّر الفحص ولا يضمن الصواب', {
      bgColor: 'rgba(67, 36, 8, 0.94)',
      borderColor: '#fbbf24',
      fontSize: 17,
      worldHeight: 0.24
    });
    verifyBadge.position.set(1.05, 0.66, 0.72);
    this.group.add(verifyBadge);
  }

  update(elapsedSeconds: number, isFocused: boolean, reducedMotion: boolean): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.35;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;
    if (reducedMotion) {
      return;
    }

    const mult = isFocused ? 1.0 : 0.45;
    this.llmCore.rotation.y = elapsedSeconds * 0.7 * mult;
    this.llmRingA.rotation.x = elapsedSeconds * 0.9 * mult;
    this.llmRingA.rotation.y = elapsedSeconds * 0.5 * mult;
    this.llmRingB.rotation.z = -elapsedSeconds * 0.8 * mult;
  }
}
