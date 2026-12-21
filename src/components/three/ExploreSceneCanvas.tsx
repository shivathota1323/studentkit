import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '@/context/AppContext';
import { TOOL_BY_ID } from '@/constants/tools';
import { buildProceduralSceneGroup, disposeObject3D, type SceneKey } from './proceduralModels';

function checkWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')),
    );
  } catch {
    return false;
  }
}

export const SceneFallbackArtwork: React.FC<{ activeKey: SceneKey }> = ({ activeKey }) => {
  const accent = activeKey === 'hero' ? '#4F46E5' : TOOL_BY_ID[activeKey]?.accentHex || '#4F46E5';
  const label = activeKey === 'hero' ? 'StudentKit Study Desk' : TOOL_BY_ID[activeKey]?.shortName || 'Tool';

  return (
    <div
      className="relative flex h-full w-full items-center justify-center rounded-3xl border border-slate-200/70 bg-gradient-to-br from-indigo-500/10 via-transparent to-teal-500/10 p-6 dark:border-slate-800"
      aria-hidden="true"
    >
      <div
        className="flex h-44 w-44 flex-col items-center justify-center rounded-3xl border shadow-xl transition-transform duration-500"
        style={{
          borderColor: `${accent}55`,
          background: `radial-gradient(circle at 30% 30%, ${accent}33, transparent 70%)`,
        }}
      >
        <div className="h-14 w-14 rounded-2xl shadow-lg" style={{ backgroundColor: accent }} />
        <span className="mt-3 text-xs font-bold tracking-wide uppercase opacity-80">{label}</span>
      </div>
    </div>
  );
};

/**
 * Single shared WebGL rendering context for the Explore 3D Rolling Cylinder experience.
 * Renders an atmospheric wireframe helical cylinder cage, luminous particle ring,
 * and the active tool's procedural 3D sculpture rotating in sync with scrollProgress.
 */
