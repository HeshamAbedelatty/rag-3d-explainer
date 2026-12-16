import * as THREE from 'three';
import { createArabicLabelSprite } from '../utils/textSprite';

interface ConduitFlow {
  curve: THREE.CatmullRomCurve3;
  orb: THREE.Mesh;
  speed: number;
  phaseOffset: number;
}

export class PipelineBackdrop {
  readonly group = new THREE.Group();
  private readonly conduits: ConduitFlow[] = [];
  private readonly dividerMat: THREE.MeshBasicMaterial;

  constructor() {
    this.group.name = 'PipelineBackdrop';

    // Subtle Architectural Floor Grid
    const grid = new THREE.GridHelper(28, 28, 0x1e293b, 0x0f172a);
    grid.position.y = -0.5;
    this.group.add(grid);

    // Zone 1 Base: Offline Indexing (x: -7.7 to +1.35)
    const indexingPad = new THREE.Mesh(
      new THREE.PlaneGeometry(8.9, 5.1),
      new THREE.MeshBasicMaterial({
        color: 0x0d9488,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide
      })
    );
    indexingPad.rotation.x = -Math.PI / 2;
    indexingPad.position.set(-3.2, -0.48, 0);
    this.group.add(indexingPad);

    const indexingBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(8.9, 0.04, 5.1)),
      new THREE.LineBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.45 })
    );
    indexingBorder.position.set(-3.2, -0.47, 0);
    this.group.add(indexingBorder);

    const indexingZoneLabel = createArabicLabelSprite('١. الفهرسة المسبقة (Offline)', {
      bgColor: 'rgba(13, 60, 62, 0.88)',
      borderColor: '#2dd4bf',
      fontSize: 22,
      worldHeight: 0.34
    });
    indexingZoneLabel.position.set(-3.2, 3.72, -1.9);
    this.group.add(indexingZoneLabel);

    // Architectural Boundary Plane between Offline Indexing & Online Query-Time
    this.dividerMat = new THREE.MeshBasicMaterial({
      color: 0x64748b,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide
    });
    const dividerPlane = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 3.9), this.dividerMat);
    dividerPlane.rotation.y = Math.PI / 2;
    dividerPlane.position.set(1.52, 1.4, 0);
    this.group.add(dividerPlane);

    const dividerLabel = createArabicLabelSprite('فاصل معماري: الفهرسة ≠ وقت السؤال', {
      bgColor: 'rgba(15, 23, 42, 0.92)',
      borderColor: '#94a3b8',
      fontSize: 19,
      worldHeight: 0.28
    });
    dividerLabel.position.set(1.52, 3.68, 0.4);
    this.group.add(dividerLabel);

    // Zone 2 Base: Online Query-Time (x: +1.75 to +7.7)
    const queryPad = new THREE.Mesh(
      new THREE.PlaneGeometry(6.0, 5.1),
      new THREE.MeshBasicMaterial({
        color: 0xd97706,
        transparent: true,
        opacity: 0.1,
        side: THREE.DoubleSide
      })
    );
    queryPad.rotation.x = -Math.PI / 2;
    queryPad.position.set(4.75, -0.48, 0);
    this.group.add(queryPad);

    const queryBorder = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(6.0, 0.04, 5.1)),
      new THREE.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.45 })
    );
    queryBorder.position.set(4.75, -0.47, 0);
    this.group.add(queryBorder);

    const queryZoneLabel = createArabicLabelSprite('٢. وقت السؤال (Online Query & LLM)', {
      bgColor: 'rgba(66, 36, 9, 0.88)',
      borderColor: '#f59e0b',
      fontSize: 22,
      worldHeight: 0.34
    });
    queryZoneLabel.position.set(4.75, 3.72, -1.9);
    this.group.add(queryZoneLabel);

    // Conduits connecting stages 2 -> 3 -> 4 -> 5 -> 6
    this.addConduit([-5.0, 1.25, 0], [-3.95, 1.35, 0], 0x2dd4bf, 0.45, 0.0);
    this.addConduit([-2.2, 1.35, 0], [-0.95, 1.35, 0], 0x38bdf8, 0.45, 0.25);
    this.addConduit([0.85, 1.35, 0.2], [2.45, 1.35, 0.2], 0xf59e0b, 0.52, 0.5);
    this.addConduit([4.05, 1.35, 0], [5.2, 1.35, 0], 0xa78bfa, 0.52, 0.75);
  }

  private addConduit(
    from: [number, number, number],
    to: [number, number, number],
    color: number,
    speed: number,
    phaseOffset: number
  ): void {
    const midX = (from[0] + to[0]) / 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...from),
      new THREE.Vector3(midX, (from[1] + to[1]) / 2 + 0.12, (from[2] + to[2]) / 2),
      new THREE.Vector3(...to)
    ]);

    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 20, 0.035, 8, false),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.45
      })
    );
    this.group.add(tube);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshBasicMaterial({ color })
    );
    this.group.add(orb);

    this.conduits.push({ curve, orb, speed, phaseOffset });
  }

  update(elapsedSeconds: number, interiorVisible: boolean, reducedMotion: boolean): void {
    this.group.visible = interiorVisible;
    if (!interiorVisible) {
      return;
    }

    this.dividerMat.opacity = reducedMotion
      ? 0.16
      : 0.12 + 0.06 * Math.sin(elapsedSeconds * 1.8);

    for (const conduit of this.conduits) {
      const t = reducedMotion
        ? 0.5
        : (elapsedSeconds * conduit.speed + conduit.phaseOffset) % 1;
      conduit.curve.getPointAt(t, conduit.orb.position);
    }
  }
}
