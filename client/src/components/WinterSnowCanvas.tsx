import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  glow: boolean;
}

export function WinterSnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    // Rich multi-layered antigravity winter snow & ice-dust particles
    const count = 185;
    const particles: Particle[] = Array.from({ length: count }, (_, idx) => {
      const isForeground = idx % 5 === 0;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: isForeground ? Math.random() * 1.4 + 1.2 : Math.random() * 1.1 + 0.4,
        vy: isForeground ? -(Math.random() * 0.38 + 0.16) : -(Math.random() * 0.2 + 0.05),
        vx: (Math.random() - 0.5) * (isForeground ? 0.28 : 0.14),
        alpha: isForeground ? Math.random() * 0.45 + 0.3 : Math.random() * 0.35 + 0.12,
        twinkleSpeed: Math.random() * 0.025 + 0.006,
        phase: Math.random() * Math.PI * 2,
        glow: isForeground,
      };
    });

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx + Math.sin(p.phase) * 0.1;
        p.phase += p.twinkleSpeed;

        if (p.y < -12) {
          p.y = height + 12;
          p.x = Math.random() * width;
        }
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;

        const opacity = p.alpha * (0.6 + 0.4 * Math.sin(p.phase));

        if (p.glow) {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
          grad.addColorStop(0, `rgba(240, 249, 255, ${opacity.toFixed(3)})`);
          grad.addColorStop(0.5, `rgba(186, 230, 253, ${(opacity * 0.35).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
          ctx.fillStyle = grad;
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(226, 242, 254, ${opacity.toFixed(3)})`;
          ctx.fill();
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      aria-hidden="true"
    />
  );
}
