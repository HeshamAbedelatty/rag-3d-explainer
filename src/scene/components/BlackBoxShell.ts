import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

export class BlackBoxShell {
  readonly group = new THREE.Group();

  private readonly lid: THREE.Mesh;
  private readonly frontDoorRight: THREE.Mesh;
  private readonly frontDoorLeft: THREE.Mesh;
  private readonly backWall: THREE.Mesh;
  private readonly sideWallLeft: THREE.Mesh;
  private readonly sideWallRight: THREE.Mesh;
  private readonly wireframeBox: THREE.LineSegments;
  private readonly titleSprite: THREE.Sprite;
  private readonly externalFlowGroup = new THREE.Group();
  private readonly inputOrb: THREE.Mesh;
  private readonly outputOrb: THREE.Mesh;
  private readonly sealedHintInput: THREE.Sprite;
  private readonly sealedHintOutput: THREE.Sprite;

  private readonly shellMaterials: THREE.MeshStandardMaterial[] = [];

  constructor() {
    this.group.name = 'BlackBoxShell';
    this.group.userData.partId = 'black-box';

    const width = 16.8;
    const height = 5.2;
    const depth = 6.4;
    const centerY = 1.55;

    // Sleek dark obsidian "Black Box" contrasting dramatically on the white studio stage
    const makeWallMaterial = (color = 0x0f172a, emissive = 0x020617) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 0.2,
        metalness: 0.45,
        roughness: 0.36,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide
      });
      this.shellMaterials.push(mat);
      return mat;
    };

    const tagPart = (mesh: THREE.Object3D) => {
      mesh.userData.partId = 'black-box';
    };

    this.lid = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, depth),
      makeWallMaterial(0x1e293b, 0x0f172a)
    );
    this.lid.position.set(0, centerY + height / 2, 0);
    tagPart(this.lid);
    this.group.add(this.lid);

    this.frontDoorLeft = new THREE.Mesh(
      new THREE.BoxGeometry(width / 2, height, 0.16),
      makeWallMaterial(0x0f172a, 0x090f1d)
    );
    this.frontDoorLeft.position.set(-width / 4, centerY, depth / 2);
    tagPart(this.frontDoorLeft);
    this.group.add(this.frontDoorLeft);

    this.frontDoorRight = new THREE.Mesh(
      new THREE.BoxGeometry(width / 2, height, 0.16),
      makeWallMaterial(0x0f172a, 0x090f1d)
    );
    this.frontDoorRight.position.set(width / 4, centerY, depth / 2);
    tagPart(this.frontDoorRight);
    this.group.add(this.frontDoorRight);

    this.backWall = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 0.16),
      makeWallMaterial(0x0f172a, 0x090f1d)
    );
    this.backWall.position.set(0, centerY, -depth / 2);
    tagPart(this.backWall);
    this.group.add(this.backWall);

    this.sideWallLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, height, depth),
      makeWallMaterial(0x1e293b, 0x0f172a)
    );
    this.sideWallLeft.position.set(-width / 2, centerY, 0);
    tagPart(this.sideWallLeft);
    this.group.add(this.sideWallLeft);

    this.sideWallRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, height, depth),
      makeWallMaterial(0x1e293b, 0x0f172a)
    );
    this.sideWallRight.position.set(width / 2, centerY, 0);
    tagPart(this.sideWallRight);
    this.group.add(this.sideWallRight);

    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(width + 0.08, height + 0.08, depth + 0.08));
    this.wireframeBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({
        color: 0x0284c7,
        transparent: true,
        opacity: 0.92
      })
    );
    this.wireframeBox.position.set(0, centerY, 0);
    this.group.add(this.wireframeBox);

    // High-contrast label resting on the dark monolith face
    this.titleSprite = createArabicLabelSprite('الصندوق الأسود — نظام RAG', {
      bgColor: 'rgba(15, 23, 42, 0.94)',
      borderColor: '#38bdf8',
      textColor: '#f8fafc',
      subTextColor: '#cbd5e1',
      fontSize: 34,
      worldHeight: 0.72,
      subText: 'تزويد النموذج بسياق خارجي دون إعادة تدريبه'
    });
    this.titleSprite.position.set(0, centerY + 0.35, depth / 2 + 0.45);
    tagPart(this.titleSprite);
    this.group.add(this.titleSprite);

    this.inputOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55
      })
    );
    this.outputOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xd97706,
        emissive: 0xd97706,
        emissiveIntensity: 0.55
      })
    );

    this.sealedHintInput = createArabicLabelSprite('المدخلات: وثائق + سؤال', {
      borderColor: '#0284c7',
      fontSize: 22,
      worldHeight: 0.4
    });
    this.sealedHintInput.position.set(-4.6, centerY + 1.55, depth / 2 + 0.55);

    this.sealedHintOutput = createArabicLabelSprite('المخرجات: إجابة مسندة بمصادر', {
      borderColor: '#d97706',
      fontSize: 22,
      worldHeight: 0.4
    });
    this.sealedHintOutput.position.set(4.6, centerY + 1.55, depth / 2 + 0.55);

    this.externalFlowGroup.add(
      this.inputOrb,
      this.outputOrb,
      this.sealedHintInput,
      this.sealedHintOutput
    );
    this.group.add(this.externalFlowGroup);
  }

  update(openAmount: number, elapsedSeconds: number, xRayPreview = false, reducedMotion = false): void {
    const t = Math.max(0, Math.min(1, openAmount));
    const effectiveOpen = xRayPreview && t < 0.4 ? 0.55 : t;

    const doorOffset = effectiveOpen * 5.6;
    this.frontDoorLeft.position.x = -4.2 - doorOffset;
    this.frontDoorRight.position.x = 4.2 + doorOffset;
    this.lid.position.y = 4.15 + effectiveOpen * 3.1;

    const wallOpacity = THREE.MathUtils.lerp(0.95, xRayPreview && t < 0.4 ? 0.14 : 0.02, effectiveOpen);
    for (const mat of this.shellMaterials) {
      mat.opacity = wallOpacity;
      mat.depthWrite = wallOpacity > 0.5;
    }

    const wireMat = this.wireframeBox.material as THREE.LineBasicMaterial;
    wireMat.opacity = THREE.MathUtils.lerp(0.92, 0.16, effectiveOpen);

    const sealedVisibility = 1 - Math.min(1, effectiveOpen * 2.1);
    this.titleSprite.visible = sealedVisibility > 0.04;
    this.titleSprite.material.opacity = sealedVisibility;
    this.externalFlowGroup.visible = sealedVisibility > 0.04;

    if (this.externalFlowGroup.visible) {
      const cycle = reducedMotion ? 0.5 : (elapsedSeconds * 0.45) % 1;
      this.inputOrb.position.set(THREE.MathUtils.lerp(-10.8, -8.4, cycle), 1.55, 0);
      this.outputOrb.position.set(THREE.MathUtils.lerp(8.4, 10.8, cycle), 1.55, 0);
    }
  }
}
