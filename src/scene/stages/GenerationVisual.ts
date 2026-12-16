import * as THREE from 'three';
import { createArabicLabelSprite, createCardCanvasTexture } from '../utils/textSprite';

function tagPartRecursive(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export class GenerationVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly llmCore: THREE.Mesh;
  private readonly llmRingA: THREE.Mesh;
  private readonly llmRingB: THREE.Mesh;
  private readonly citationArcsGroup = new THREE.Group();
  private readonly failureHalo: THREE.Mesh;

  constructor() {
    this.group.name = 'GenerationVisual';
    this.group.position.set(6.15, 0, 0);

    this.stageLabel = createArabicLabelSprite('٦. التوليد المسند', {
      borderColor: '#6d28d9',
      textColor: '#5b21b6',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    const promptGroup = new THREE.Group();
    const slotDefs = [
      { y: 1.95, color: 0x475569 },
      { y: 1.45, color: 0xd97706 },
      { y: 0.95, color: 0x0f766e }
    ];

    slotDefs.forEach((slot) => {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.28, 0.72),
        new THREE.MeshStandardMaterial({ color: slot.color, roughness: 0.35 })
      );
      bar.position.set(-0.78, slot.y, 0);
      promptGroup.add(bar);
    });
    tagPartRecursive(promptGroup, 'prompt-template');
    this.group.add(promptGroup);

    const promptLabel = createArabicLabelSprite('قالب الموجه (Prompt)', {
      borderColor: '#475569',
      fontSize: 18,
      worldHeight: 0.24
    });
    promptLabel.position.set(-0.92, 0.42, 0.52);
    this.group.add(promptLabel);

    const llmGroup = new THREE.Group();
    this.llmCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.4, 1),
      new THREE.MeshStandardMaterial({
        color: 0x6d28d9,
        emissive: 0x5b21b6,
        emissiveIntensity: 0.3,
        roughness: 0.25,
        metalness: 0.3
      })
    );
    this.llmCore.position.set(0.15, 1.42, 0);
    llmGroup.add(this.llmCore);

    this.llmRingA = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.032, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0x6d28d9, transparent: true, opacity: 0.8 })
    );
    this.llmRingA.position.set(0.15, 1.42, 0);
    llmGroup.add(this.llmRingA);

    this.llmRingB = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.028, 12, 42),
      new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.72 })
    );
    this.llmRingB.position.set(0.15, 1.42, 0);
    this.llmRingB.rotation.x = Math.PI / 3;
    llmGroup.add(this.llmRingB);
    tagPartRecursive(llmGroup, 'llm-core');
    this.group.add(llmGroup);

    const llmLabel = createArabicLabelSprite('النموذج اللغوي (LLM)', {
      borderColor: '#6d28d9',
      textColor: '#5b21b6',
      fontSize: 18,
      worldHeight: 0.24
    });
    llmLabel.position.set(0.18, 0.42, 0.65);
    this.group.add(llmLabel);

    const outputTex = createCardCanvasTexture(
      'الإجابة المسندة بمصادر',
      [
        'يُستحق ٣٠ يومًا سنويًا [1]',
        'عبر بوابة الخدمة الذاتية [2]',
        'تنبيه: راجع المصدر للتحقق'
      ],
      '#6d28d9',
      '#ffffff'
    );
    const outputCard = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.85, 0.06),
      new THREE.MeshStandardMaterial({ map: outputTex, roughness: 0.4 })
    );
    outputCard.position.set(1.05, 1.42, 0.65);
    outputCard.rotation.y = -0.38;
    tagPartRecursive(outputCard, 'citations');
    this.group.add(outputCard);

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
        new THREE.TubeGeometry(curve, 24, 0.025, 8, false),
        new THREE.MeshBasicMaterial({
          color: 0x0f766e,
          transparent: true,
          opacity: 0.78
        })
      );
      this.citationArcsGroup.add(arc);
    });
    tagPartRecursive(this.citationArcsGroup, 'citations');
    this.group.add(this.citationArcsGroup);

    const verifyBadge = createArabicLabelSprite('الإسناد ييسّر الفحص ولا يضمن الصواب', {
      bgColor: 'rgba(255, 251, 235, 0.96)',
      borderColor: '#b45309',
      textColor: '#92400e',
      fontSize: 17,
      worldHeight: 0.24
    });
    verifyBadge.position.set(1.05, 0.66, 0.72);
    this.group.add(verifyBadge);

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
    reducedMotion: boolean,
    hasFailureAlert = false
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.32;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;

    this.failureHalo.visible = hasFailureAlert;
    if (hasFailureAlert && !reducedMotion) {
      const s = 1 + 0.08 * Math.sin(elapsedSeconds * 4);
      this.failureHalo.scale.set(s, s, 1);
    }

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
