import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

function tagPartRecursive(obj: THREE.Object3D, partId: string): void {
  obj.userData.partId = partId;
  obj.traverse((child) => {
    child.userData.partId = partId;
  });
}

export class VectorIndexVisual {
  readonly group = new THREE.Group();

  private readonly stageLabel: THREE.Sprite;
  private readonly capsulesGroup = new THREE.Group();
  private readonly annLayersGroup = new THREE.Group();
  private readonly annHighlightNodes: THREE.Mesh[] = [];
  private readonly annPlanes: THREE.Mesh[] = [];
  private readonly capsuleMeshes: THREE.Mesh[] = [];

  constructor() {
    this.group.name = 'VectorIndexVisual';
    this.group.position.set(0.0, 0, 0);

    this.stageLabel = createArabicLabelSprite('٤. التخزين والفهرسة', {
      borderColor: '#0f766e',
      textColor: '#0f766e',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // 1. Paired Record Capsules: [Vector + Text + Metadata]
    for (let i = 0; i < 4; i++) {
      const y = 0.55 + i * 0.48;
      const z = 0.65;

      const vecSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.22, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 })
      );
      vecSeg.position.set(-0.34, y, z);

      const textSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.22, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.3 })
      );
      textSeg.position.set(0.06, y, z);

      const metaSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.28),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3 })
      );
      metaSeg.position.set(0.43, y, z);

      this.capsulesGroup.add(vecSeg, textSeg, metaSeg);
      this.capsuleMeshes.push(vecSeg, textSeg, metaSeg);
    }

    const capsuleLabel = createArabicLabelSprite('سجل محفوظ: متجه + نص المقطع + بيانات وصفية', {
      borderColor: '#0284c7',
      fontSize: 19,
      worldHeight: 0.27
    });
    capsuleLabel.position.set(0.05, 0.14, 0.85);
    this.capsulesGroup.add(capsuleLabel);
    tagPartRecursive(this.capsulesGroup, 'capsules');
    this.group.add(this.capsulesGroup);

    // 2. Multi-Layer HNSW / ANN Index Graph
    const layerHeights = [2.25, 1.48, 0.72];
    const layerNodeCounts = [3, 5, 8];
    const layerColors = [0x6d28d9, 0x0284c7, 0x0f766e];
    const prevLayerNodes: THREE.Vector3[][] = [];

    layerHeights.forEach((y, lIdx) => {
      const planeMat = new THREE.MeshBasicMaterial({
        color: layerColors[lIdx],
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide
      });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.05), planeMat);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(0, y, -0.62);
      this.annLayersGroup.add(plane);
      this.annPlanes.push(plane);

      const border = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(1.55, 0.02, 1.05)),
        new THREE.LineBasicMaterial({ color: layerColors[lIdx], transparent: true, opacity: 0.6 })
      );
      border.position.set(0, y, -0.62);
      this.annLayersGroup.add(border);

      const coords: THREE.Vector3[] = [];
      const count = layerNodeCounts[lIdx];
      for (let n = 0; n < count; n++) {
        const angle = (n / count) * Math.PI * 2 + lIdx * 0.4;
        const rx = Math.cos(angle) * (0.38 + lIdx * 0.12);
        const rz = -0.62 + Math.sin(angle) * (0.25 + lIdx * 0.08);
        const pos = new THREE.Vector3(rx, y + 0.05, rz);
        coords.push(pos);

        const node = new THREE.Mesh(
          new THREE.SphereGeometry(0.068, 14, 14),
          new THREE.MeshStandardMaterial({
            color: layerColors[lIdx],
            roughness: 0.25
          })
        );
        node.position.copy(pos);
        this.annLayersGroup.add(node);
        if (n === 0) {
          this.annHighlightNodes.push(node);
        }
      }

      for (let i = 0; i < coords.length; i++) {
        const next = coords[(i + 1) % coords.length];
        const edgeGeo = new THREE.BufferGeometry().setFromPoints([coords[i], next]);
        this.annLayersGroup.add(
          new THREE.Line(
            edgeGeo,
            new THREE.LineBasicMaterial({ color: layerColors[lIdx], transparent: true, opacity: 0.55 })
          )
        );
      }

      if (lIdx > 0) {
        const upper = prevLayerNodes[lIdx - 1];
        upper.forEach((uPos, uIdx) => {
          const target = coords[uIdx % coords.length];
          const vGeo = new THREE.BufferGeometry().setFromPoints([uPos, target]);
          this.annLayersGroup.add(
            new THREE.Line(
              vGeo,
              new THREE.LineBasicMaterial({ color: 0xd97706, transparent: true, opacity: 0.55 })
            )
          );
        });
      }

      prevLayerNodes.push(coords);
    });

    const annLabel = createArabicLabelSprite('فهرس هرمي (HNSW / ANN) لتسريع البحث', {
      borderColor: '#6d28d9',
      textColor: '#5b21b6',
      fontSize: 19,
      worldHeight: 0.27
    });
    annLabel.position.set(0, 2.68, -0.62);
    this.annLayersGroup.add(annLabel);
    tagPartRecursive(this.annLayersGroup, 'ann-index');
    this.group.add(this.annLayersGroup);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    highlightCapsulesMode: boolean,
    reducedMotion: boolean
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.32;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;

    this.annPlanes.forEach((plane) => {
      const mat = plane.material as THREE.MeshBasicMaterial;
      mat.opacity = highlightCapsulesMode ? 0.05 : 0.2;
    });

    this.capsuleMeshes.forEach((mesh) => {
      const scale = highlightCapsulesMode ? 1.08 : 0.96;
      mesh.scale.setScalar(scale);
    });

    if (!reducedMotion && isFocused) {
      this.annHighlightNodes.forEach((node, idx) => {
        const scale = 1 + 0.35 * Math.sin(elapsedSeconds * 3.5 - idx * 0.9);
        node.scale.setScalar(scale);
      });
    } else {
      this.annHighlightNodes.forEach((node) => node.scale.setScalar(1));
    }
  }
}
