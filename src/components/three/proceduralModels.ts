import * as THREE from 'three';
import type { ToolId } from '@/types';

export type SceneKey = 'hero' | ToolId;

export function buildProceduralSceneGroup(key: SceneKey): THREE.Group {
  const group = new THREE.Group();

  const makeMat = (color: number, roughness = 0.35, metalness = 0.25, opacity = 1) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      transparent: opacity < 1,
      opacity,
    });

  switch (key) {
    case 'hero': {
      // Desk base ring
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.1, 0.04, 16, 64),
        makeMat(0x818cf8, 0.25, 0.7, 0.65),
      );
      ring.rotation.x = Math.PI / 2.4;
      group.add(ring);

      // Center notebook/tablet
      const tablet = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.2, 0.14),
        makeMat(0x1e293b, 0.3, 0.5),
      );
      tablet.rotation.set(-0.2, 0.25, 0.08);
      group.add(tablet);

      const screen = new THREE.Mesh(
        new THREE.BoxGeometry(1.48, 1.95, 0.03),
        makeMat(0x4f46e5, 0.2, 0.3, 0.92),
      );
      screen.position.set(0, 0, 0.08);
      tablet.add(screen);

      // Graduation cap
      const capTop = new THREE.Mesh(
        new THREE.BoxGeometry(1.05, 0.08, 1.05),
        makeMat(0x312e81, 0.4, 0.3),
      );
      capTop.position.set(-1.35, 0.95, 0.45);
      capTop.rotation.set(0.25, 0.4, -0.2);
      group.add(capTop);

      const capBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.38, 0.3, 16),
        makeMat(0x4f46e5, 0.4, 0.3),
      );
      capBase.position.y = -0.18;
      capTop.add(capBase);

      // Floating study clock
      const clock = new THREE.Mesh(
        new THREE.TorusGeometry(0.45, 0.08, 16, 32),
        makeMat(0x22d3ee, 0.25, 0.6),
      );
      clock.position.set(1.45, 0.8, 0.3);
      group.add(clock);

      // Floating flashcards
      for (let i = 0; i < 3; i += 1) {
        const card = new THREE.Mesh(
          new THREE.BoxGeometry(0.7, 0.46, 0.04),
          makeMat(i === 0 ? 0x34d399 : i === 1 ? 0xa78bfa : 0xfbbf24, 0.35, 0.2),
        );
        card.position.set(1.25 + i * 0.12, -0.75 + i * 0.14, 0.35 - i * 0.18);
        card.rotation.set(0.15, -0.35, 0.1 * (i - 1));
        group.add(card);
      }

      // Pencil
      const pencil = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.35, 12),
        makeMat(0xf59e0b, 0.4, 0.2),
      );
      pencil.position.set(-1.35, -0.75, 0.5);
      pencil.rotation.z = Math.PI / 4;
      group.add(pencil);
      break;
    }

    case 'planner': {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 1.85, 0.12),
        makeMat(0x1e293b, 0.35, 0.45),
      );
      board.rotation.set(-0.1, 0.2, 0);
      group.add(board);

      const headerBar = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.26, 0.05),
        makeMat(0x4f46e5, 0.25, 0.3),
      );
      headerBar.position.set(0, 0.72, 0.08);
      board.add(headerBar);

      const blockColors = [0x818cf8, 0x22d3ee, 0x34d399, 0xfbbf24, 0xa78bfa, 0x38bdf8];
      for (let i = 0; i < 6; i += 1) {
        const row = Math.floor(i / 2);
        const col = i % 2;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.92, 0.36, 0.08),
          makeMat(blockColors[i], 0.3, 0.2),
        );
        tile.position.set(col === 0 ? -0.52 : 0.52, 0.28 - row * 0.46, 0.1);
        board.add(tile);
      }
      break;
    }

    case 'exams': {
      const topCap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.85, 0.85, 0.12, 24),
        makeMat(0x0ea5e9, 0.25, 0.6),
      );
      topCap.position.y = 1.15;
      group.add(topCap);

      const botCap = topCap.clone();
      botCap.position.y = -1.15;
      group.add(botCap);

      const upperCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 1.1, 24, 1, true),
        makeMat(0xbae6fd, 0.1, 0.1, 0.45),
      );
      upperCone.rotation.x = Math.PI;
      upperCone.position.y = 0.55;
      group.add(upperCone);

      const lowerCone = new THREE.Mesh(
        new THREE.ConeGeometry(0.75, 1.1, 24, 1, true),
        makeMat(0xbae6fd, 0.1, 0.1, 0.45),
      );
      lowerCone.position.y = -0.55;
      group.add(lowerCone);

      const sandPile = new THREE.Mesh(
        new THREE.ConeGeometry(0.55, 0.55, 20),
        makeMat(0xfbbf24, 0.7, 0.05),
      );
      sandPile.position.y = -0.82;
      group.add(sandPile);

      const orbitRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.04, 12, 48),
        makeMat(0x38bdf8, 0.25, 0.7, 0.8),
      );
      orbitRing.rotation.x = Math.PI / 2.2;
      group.add(orbitRing);
      break;
    }

    case 'focus': {
      const outer = new THREE.Mesh(
        new THREE.TorusGeometry(1.25, 0.09, 20, 64),
        makeMat(0x10b981, 0.25, 0.65),
      );
      group.add(outer);

      const mid = new THREE.Mesh(
        new THREE.TorusGeometry(0.92, 0.06, 16, 48),
        makeMat(0x34d399, 0.25, 0.55),
      );
      mid.rotation.y = 0.35;
      group.add(mid);

      const inner = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 0.14, 32),
        makeMat(0x0f172a, 0.3, 0.5),
      );
      inner.rotation.x = Math.PI / 2;
      group.add(inner);

      const hand = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.68, 0.06),
        makeMat(0x22d3ee, 0.2, 0.6),
      );
      hand.position.set(0, 0.22, 0.12);
      group.add(hand);
      break;
    }

    case 'attendance': {
      for (let i = 0; i < 6; i += 1) {
        const present = i !== 4;
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.55, 0.1),
          makeMat(present ? 0x14b8a6 : 0xf87171, 0.3, 0.25),
        );
        const col = i % 3;
        const row = Math.floor(i / 3);
        tile.position.set((col - 1) * 0.72, (0.5 - row) * 0.72, 0);
        tile.rotation.y = (col - 1) * 0.15;
        group.add(tile);
      }
      const targetRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.45, 0.04, 14, 48),
        makeMat(0x2dd4bf, 0.25, 0.6, 0.7),
      );
      targetRing.rotation.x = 0.35;
      group.add(targetRing);
      break;
    }

    case 'cgpa': {
      const heights = [0.65, 0.95, 1.25, 1.55];
      heights.forEach((h, idx) => {
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, h, 0.36),
          makeMat(idx === 3 ? 0x22d3ee : 0x6366f1, 0.3, 0.35),
        );
        bar.position.set((idx - 1.5) * 0.52, -0.9 + h / 2, 0);
        group.add(bar);
      });

      const capBoard = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.08, 1.3),
        makeMat(0x312e81, 0.35, 0.4),
      );
      capBoard.position.set(0, 1.05, 0);
      capBoard.rotation.set(0.22, Math.PI / 4, -0.1);
      group.add(capBoard);

      const capCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.42, 0.32, 16),
        makeMat(0x4f46e5, 0.35, 0.4),
      );
      capCrown.position.y = -0.18;
      capBoard.add(capCrown);
      break;
    }

    case 'flashcards': {
      const colors = [0x8b5cf6, 0x6366f1, 0x22d3ee, 0x34d399];
      colors.forEach((c, idx) => {
        const card = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.88, 0.05),
          makeMat(c, 0.3, 0.25),
        );
        card.position.set((idx - 1.5) * 0.24, (idx - 1.5) * 0.14, (idx - 1.5) * 0.15);
        card.rotation.set(-0.1, (idx - 1.5) * 0.18, (idx - 1.5) * -0.08);
        group.add(card);
      });
      break;
    }

    case 'math': {
      const calcBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.35, 1.95, 0.18),
        makeMat(0x0f172a, 0.3, 0.5),
      );
      group.add(calcBody);

      const display = new THREE.Mesh(
        new THREE.BoxGeometry(1.08, 0.45, 0.04),
        makeMat(0x22d3ee, 0.2, 0.2, 0.9),
      );
      display.position.set(0, 0.58, 0.1);
      calcBody.add(display);

      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) {
          const btn = new THREE.Mesh(
            new THREE.BoxGeometry(0.26, 0.22, 0.06),
            makeMat(c === 2 ? 0x0284c7 : 0x334155, 0.35, 0.3),
          );
          btn.position.set((c - 1) * 0.34, 0.05 - r * 0.32, 0.1);
          calcBody.add(btn);
        }
      }

      const orbitGeo = new THREE.OctahedronGeometry(0.24);
      const orbit1 = new THREE.Mesh(orbitGeo, makeMat(0x38bdf8, 0.2, 0.6));
      orbit1.position.set(1.25, 0.65, 0.35);
      group.add(orbit1);

      const orbit2 = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 12, 24), makeMat(0x818cf8, 0.2, 0.6));
      orbit2.position.set(-1.25, -0.55, 0.35);
      group.add(orbit2);
      break;
    }

    case 'pdf': {
      const colors = [0xf59e0b, 0xfef3c7, 0xfbbf24];
      colors.forEach((c, idx) => {
        const sheet = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 1.75, 0.04),
          makeMat(c, 0.35, 0.15),
        );
        sheet.position.set((idx - 1) * 0.28, (1 - idx) * 0.14, (idx - 1) * 0.22);
        sheet.rotation.set(0.08, (idx - 1) * 0.2, (idx - 1) * 0.06);
        group.add(sheet);
      });
      break;
    }

    case 'resume': {
      const page = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 2.0, 0.06),
        makeMat(0xf8fafc, 0.4, 0.1),
      );
      group.add(page);

      const header = new THREE.Mesh(
        new THREE.BoxGeometry(1.22, 0.28, 0.05),
        makeMat(0x3b82f6, 0.3, 0.3),
      );
      header.position.set(0, 0.68, 0.05);
      page.add(header);

      [0.25, -0.15, -0.55].forEach((yPos, i) => {
        const block = new THREE.Mesh(
          new THREE.BoxGeometry(1.18, 0.24, 0.05),
          makeMat(i === 0 ? 0x93c5fd : 0xcbd5e1, 0.35, 0.15),
        );
        block.position.set(0, yPos, 0.05);
        page.add(block);
      });
      break;
    }

    case 'expenses': {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.88, 1.55, 24),
        makeMat(0x34d399, 0.15, 0.2, 0.35),
      );
      group.add(jar);

      for (let i = 0; i < 4; i += 1) {
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.26, 0.08, 20),
          makeMat(0xfbbf24, 0.25, 0.75),
        );
        coin.position.set((i % 2 === 0 ? -0.18 : 0.18), -0.45 + i * 0.32, 0.1);
        coin.rotation.x = i === 3 ? 0.45 : 0;
        group.add(coin);
      }
      break;
    }
  }

  return group;
}

export function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}
