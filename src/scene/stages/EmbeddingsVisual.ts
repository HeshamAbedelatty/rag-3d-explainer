import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

interface ClusterNode {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

function tagPartRecursive(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export class EmbeddingsVisual {
  readonly group = new THREE.Group();
  private readonly stageLabel: THREE.Sprite;
  private readonly encoderOuter: THREE.Mesh;
  private readonly encoderInner: THREE.Mesh;
  private readonly clusterNodes: ClusterNode[] = [];
  private readonly failureHalo: THREE.Mesh;

  constructor() {
    this.group.name = 'EmbeddingsVisual';
    this.group.position.set(-3.1, 0, 0);

    this.stageLabel = createArabicLabelSprite('٣. التضمينات الدلالية', {
      borderColor: '#0284c7',
      textColor: '#0369a1',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // Embedding Encoder Prism
    this.encoderOuter = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        wireframe: true
      })
    );
    this.encoderOuter.position.set(-0.72, 1.4, 0);
    tagPartRecursive(this.encoderOuter, 'encoder');
    this.group.add(this.encoderOuter);

    this.encoderInner = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.3,
        roughness: 0.25,
        metalness: 0.3
      })
    );
    this.encoderInner.position.set(-0.72, 1.4, 0);
    tagPartRecursive(this.encoderInner, 'encoder');
    this.group.add(this.encoderInner);

    const encoderLabel = createArabicLabelSprite('مشفّر التضمين (Encoder)', {
      borderColor: '#0284c7',
      fontSize: 20,
      worldHeight: 0.27
    });
    encoderLabel.position.set(-0.72, 0.5, 0.5);
    this.group.add(encoderLabel);

    // 3D Vector Space Coordinate Cube
    const spaceOrigin = new THREE.Vector3(0.42, 1.45, 0);
    const spaceGroup = new THREE.Group();
    const spaceFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.7, 1.7, 1.7)),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.4 })
    );
    spaceFrame.position.copy(spaceOrigin);
    spaceGroup.add(spaceFrame);

    const axesLen = 0.78;
    const axisColors = [0x0284c7, 0x0f766e, 0x6d28d9];
    const axisDirs = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1)
    ];
    axisDirs.forEach((dir, idx) => {
      const geo = new THREE.BufferGeometry().setFromPoints([
        spaceOrigin.clone().addScaledVector(dir, -axesLen),
        spaceOrigin.clone().addScaledVector(dir, axesLen)
      ]);
      spaceGroup.add(
        new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: axisColors[idx], transparent: true, opacity: 0.55 })
        )
      );
    });

    const clusters = [
      {
        color: 0x0f766e,
        center: new THREE.Vector3(0.88, 1.92, 0.35),
        offsets: [
          [0, 0, 0],
          [0.18, -0.1, 0.14],
          [-0.14, 0.12, -0.1]
        ]
      },
      {
        color: 0x0284c7,
        center: new THREE.Vector3(0.05, 1.88, -0.35),
        offsets: [
          [0, 0, 0],
          [-0.16, -0.14, 0.12],
          [0.12, 0.15, -0.14]
        ]
      },
      {
        color: 0x6d28d9,
        center: new THREE.Vector3(0.58, 0.92, -0.2),
        offsets: [
          [0, 0, 0],
          [0.16, 0.12, 0.18],
          [-0.15, -0.08, 0.14]
        ]
      }
    ];

    clusters.forEach((cluster, cIdx) => {
      cluster.offsets.forEach((offset, pIdx) => {
        const pos = cluster.center.clone().add(new THREE.Vector3(...offset));
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.082, 16, 16),
          new THREE.MeshStandardMaterial({
            color: cluster.color,
            roughness: 0.25
          })
        );
        sphere.position.copy(pos);
        spaceGroup.add(sphere);

        const rayGeo = new THREE.BufferGeometry().setFromPoints([spaceOrigin, pos]);
        spaceGroup.add(
          new THREE.Line(
            rayGeo,
            new THREE.LineBasicMaterial({ color: cluster.color, transparent: true, opacity: 0.5 })
          )
        );

        this.clusterNodes.push({
          mesh: sphere,
          basePos: pos,
          phase: cIdx * 1.4 + pIdx * 0.7
        });
      });
    });

    tagPartRecursive(spaceGroup, 'vector-space');
    this.group.add(spaceGroup);

    const spaceLabel = createArabicLabelSprite('فضاء دلالي مشترك (تقارب المعاني)', {
      borderColor: '#0f766e',
      fontSize: 20,
      worldHeight: 0.27
    });
    spaceLabel.position.set(0.45, 0.26, 0.68);
    this.group.add(spaceLabel);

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

    const speed = isFocused ? 1.0 : 0.45;
    this.encoderOuter.rotation.y = elapsedSeconds * speed;
    this.encoderOuter.rotation.x = Math.sin(elapsedSeconds * 0.7) * 0.25;
    this.encoderInner.rotation.y = -elapsedSeconds * speed * 1.4;

    this.clusterNodes.forEach((node) => {
      node.mesh.position.y =
        node.basePos.y + Math.sin(elapsedSeconds * 1.8 + node.phase) * (isFocused ? 0.035 : 0.015);
    });
  }
}
