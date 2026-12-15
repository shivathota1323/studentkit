import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useApp } from '@/context/AppContext';
import { TOOL_BY_ID } from '@/constants/tools';
import type { ToolId } from '@/types';
import { buildProceduralSceneGroup, disposeObject3D } from './proceduralModels';

/**
 * Compact internal 3D visualization shown inside each functional application header,
 * displaying real user metrics beside the interactive 3D object.
 */
export const ToolMini3D: React.FC<{
  toolId: ToolId;
  metricLabel: string;
  metricValue: string;
  progressPercent?: number;
}> = ({ toolId, metricLabel, metricValue, progressPercent }) => {
  const { preferences } = useApp();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglOk] = useState(() => {
    try {
      const c = document.createElement('canvas');
      return Boolean(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch {
      return false;
    }
  });

  const lightweight =
    !webglOk ||
    preferences.visualQuality === 'battery-saver' ||
    preferences.visualQuality === 'reduced-motion';

  useEffect(() => {
    if (lightweight || !mountRef.current) return;
    const el = mountRef.current;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
    camera.position.set(0, 0.25, 4.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(76, 76);
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const dir = new THREE.DirectionalLight(0xa5b4fc, 1.7);
    dir.position.set(3, 4, 5);
    scene.add(dir);

    const model = buildProceduralSceneGroup(toolId);
    scene.add(model);

    let raf = 0;
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden) return;
      model.rotation.y = t * 0.0007;
      model.rotation.x = Math.sin(t * 0.0005) * 0.12;
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      disposeObject3D(model);
      renderer.dispose();
      el.innerHTML = '';
    };
  }, [toolId, lightweight]);

  const meta = TOOL_BY_ID[toolId];

  return (
    <div className="sk-card flex items-center gap-4 p-3.5 sm:px-5">
      {lightweight ? (
        <div
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-sm font-extrabold text-white shadow-sm"
          style={{ backgroundColor: meta.accentHex }}
          aria-hidden="true"
        >
          {meta.number}
        </div>
      ) : (
        <div ref={mountRef} className="h-[76px] w-[76px] shrink-0" aria-hidden="true" />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{metricLabel}</p>
        <p className="truncate text-lg font-extrabold">{metricValue}</p>
        {typeof progressPercent === 'number' && (
          <div className="mt-1.5 h-1.5 w-full max-w-44 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${Math.max(0, Math.min(100, progressPercent))}%`,
                backgroundColor: meta.accentHex,
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
};
