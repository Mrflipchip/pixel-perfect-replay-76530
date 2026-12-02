import { useEffect, useRef } from "react";

/**
 * Warm liquid backdrop for sign in: a soft orange and yellow wave rising out of dark brown,
 * dusted with grain particles. The wave crest and a glow follow the cursor, and nearby
 * particles drift away from it, so the frosted card in front shows a moving blur.
 */
const DARK = "#2a0f06";
const GRAIN = ["#ffd24a", "#ffb02e", "#ff7a1a", "#e85d12", "#5a1e0a", "#fff1c2"];

type Particle = { x: number; y: number; hx: number; hy: number; vx: number; vy: number; r: number; c: string; a: number; p: number };

export function SignInBackdrop() {
  const waveRef = useRef<HTMLCanvasElement>(null);
  const grainRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const before = { html: html.style.background, body: body.style.background };
    html.style.background = `linear-gradient(to bottom, ${DARK} 0 50%, #ffd34d 50% 100%)`;
    body.style.background = "transparent";
    let theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const added = !theme;
    const beforeTheme = theme?.content;
    if (!theme) {
      theme = document.createElement("meta");
      theme.name = "theme-color";
      document.head.appendChild(theme);
    }
    theme.content = DARK;
    return () => {
      html.style.background = before.html;
      body.style.background = before.body;
      if (added) theme?.remove();
      else if (theme && beforeTheme !== undefined) theme.content = beforeTheme;
    };
  }, []);

  useEffect(() => {
    const wave = waveRef.current;
    const grain = grainRef.current;
    const wctx = wave?.getContext("2d");
    const gctx = grain?.getContext("2d");
    if (!wave || !grain || !wctx || !gctx) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0;
    let h = 0;
    let particles: Particle[] = [];
    // Pointer target and an eased copy, so the wave glides after the cursor instead of snapping.
    const target = { x: 0.6, y: 0.55, active: false };
    const eased = { x: 0.6, y: 0.55 };

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      for (const c of [wave, grain]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(5000, (w * h) / 300));
      particles = Array.from({ length: count }, () => {
        const x = Math.random() * w;
        const y = Math.random() * h;
        return { x, y, hx: x, hy: y, vx: 0, vy: 0, r: Math.random() * 1.1 + 0.4, c: GRAIN[Math.floor(Math.random() * GRAIN.length)]!, a: Math.random() * 0.5 + 0.35, p: Math.random() * Math.PI * 2 };
      });
    };

    const crest = (x: number, t: number) => {
      // Two slow sine waves, plus a rounded hump that rises under the cursor.
      const base = h * 0.46 + Math.sin(x / w * Math.PI * 2 + t * 0.9) * h * 0.11 + Math.sin(x / w * Math.PI * 3.3 - t * 0.6) * h * 0.04;
      const d = (x - eased.x * w) / (w * 0.18);
      const lift = Math.exp(-d * d) * h * (0.16 + (0.5 - eased.y) * 0.2);
      return base - lift;
    };

    const drawWave = (t: number) => {
      wctx.fillStyle = DARK;
      wctx.fillRect(0, 0, w, h);
      wctx.beginPath();
      wctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 12) wctx.lineTo(x, crest(x, t));
      wctx.lineTo(w, h);
      wctx.closePath();
      const top = h * 0.25;
      const g = wctx.createLinearGradient(0, top, 0, h);
      g.addColorStop(0, "#e8550f");
      g.addColorStop(0.28, "#ff8a1f");
      g.addColorStop(0.6, "#ffbf2f");
      g.addColorStop(1, "#ffd34d");
      wctx.fillStyle = g;
      wctx.fill();
      // A warm glow that sits under the cursor.
      const gx = eased.x * w;
      const gy = eased.y * h;
      const glow = wctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(w, h) * 0.28);
      glow.addColorStop(0, "rgba(255, 200, 70, 0.55)");
      glow.addColorStop(1, "rgba(255, 200, 70, 0)");
      wctx.fillStyle = glow;
      wctx.fillRect(0, 0, w, h);
    };

    const drawGrain = (t: number) => {
      gctx.clearRect(0, 0, w, h);
      const mx = target.x * w;
      const my = target.y * h;
      const reach = Math.min(w, h) * 0.22;
      for (const p of particles) {
        if (!still) {
          // Drift around home, get pushed away near the cursor, then spring back.
          const dx = p.x - mx;
          const dy = p.y - my;
          const dist = Math.hypot(dx, dy) || 1;
          if (target.active && dist < reach) {
            const push = (1 - dist / reach) * 1.6;
            p.vx += (dx / dist) * push;
            p.vy += (dy / dist) * push;
          }
          p.vx += (p.hx + Math.cos(t * 0.7 + p.p) * 6 - p.x) * 0.012;
          p.vy += (p.hy + Math.sin(t * 0.9 + p.p) * 6 - p.y) * 0.012;
          p.vx *= 0.9;
          p.vy *= 0.9;
          p.x += p.vx;
          p.y += p.vy;
        }
        gctx.globalAlpha = p.a;
        gctx.fillStyle = p.c;
        gctx.fillRect(p.x, p.y, p.r, p.r);
      }
      gctx.globalAlpha = 1;
    };

    let raf = 0;
    const start = performance.now();
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      eased.x += (target.x - eased.x) * 0.06;
      eased.y += (target.y - eased.y) * 0.06;
      drawWave(t);
      drawGrain(t);
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      target.x = e.clientX / w;
      target.y = e.clientY / h;
      target.active = true;
    };
    const leave = () => { target.active = false; };
    const visibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !still) raf = requestAnimationFrame(frame);
    };

    resize();
    if (still) {
      drawWave(0);
      drawGrain(0);
    } else {
      raf = requestAnimationFrame(frame);
    }
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", leave);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", leave);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  return (
    <div aria-hidden className="signin-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <canvas ref={waveRef} className="signin-wave absolute inset-0 h-full w-full" />
      <canvas ref={grainRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
