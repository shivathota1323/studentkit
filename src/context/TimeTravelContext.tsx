import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TOOL_BY_ID } from '@/constants/tools';
import { useApp } from '@/context/AppContext';
import type { ToolId } from '@/types';
import { playTimeTravelSound } from '@/utils/sound';
import { PORTAL_THEMES } from '@/components/cinematic/portalThemes';

interface PortalSession {
  toolId: ToolId;
  targetRoute: string;
  key: number;
  replayOnly: boolean;
  reduced: boolean;
}

interface TimeTravelContextValue {
  activePortal: PortalSession | null;
  isTransitioning: boolean;
  launchTool: (toolId: ToolId, opts?: { route?: string; replayOnly?: boolean; skipSaveScroll?: boolean }) => void;
  replayPortal: (toolId: ToolId) => void;
  skipPortal: () => void;
}

const TimeTravelContext = createContext<TimeTravelContextValue | null>(null);

const WARP_NAVIGATE_MS = 1020;
const WARP_TOTAL_MS = 1580;
const REDUCED_NAVIGATE_MS = 160;
const REDUCED_TOTAL_MS = 320;

export const TimeTravelProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const { preferences, saveExploreScroll } = useApp();
  const [activePortal, setActivePortal] = useState<PortalSession | null>(null);
  const navTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);
  const pendingRouteRef = useRef<{ route: string; replayOnly: boolean } | null>(null);
  const keyCounterRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
      navTimerRef.current = null;
    }
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  }, []);

  const skipPortal = useCallback(() => {
    clearTimers();
    const pending = pendingRouteRef.current;
    pendingRouteRef.current = null;
    if (pending && !pending.replayOnly) {
      navigate(pending.route);
    }
    setActivePortal(null);
  }, [clearTimers, navigate]);

  const launchTool = useCallback(
    (toolId: ToolId, opts?: { route?: string; replayOnly?: boolean; skipSaveScroll?: boolean }) => {
      const meta = TOOL_BY_ID[toolId];
      if (!meta) return;

      const targetRoute = opts?.route ?? meta.route;
      const replayOnly = Boolean(opts?.replayOnly);

      if (!opts?.skipSaveScroll && window.location.pathname === '/') {
        saveExploreScroll(window.scrollY, toolId);
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const reduced =
        prefersReduced ||
        preferences.visualQuality === 'reduced-motion' ||
        preferences.visualQuality === 'battery-saver';

      clearTimers();
      keyCounterRef.current += 1;
      pendingRouteRef.current = { route: targetRoute, replayOnly };

      setActivePortal({
        toolId,
        targetRoute,
        key: keyCounterRef.current,
        replayOnly,
        reduced,
      });

      if (!reduced && preferences.soundEnabled) {
        playTimeTravelSound(preferences.soundVolume, PORTAL_THEMES[toolId].soundFreq);
      }

      navTimerRef.current = window.setTimeout(() => {
        if (!replayOnly) {
          navigate(targetRoute);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        pendingRouteRef.current = null;
        navTimerRef.current = null;
      }, reduced ? REDUCED_NAVIGATE_MS : WARP_NAVIGATE_MS);

      endTimerRef.current = window.setTimeout(() => {
        setActivePortal(null);
        endTimerRef.current = null;
      }, reduced ? REDUCED_TOTAL_MS : WARP_TOTAL_MS);
    },
    [clearTimers, navigate, preferences.soundEnabled, preferences.soundVolume, preferences.visualQuality, saveExploreScroll],
  );

  const replayPortal = useCallback(
    (toolId: ToolId) => {
      launchTool(toolId, { replayOnly: true, skipSaveScroll: true });
    },
    [launchTool],
  );

  useEffect(() => {
    if (!activePortal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') skipPortal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activePortal, skipPortal]);

  useEffect(() => () => clearTimers(), [clearTimers]);

  return (
    <TimeTravelContext.Provider
      value={{
        activePortal,
        isTransitioning: Boolean(activePortal),
        launchTool,
        replayPortal,
        skipPortal,
      }}
    >
      {children}
    </TimeTravelContext.Provider>
  );
};

export function useTimeTravel() {
  const ctx = useContext(TimeTravelContext);
  if (!ctx) throw new Error('useTimeTravel must be used within TimeTravelProvider');
  return ctx;
}
