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

    const width = 16.8;
    const height = 5.2;
    const depth = 6.4;
    const centerY = 1.55;

    const makeWallMaterial = (color = 0x111a2e, emissive = 0x0c1b36) => {
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive,
        emissiveIntensity: 0.48,
        metalness: 0.58,
        roughness: 0.34,
        transparent: true,
        opacity: 0.96,
        side: THREE.DoubleSide
      });
      this.shellMaterials.push(mat);
      return mat;
    };

    // Top Lid
    this.lid = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.16, depth),
      makeWallMaterial(0x16223a, 0x0f2547)
    );
    this.lid.position.set(0, centerY + height / 2, 0);
    this.group.add(this.lid);

    // Front Doors (split left/right so they slide cleanly open)
    this.frontDoorLeft = new THREE.Mesh(
      new THREE.BoxGeometry(width / 2, height, 0.16),
      makeWallMaterial(0x0f172a, 0x0c1d3a)
    );
    this.frontDoorLeft.position.set(-width / 4, centerY, depth / 2);
    this.group.add(this.frontDoorLeft);

    this.frontDoorRight = new THREE.Mesh(
      new THREE.BoxGeometry(width / 2, height, 0.16),
      makeWallMaterial(0x0f172a, 0x0c1d3a)
    );
    this.frontDoorRight.position.set(width / 4, centerY, depth / 2);
    this.group.add(this.frontDoorRight);

    // Back Wall
    this.backWall = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 0.16),
      makeWallMaterial(0x0c1324, 0x09162b)
    );
    this.backWall.position.set(0, centerY, -depth / 2);
    this.group.add(this.backWall);

    // Side Caps
    this.sideWallLeft = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, height, depth),
      makeWallMaterial(0x132038, 0x0d2b47)
    );
    this.sideWallLeft.position.set(-width / 2, centerY, 0);
    this.group.add(this.sideWallLeft);

    this.sideWallRight = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, height, depth),
      makeWallMaterial(0x132038, 0x2e1e0c)
    );
    this.sideWallRight.position.set(width / 2, centerY, 0);
    this.group.add(this.sideWallRight);

    // Architectural Wireframe Edge Outline
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(width + 0.08, height + 0.08, depth + 0.08));
    this.wireframeBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.92
      })
    );
    this.wireframeBox.position.set(0, centerY, 0);
    this.group.add(this.wireframeBox);

    // Hero Label on Front Face
    this.titleSprite = createArabicLabelSprite('الصندوق الأسود — نظام RAG', {
      bgColor: 'rgba(6, 12, 24, 0.94)',
      borderColor: '#38bdf8',
      textColor: '#f8fafc',
      fontSize: 34,
      worldHeight: 0.72,
      subText: 'تزويد النموذج بسياق خارجي دون إعادة تدريبه'
    });
    this.titleSprite.position.set(0, centerY + 0.4, depth / 2 + 0.45);
    this.group.add(this.titleSprite);

    // External Sealed Flow Orbs (Input into Box -> Output from Box)
    this.inputOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 1.4
      })
    );
    this.outputOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 24, 24),
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4
      })
    );

    this.sealedHintInput = createArabicLabelSprite('المدخلات: وثائق + سؤال', {
      bgColor: 'rgba(8, 22, 42, 0.94)',
      borderColor: '#38bdf8',
      fontSize: 22,
      worldHeight: 0.38
    });
    this.sealedHintInput.position.set(-4.6, centerY + 1.55, depth / 2 + 0.55);

    this.sealedHintOutput = createArabicLabelSprite('المخرجات: إجابة مسندة بمصادر', {
      bgColor: 'rgba(38, 22, 6, 0.94)',
      borderColor: '#f59e0b',
      fontSize: 22,
      worldHeight: 0.38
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

    // Slide doors outward and lift lid smoothly
    const doorOffset = effectiveOpen * 5.6;
    this.frontDoorLeft.position.x = -4.2 - doorOffset;
    this.frontDoorRight.position.x = 4.2 + doorOffset;
    this.lid.position.y = 4.15 + effectiveOpen * 3.1;

    // Fade wall opacity completely down when inside stages 2..6 so interior is crystal clear
    const wallOpacity = THREE.MathUtils.lerp(0.95, xRayPreview && t < 0.4 ? 0.18 : 0.04, effectiveOpen);
    for (const mat of this.shellMaterials) {
      mat.opacity = wallOpacity;
      mat.depthWrite = wallOpacity > 0.5;
    }

    const wireMat = this.wireframeBox.material as THREE.LineBasicMaterial;
    wireMat.opacity = THREE.MathUtils.lerp(0.92, 0.22, effectiveOpen);

    // Hide hero title & external sealed orbs once inside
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
