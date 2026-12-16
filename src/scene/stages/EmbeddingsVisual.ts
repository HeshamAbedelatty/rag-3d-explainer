import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

interface ClusterNode {
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

export class EmbeddingsVisual {
  readonly group = new THREE.Group();
  private readonly stageLabel: THREE.Sprite;
  private readonly encoderOuter: THREE.Mesh;
  private readonly encoderInner: THREE.Mesh;
  private readonly clusterNodes: ClusterNode[] = [];

  constructor() {
    this.group.name = 'EmbeddingsVisual';
    this.group.position.set(-3.1, 0, 0);

    this.stageLabel = createArabicLabelSprite('٣. التضمينات الدلالية', {
      borderColor: '#38bdf8',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // Embedding Encoder Prism
    this.encoderOuter = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.56, 0),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: 0x0284c7,
        emissiveIntensity: 0.45,
        wireframe: true
      })
    );
    this.encoderOuter.position.set(-0.72, 1.4, 0);
    this.group.add(this.encoderOuter);

    this.encoderInner = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.85,
        roughness: 0.2,
        metalness: 0.5
      })
    );
    this.encoderInner.position.set(-0.72, 1.4, 0);
    this.group.add(this.encoderInner);

    const encoderLabel = createArabicLabelSprite('مشفّر التضمين (Encoder)', {
      bgColor: 'rgba(8, 22, 42, 0.9)',
      borderColor: '#38bdf8',
      fontSize: 20,
      worldHeight: 0.28
    });
    encoderLabel.position.set(-0.72, 0.5, 0.5);
    this.group.add(encoderLabel);

    // 3D Vector Space Coordinate Cube (centered at x = +0.42, y = 1.45, z = 0)
    const spaceOrigin = new THREE.Vector3(0.42, 1.45, 0);
    const spaceFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.7, 1.7, 1.7)),
      new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.28 })
    );
    spaceFrame.position.copy(spaceOrigin);
    this.group.add(spaceFrame);

    // Coordinate Axes X/Y/Z
    const axesLen = 0.78;
    const axisColors = [0x38bdf8, 0x2dd4bf, 0x818cf8];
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
      this.group.add(
        new THREE.Line(
          geo,
          new THREE.LineBasicMaterial({ color: axisColors[idx], transparent: true, opacity: 0.45 })
        )
      );
    });

    // Semantic Clusters inside Vector Space
    const clusters = [
      {
        color: 0x2dd4bf,
        center: new THREE.Vector3(0.88, 1.92, 0.35),
        offsets: [
          [0, 0, 0],
          [0.18, -0.1, 0.14],
          [-0.14, 0.12, -0.1]
        ]
      },
      {
        color: 0x38bdf8,
        center: new THREE.Vector3(0.05, 1.88, -0.35),
        offsets: [
          [0, 0, 0],
          [-0.16, -0.14, 0.12],
          [0.12, 0.15, -0.14]
        ]
      },
      {
        color: 0xa78bfa,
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
          new THREE.SphereGeometry(0.075, 16, 16),
          new THREE.MeshStandardMaterial({
            color: cluster.color,
            emissive: cluster.color,
            emissiveIntensity: 0.9
          })
        );
        sphere.position.copy(pos);
        this.group.add(sphere);

        // Vector arrow line from space origin to semantic coordinate
        const rayGeo = new THREE.BufferGeometry().setFromPoints([spaceOrigin, pos]);
        this.group.add(
          new THREE.Line(
            rayGeo,
            new THREE.LineBasicMaterial({ color: cluster.color, transparent: true, opacity: 0.42 })
          )
        );

        this.clusterNodes.push({
          mesh: sphere,
          basePos: pos,
          phase: cIdx * 1.4 + pIdx * 0.7
        });
      });
    });

    const spaceLabel = createArabicLabelSprite('فضاء دلالي مشترك (تقارب المعاني)', {
      bgColor: 'rgba(10, 20, 38, 0.92)',
      borderColor: '#2dd4bf',
      fontSize: 20,
      worldHeight: 0.28
    });
    spaceLabel.position.set(0.45, 0.26, 0.68);
    this.group.add(spaceLabel);
  }

  update(elapsedSeconds: number, isFocused: boolean, reducedMotion: boolean): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.35;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;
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
