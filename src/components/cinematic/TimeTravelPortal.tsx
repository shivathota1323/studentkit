import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Sparkles } from 'lucide-react';
import { useTimeTravel } from '@/context/TimeTravelContext';
import { PORTAL_THEMES, type PortalTheme } from './portalThemes';

interface WarpStar {
  angle: number;
  dist: number;
  speed: number;
  size: number;
  color: string;
  z: number;
}

interface WarpGlyph {
  angle: number;
  dist: number;
  speed: number;
  text: string;
  rotation: number;
  rotSpeed: number;
  color: string;
  scale: number;
}

function drawMotifCenterpiece(
  ctx: CanvasRenderingContext2D,
  theme: PortalTheme,
  cx: number,
  cy: number,
  t: number,
  pulse: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  const scale = 0.5 + pulse * 0.9;
  ctx.scale(scale, scale);

  switch (theme.motif) {
    case 'calendar-grid': {
      ctx.strokeStyle = theme.secondary;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.55;
      for (let r = -1; r <= 1; r += 1) {
        for (let c = -1; c <= 1; c += 1) {
          ctx.save();
          ctx.rotate(t * 0.55);
          ctx.strokeRect(c * 46 - 16, r * 46 - 16, 32, 32);
          ctx.restore();
        }
      }
      break;
    }
    case 'hourglass': {
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.7;
      ctx.rotate(Math.sin(t * 2) * 0.16 + t * 0.5);
      ctx.beginPath();
      ctx.moveTo(-48, -68);
      ctx.lineTo(48, -68);
      ctx.lineTo(0, 0);
      ctx.lineTo(48, 68);
      ctx.lineTo(-48, 68);
      ctx.lineTo(0, 0);
      ctx.closePath();
      ctx.stroke();
      // Falling sand spark
      ctx.fillStyle = theme.secondary;
      for (let i = 0; i < 6; i += 1) {
        const y = ((t * 140 + i * 18) % 60) + 4;
        ctx.beginPath();
        ctx.arc(Math.sin(i + t * 8) * 3, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'pulse-rings': {
      for (let i = 0; i < 5; i += 1) {
        const phase = (t * 1.4 + i * 0.2) % 1;
        ctx.strokeStyle = i % 2 === 0 ? theme.primary : theme.secondary;
        ctx.lineWidth = 3 * (1 - phase) + 0.5;
        ctx.globalAlpha = (1 - phase) * 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, 26 + phase * 115, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'matrix-tiles': {
      ctx.strokeStyle = theme.secondary;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(0, 0, 74, -Math.PI / 2, -Math.PI / 2 + Math.PI * 1.5 * Math.min(1, t * 1.25));
      ctx.stroke();
      ctx.rotate(-t * 0.9);
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = i === 6 ? '#f87171' : theme.primary;
        ctx.fillRect(Math.cos(a) * 95 - 8, Math.sin(a) * 95 - 8, 16, 16);
      }
      break;
    }
    case 'rising-bars': {
      for (let i = 0; i < 5; i += 1) {
        const h = 28 + (i + 1) * 18 + Math.sin(t * 7 + i) * 10;
        ctx.fillStyle = i === 4 ? theme.secondary : theme.primary;
        ctx.globalAlpha = 0.72;
        ctx.fillRect((i - 2) * 28 - 9, 58 - h, 18, h);
      }
      break;
    }
    case 'flip-cards': {
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.rotate((i - 1) * 0.35 + t * 0.4);
        const w = Math.abs(Math.cos(t * 4.5 + i * 0.9)) * 78 + 8;
        ctx.strokeStyle = i % 2 === 0 ? theme.primary : theme.secondary;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.75;
        ctx.strokeRect(-w / 2, -46, w, 92);
        ctx.restore();
      }
      break;
    }
    case 'equations': {
      // Glowing Lissajous quantum wave
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.75;
      ctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.08) {
        const x = Math.sin(3 * a + t * 3.5) * 95;
        const y = Math.sin(2 * a) * 65;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = theme.secondary;
      ctx.beginPath();
      ctx.ellipse(0, 0, 108, 34, t * 1.4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'doc-prism': {
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        const fan = (i - 1.5) * (0.32 * (1 - Math.min(1, t * 0.85)));
        ctx.rotate(fan);
        ctx.strokeStyle = i % 2 === 0 ? theme.primary : theme.secondary;
        ctx.lineWidth = 2.5;
        ctx.globalAlpha = 0.72;
        ctx.strokeRect(-42, -56, 84, 112);
        ctx.restore();
      }
      // Golden laser scan line
      const scanY = Math.sin(t * 9) * 56;
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.moveTo(-64, scanY);
      ctx.lineTo(64, scanY);
      ctx.stroke();
      break;
    }
    case 'blueprint': {
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.65;
      ctx.strokeRect(-68, -86, 136, 172);
      ctx.strokeStyle = theme.secondary;
      for (let y = -58; y <= 60; y += 30) {
        const w = (Math.sin(t * 5 + y) * 0.2 + 0.8) * 96;
        ctx.beginPath();
        ctx.moveTo(-48, y);
        ctx.lineTo(-48 + w, y);
        ctx.stroke();
      }
      break;
    }
    case 'coin-vault': {
      ctx.rotate(t * 1.1);
      ctx.strokeStyle = theme.secondary;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 28, Math.sin(a) * 28);
        ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
        ctx.stroke();
      }
      ctx.fillStyle = theme.primary;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}

export const TimeTravelPortal: React.FC = () => {
  const { activePortal, skipPortal } = useTimeTravel();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [progressPct, setProgressPct] = useState(0);

  useEffect(() => {
    if (!activePortal || activePortal.reduced) {
      setProgressPct(0);
      return;
    }

    const theme = PORTAL_THEMES[activePortal.toolId];
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars: WarpStar[] = Array.from({ length: 140 }, (_, i) => ({
      angle: Math.random() * Math.PI * 2,
      dist: 18 + Math.random() * 140,
      speed: 240 + Math.random() * 680,
      size: 1 + Math.random() * 2.6,
      color: i % 3 === 0 ? theme.secondary : i % 3 === 1 ? theme.primary : '#ffffff',
      z: Math.random(),
    }));

    const glyphs: WarpGlyph[] = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      dist: 30 + Math.random() * 240,
      speed: 170 + Math.random() * 440,
      text: theme.glyphs[i % theme.glyphs.length],
      rotation: (Math.random() - 0.5) * 0.6,
      rotSpeed: (Math.random() - 0.5) * 1.6,
      color: i % 2 === 0 ? theme.secondary : '#f8fafc',
      scale: 0.6 + Math.random() * 0.7,
    }));

    let rafId = 0;
    const start = performance.now();
    const totalMs = 1580;

    const render = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / totalMs);
      const t = elapsed * 0.001;
      setProgressPct(Math.round(p * 100));

      const w = window.innerWidth;
      const h = window.innerHeight;
      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.hypot(cx, cy);

      // Speed curve: ramp up smoothly into hyperspace peak, then dissolve open
      const warpFactor =
        p < 0.72
          ? Math.pow(p / 0.72, 1.8) * 1.45 + 0.15
          : Math.max(0.25, 1.6 - ((p - 0.72) / 0.28) * 1.35);

      const overlayAlpha = p < 0.12 ? p / 0.12 : p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;

      // Clear & paint deep wormhole gradient
      ctx.save();
      ctx.globalAlpha = overlayAlpha;
      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR * 0.98);
      bg.addColorStop(0, theme.bgInner);
      bg.addColorStop(0.55, theme.bgOuter);
      bg.addColorStop(1, '#020309');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Concentric hyperspace tunnel rings rushing toward camera
      const ringCount = 12;
      for (let i = 0; i < ringCount; i += 1) {
        const ringPhase = (t * (1.2 + warpFactor * 1.1) + i / ringCount) % 1;
        const radius = Math.pow(ringPhase, 2.3) * maxR * 1.18;
        ctx.strokeStyle = i % 2 === 0 ? theme.primary : theme.secondary;
        ctx.lineWidth = 1.2 + ringPhase * 4.5;
        ctx.globalAlpha = overlayAlpha * Math.sin(ringPhase * Math.PI) * 0.42;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          cy,
          radius,
          radius * (0.76 + Math.sin(t * 2 + i) * 0.08),
          t * 0.3 + i * 0.18,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }

      // Star streaks shooting outward in radial wormhole perspective
      for (const s of stars) {
        s.dist += s.speed * 0.016 * warpFactor;
        if (s.dist > maxR * 1.15) {
          s.dist = 14 + Math.random() * 48;
          s.angle = Math.random() * Math.PI * 2;
        }
        const tailLen = Math.min(180, s.dist * (0.12 + warpFactor * 0.16));
        const x1 = cx + Math.cos(s.angle) * (s.dist - tailLen);
        const y1 = cy + Math.sin(s.angle) * (s.dist - tailLen);
        const x2 = cx + Math.cos(s.angle) * s.dist;
        const y2 = cy + Math.sin(s.angle) * s.dist;

        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size * (0.8 + (s.dist / maxR) * 1.4);
        ctx.lineCap = 'round';
        ctx.globalAlpha = overlayAlpha * Math.min(1, s.dist / 160) * 0.85;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // App-themed floating glyphs flying past the camera
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const g of glyphs) {
        g.dist += g.speed * 0.016 * (0.8 + warpFactor * 0.9);
        g.rotation += g.rotSpeed * 0.016;
        if (g.dist > maxR * 1.12) {
          g.dist = 24 + Math.random() * 60;
          g.angle = Math.random() * Math.PI * 2;
        }
        const depth = Math.min(1, g.dist / (maxR * 0.72));
        const x = cx + Math.cos(g.angle) * g.dist;
        const y = cy + Math.sin(g.angle) * g.dist;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(g.rotation);
        const fontSize = Math.round((13 + depth * 28) * g.scale);
        ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", Inter, system-ui, sans-serif`;
        ctx.fillStyle = g.color;
        ctx.shadowColor = theme.primary;
        ctx.shadowBlur = 14;
        ctx.globalAlpha = overlayAlpha * Math.sin(Math.min(1, depth) * Math.PI) * 0.78;
        ctx.fillText(g.text, 0, 0);
        ctx.restore();
      }

      // App-specific central geometric motif
      drawMotifCenterpiece(ctx, theme, cx, cy, t, warpFactor * 0.65);

      // Luminous core iris flare
      const coreGlow = ctx.createRadialGradient(
        cx,
        cy,
        4,
        cx,
        cy,
        150 + (p > 0.62 ? (p - 0.62) * maxR * 2.4 : warpFactor * 70),
      );
      coreGlow.addColorStop(0, p > 0.65 ? '#ffffff' : theme.secondary);
      coreGlow.addColorStop(0.28, theme.glow);
      coreGlow.addColorStop(1, 'transparent');
      ctx.globalAlpha = overlayAlpha * (p > 0.65 ? 0.92 : 0.55);
      ctx.fillStyle = coreGlow;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();

      if (p < 1) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [activePortal]);

  if (!activePortal) return null;

  const theme = PORTAL_THEMES[activePortal.toolId];

  // Accessible / battery-saver clean fade transition
  if (activePortal.reduced) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm transition-opacity duration-200"
        role="status"
        aria-live="polite"
      >
        <div className="sk-glass flex items-center gap-3 rounded-2xl px-6 py-4 text-white">
          <Sparkles className="h-5 w-5" style={{ color: theme.secondary }} />
          <div>
            <p className="font-display text-sm font-extrabold">{theme.title}</p>
            <p className="text-xs text-slate-300">{theme.subtitle}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      key={activePortal.key}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden select-none"
      role="status"
      aria-live="polite"
      aria-label={`Time-traveling to ${theme.title}`}
    >
      {/* Full-screen GPU-accelerated hyperspace wormhole canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0" />

      {/* Arrival flash burst */}
      <div
        className="animate-sk-portal-flash pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at center, #ffffff 0%, ${theme.primary} 40%, transparent 78%)`,
        }}
      />

      {/* Spinning concentric chrono-reticle */}
      <div className="animate-sk-portal-iris pointer-events-none relative flex items-center justify-center">
        <div
          className="animate-sk-spin-slow absolute h-[280px] w-[280px] rounded-full border-2 border-dashed sm:h-[360px] sm:w-[360px]"
          style={{ borderColor: `${theme.secondary}88` }}
        />
        <div
          className="animate-sk-spin-reverse absolute h-[220px] w-[220px] rounded-full border sm:h-[290px] sm:w-[290px]"
          style={{
            borderColor: `${theme.primary}aa`,
            boxShadow: `0 0 60px ${theme.glow}, inset 0 0 40px ${theme.glow}`,
          }}
        />

        {/* Center cinematic title & telemetry */}
        <div className="animate-sk-portal-text relative z-10 flex max-w-md flex-col items-center px-6 text-center text-white">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] font-bold tracking-[0.2em] uppercase backdrop-blur-md"
            style={{
              borderColor: `${theme.secondary}88`,
              backgroundColor: 'rgba(2, 6, 23, 0.58)',
              color: theme.secondary,
            }}
          >
            <span
              className="h-1.5 w-1.5 animate-ping rounded-full"
              style={{ backgroundColor: theme.secondary }}
            />
            {theme.code}
          </span>

          <h2
            className="font-display mt-3 text-3xl font-extrabold tracking-tight drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)] sm:text-4xl"
          >
            {theme.title}
          </h2>

          <p className="mt-1.5 text-xs font-medium tracking-wide text-slate-200/95 drop-shadow sm:text-sm">
            {theme.subtitle}
          </p>

          {/* Temporal coordinate indicator */}
          <div className="mt-4 flex items-center gap-3 rounded-full border border-white/15 bg-slate-950/65 px-4 py-1.5 font-mono text-[11px] backdrop-blur-md">
            <span className="text-slate-400">{theme.eraFrom}</span>
            <span style={{ color: theme.secondary }}>━━►</span>
            <span className="font-bold text-white">{theme.eraTo}</span>
          </div>

          {/* Warp filament progress bar */}
          <div className="mt-4 h-1 w-48 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${progressPct}%`,
                background: `linear-gradient(90deg, ${theme.primary}, ${theme.secondary}, #ffffff)`,
                boxShadow: `0 0 12px ${theme.secondary}`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Subtle Skip button */}
      <button
        type="button"
        onClick={skipPortal}
        className="absolute right-5 bottom-6 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-slate-950/60 px-4 py-2 text-xs font-semibold text-white/90 backdrop-blur-md transition hover:bg-slate-900"
      >
        <FastForward className="h-3.5 w-3.5" />
        Skip Warp
      </button>
    </div>
  );
};
