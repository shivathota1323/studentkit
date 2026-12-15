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
 * Single shared WebGL rendering context for the entire Explore 3D experience.
 * Pauses when hidden, adapts DPR, disposes geometries on scene switches,
 * and falls back cleanly when WebGL is disabled or Battery Saver is active.
 */
export const ExploreSceneCanvas: React.FC<{
  activeScene: SceneKey;
  scrollProgress: number; // 0..1 within current chapter
}> = ({ activeScene, scrollProgress }) => {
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
  const initialSceneRef = useRef<SceneKey>(activeScene);

  useEffect(() => {
    if (useLightweightFallback || !containerRef.current) return;
    const container = containerRef.current;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.set(0, 0.3, 5.2);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    const maxDpr = preferences.visualQuality === 'full-3d' ? 2 : 1.25;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    const keyLight = new THREE.DirectionalLight(0xa5b4fc, 1.9);
    keyLight.position.set(4, 5, 6);
    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.2);
    rimLight.position.set(-4, -3, 3);
    scene.add(ambient, keyLight, rimLight);

    const initialGroup = buildProceduralSceneGroup(initialSceneRef.current);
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
      const grp = currentGroupRef.current;
      if (grp) {
        const targetRotY = pointerRef.current.x * 0.32 + Math.sin(elapsed * 0.65) * 0.22 + (scrollRef.current - 0.5) * 0.55;
        const targetRotX = pointerRef.current.y * 0.18 + Math.cos(elapsed * 0.5) * 0.08;
        grp.rotation.y += (targetRotY - grp.rotation.y) * 0.07;
        grp.rotation.x += (targetRotX - grp.rotation.x) * 0.07;
        grp.position.y = Math.sin(elapsed * 1.1) * 0.09;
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
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [useLightweightFallback, preferences.visualQuality]);

  // Swap active scene geometry cleanly inside the single shared renderer
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || useLightweightFallback) return;
    if (currentGroupRef.current) {
      scene.remove(currentGroupRef.current);
      disposeObject3D(currentGroupRef.current);
    }
    const nextGroup = buildProceduralSceneGroup(activeScene);
    scene.add(nextGroup);
    currentGroupRef.current = nextGroup;
  }, [activeScene, useLightweightFallback]);

  if (useLightweightFallback) {
    return <SceneFallbackArtwork activeKey={activeScene} />;
  }

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab active:cursor-grabbing"
      aria-hidden="true"
    />
  );
};
