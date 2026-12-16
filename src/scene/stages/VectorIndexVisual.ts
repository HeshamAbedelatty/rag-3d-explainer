import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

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
      borderColor: '#2dd4bf',
      fontSize: 26,
      worldHeight: 0.35
    });
    this.stageLabel.position.set(0, 3.0, 0);
    this.group.add(this.stageLabel);

    // 1. Paired Record Capsules: [Vector + Text + Metadata]
    for (let i = 0; i < 4; i++) {
      const y = 0.55 + i * 0.48;
      const z = 0.65;

      // Vector segment
      const vecSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 0.22, 0.28),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.6
        })
      );
      vecSeg.position.set(-0.34, y, z);

      // Original Text segment
      const textSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.22, 0.28),
        new THREE.MeshStandardMaterial({
          color: 0x2dd4bf,
          emissive: 0x0f766e,
          emissiveIntensity: 0.45
        })
      );
      textSeg.position.set(0.06, y, z);

      // Metadata segment
      const metaSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.22, 0.28),
        new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          emissive: 0xb45309,
          emissiveIntensity: 0.55
        })
      );
      metaSeg.position.set(0.43, y, z);

      this.capsulesGroup.add(vecSeg, textSeg, metaSeg);
      this.capsuleMeshes.push(vecSeg, textSeg, metaSeg);
    }

    const capsuleLabel = createArabicLabelSprite('سجل محفوظ: متجه + نص المقطع + بيانات وصفية', {
      bgColor: 'rgba(11, 24, 41, 0.92)',
      borderColor: '#38bdf8',
      fontSize: 19,
      worldHeight: 0.28
    });
    capsuleLabel.position.set(0.05, 0.14, 0.85);
    this.capsulesGroup.add(capsuleLabel);
    this.group.add(this.capsulesGroup);

    // 2. Multi-Layer HNSW / ANN Index Graph (z = -0.55)
    const layerHeights = [2.25, 1.48, 0.72];
    const layerNodeCounts = [3, 5, 8];
    const layerColors = [0xa78bfa, 0x38bdf8, 0x2dd4bf];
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
        new THREE.LineBasicMaterial({ color: layerColors[lIdx], transparent: true, opacity: 0.5 })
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
          new THREE.SphereGeometry(0.065, 14, 14),
          new THREE.MeshStandardMaterial({
            color: layerColors[lIdx],
            emissive: layerColors[lIdx],
            emissiveIntensity: 0.85
          })
        );
        node.position.copy(pos);
        this.annLayersGroup.add(node);
        if (n === 0) {
          this.annHighlightNodes.push(node);
        }
      }

      // Intra-layer graph edges
      for (let i = 0; i < coords.length; i++) {
        const next = coords[(i + 1) % coords.length];
        const edgeGeo = new THREE.BufferGeometry().setFromPoints([coords[i], next]);
        this.annLayersGroup.add(
          new THREE.Line(
            edgeGeo,
            new THREE.LineBasicMaterial({ color: layerColors[lIdx], transparent: true, opacity: 0.45 })
          )
        );
      }

      // Inter-layer vertical links to upper layer
      if (lIdx > 0) {
        const upper = prevLayerNodes[lIdx - 1];
        upper.forEach((uPos, uIdx) => {
          const target = coords[uIdx % coords.length];
          const vGeo = new THREE.BufferGeometry().setFromPoints([uPos, target]);
          this.annLayersGroup.add(
            new THREE.Line(
              vGeo,
              new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.45 })
            )
          );
        });
      }

      prevLayerNodes.push(coords);
    });

    const annLabel = createArabicLabelSprite('فهرس هرمي (HNSW / ANN) لتسريع البحث', {
      bgColor: 'rgba(26, 19, 46, 0.92)',
      borderColor: '#a78bfa',
      fontSize: 19,
      worldHeight: 0.28
    });
    annLabel.position.set(0, 2.68, -0.62);
    this.annLayersGroup.add(annLabel);
    this.group.add(this.annLayersGroup);
  }

  update(
    elapsedSeconds: number,
    isFocused: boolean,
    highlightCapsulesMode: boolean,
    reducedMotion: boolean
  ): void {
    this.stageLabel.material.opacity = isFocused ? 1.0 : 0.35;
    this.stageLabel.position.y = isFocused ? 3.08 : 2.9;
    // Toggle emphasis between ANN graph layers and paired storage capsules
    this.annPlanes.forEach((plane) => {
      const mat = plane.material as THREE.MeshBasicMaterial;
      mat.opacity = highlightCapsulesMode ? 0.06 : 0.22;
    });

    this.capsuleMeshes.forEach((mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = highlightCapsulesMode ? 1.05 : 0.45;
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