export const ExploreSceneCanvas: React.FC<{
  activeScene: SceneKey;
  scrollProgress: number; // 0..9 continuous index on cylinder
  ambientBackdrop?: boolean;
}> = ({ activeScene, scrollProgress, ambientBackdrop = false }) => {
  const { preferences } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollRef = useRef(scrollProgress);
  scrollRef.current = scrollProgress;

  const [webglSupported] = useState(() => checkWebGLAvailable());
  const useLightweightFallback =
    !webglSupported ||
    preferences.visualQuality === 'battery-saver' ||
    preferences.visualQuality === 'reduced-motion';

  const sceneRef = useRef<THREE.Scene | null>(null);
  const currentGroupRef = useRef<THREE.Group | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const cageMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const particleMatRef = useRef<THREE.PointsMaterial | null>(null);
  const initialSceneRef = useRef<SceneKey>(activeScene);

  useEffect(() => {
    if (useLightweightFallback || !containerRef.current) return;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      ambientBackdrop ? 46 : 42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.set(0, 0.2, ambientBackdrop ? 6.6 : 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    const maxDpr = preferences.visualQuality === 'full-3d' ? 2 : 1.25;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    const keyLight = new THREE.DirectionalLight(0xa5b4fc, 2.0);
    keyLight.position.set(4, 5, 6);
    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.6);
    rimLight.position.set(-5, -3, 3);
    scene.add(ambient, keyLight, rimLight);
    keyLightRef.current = keyLight;
    rimLightRef.current = rimLight;

    // Atmospheric wireframe helical cylinder cage (only in full-bleed backdrop mode)
    let cageGroup: THREE.Group | null = null;
    let particles: THREE.Points | null = null;
    if (ambientBackdrop) {
      cageGroup = new THREE.Group();
      const cageGeo = new THREE.CylinderGeometry(3.8, 3.8, 8.6, 20, 6, true);
      const cageMat = new THREE.MeshBasicMaterial({
        color: 0x6366f1,
        wireframe: true,
        transparent: true,
        opacity: 0.11,
      });
      cageMatRef.current = cageMat;
      const cageMesh = new THREE.Mesh(cageGeo, cageMat);
      cageMesh.rotation.z = Math.PI * 0.16; // Diagonal rolling barrel angle
      cageGroup.add(cageMesh);

      // Orbiting luminous halo rings around the cylinder
      for (let i = 0; i < 3; i += 1) {
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(4.15 + i * 0.35, 0.015, 8, 96),
          new THREE.MeshBasicMaterial({
            color: i === 1 ? 0x22d3ee : 0x818cf8,
            transparent: true,
            opacity: 0.28 - i * 0.06,
          }),
        );
        halo.rotation.x = Math.PI / 2 + (i - 1) * 0.25;
        halo.position.y = (i - 1) * 1.4;
        cageGroup.add(halo);
      }
      scene.add(cageGroup);

      // Spiral cylindrical starfield
      const starCount = 260;
      const positions = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i += 1) {
        const theta = (i / starCount) * Math.PI * 10;
        const r = 3.2 + Math.random() * 4.2;
        positions[i * 3] = Math.cos(theta) * r;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
        positions[i * 3 + 2] = Math.sin(theta) * r - 1.5;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const pMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.06,
        transparent: true,
        opacity: 0.65,
      });
      particleMatRef.current = pMat;
      particles = new THREE.Points(pGeo, pMat);
      scene.add(particles);
    }

    const initialGroup = buildProceduralSceneGroup(initialSceneRef.current);
    if (ambientBackdrop) {
      initialGroup.position.set(-2.35, 0, -0.5);
      initialGroup.scale.setScalar(0.95);
    }
    scene.add(initialGroup);
    currentGroupRef.current = initialGroup;

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -(e.clientY / window.innerHeight) * 2 + 1;
    };

    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let rafId = 0;
    const startTime = performance.now();

    const renderLoop = (now: number) => {
      rafId = requestAnimationFrame(renderLoop);
      if (document.hidden) return;
      const elapsed = (now - startTime) * 0.001;
      const sp = scrollRef.current;

      if (cageGroup) {
        // Rotate the wireframe cylinder simultaneously sideways AND downward!
        cageGroup.rotation.y = sp * 0.55 + elapsed * 0.09 + pointerRef.current.x * 0.12;
        cageGroup.rotation.x = sp * 0.32 + pointerRef.current.y * 0.08;
      }

      if (particles) {
        particles.rotation.y = -sp * 0.28 + elapsed * 0.04;
        particles.rotation.x = Math.sin(elapsed * 0.25) * 0.08 + sp * 0.12;
      }

      const grp = currentGroupRef.current;
      if (grp) {
        const targetRotY =
          pointerRef.current.x * 0.34 +
          Math.sin(elapsed * 0.65) * 0.24 +
          sp * 0.45;
        const targetRotX =
          pointerRef.current.y * 0.2 +
          Math.cos(elapsed * 0.5) * 0.1;
        grp.rotation.y += (targetRotY - grp.rotation.y) * 0.07;
        grp.rotation.x += (targetRotX - grp.rotation.x) * 0.07;
        grp.position.y = Math.sin(elapsed * 1.1) * 0.14;
        if (ambientBackdrop) {
          const isWide = container.clientWidth >= 1024;
          const targetX = isWide ? -2.75 : 0;
          grp.position.x += (targetX - grp.position.x) * 0.08;
          grp.scale.setScalar(isWide ? 1.0 : 0.72);
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      if (currentGroupRef.current) {
        scene.remove(currentGroupRef.current);
        disposeObject3D(currentGroupRef.current);
      }
      if (cageGroup) disposeObject3D(cageGroup);
      if (particles) {
        particles.geometry.dispose();
        (particles.material as THREE.Material).dispose();
      }
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [useLightweightFallback, preferences.visualQuality, ambientBackdrop]);

  // Swap active scene geometry & re-tint lights smoothly
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || useLightweightFallback) return;

    const accentHex =
      activeScene === 'hero' ? '#6366f1' : TOOL_BY_ID[activeScene]?.accentHex || '#6366f1';
    const threeColor = new THREE.Color(accentHex);

    if (keyLightRef.current) keyLightRef.current.color.lerp(threeColor, 0.75);
    if (cageMatRef.current) cageMatRef.current.color.copy(threeColor);
    if (particleMatRef.current) particleMatRef.current.color.copy(threeColor);

    if (currentGroupRef.current) {
      scene.remove(currentGroupRef.current);
      disposeObject3D(currentGroupRef.current);
    }
    const nextGroup = buildProceduralSceneGroup(activeScene);
    if (ambientBackdrop && containerRef.current) {
      nextGroup.position.set(containerRef.current.clientWidth >= 1024 ? -2.75 : 0, 0, -0.5);
    }
    scene.add(nextGroup);
    currentGroupRef.current = nextGroup;
  }, [activeScene, useLightweightFallback, ambientBackdrop]);

  if (useLightweightFallback) {
    return ambientBackdrop ? null : <SceneFallbackArtwork activeKey={activeScene} />;
  }

  return (
    <div
      ref={containerRef}
      className={`h-full w-full ${ambientBackdrop ? 'pointer-events-none' : 'cursor-grab active:cursor-grabbing'}`}
      aria-hidden="true"
    />
  );
};
