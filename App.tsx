import { useEffect, useRef, useCallback } from 'react';

interface Point {
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
}

const STIFFNESS = 0.04;
const DAMPING = 0.94;
const MOUSE_RADIUS = 100;
const MOUSE_STRENGTH = 40;
const IDLE_AMPLITUDE = 0.4;
const IDLE_SPEED = 0.0005;
const PROPAGATION = 0.08;

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointsRef = useRef<Point[]>([]);
  const mouseRef = useRef({ x: -1000, y: -1000, pressed: false });
  const animationRef = useRef<number>();
  const lastTimeRef = useRef(0);
  const startTimeRef = useRef(Date.now());

  const initPoints = useCallback(() => {
    const points: Point[] = [];

    // Organic contour line - elegant curve suggesting a "3" shape
    // With subtle breast-like silhouette while remaining fully abstract
    const organicLine = [
      // Top start - gentle curve beginning
      { x: 0.44, y: 0.20 },
      { x: 0.41, y: 0.188 },
      { x: 0.37, y: 0.182 },
      { x: 0.33, y: 0.186 },
      { x: 0.29, y: 0.198 },
      { x: 0.26, y: 0.218 },
      { x: 0.24, y: 0.245 },
      { x: 0.235, y: 0.275 },
      { x: 0.242, y: 0.305 },
      { x: 0.265, y: 0.328 },
      { x: 0.30, y: 0.345 },
      { x: 0.34, y: 0.355 },
      { x: 0.38, y: 0.36 },
      { x: 0.41, y: 0.362 },

      // Middle connection - delicate pinch
      { x: 0.43, y: 0.364 },
      { x: 0.445, y: 0.37 },
      { x: 0.452, y: 0.38 },
      { x: 0.45, y: 0.392 },
      { x: 0.44, y: 0.405 },

      // Lower curve - fuller organic form
      { x: 0.42, y: 0.418 },
      { x: 0.385, y: 0.432 },
      { x: 0.35, y: 0.452 },
      { x: 0.32, y: 0.48 },
      { x: 0.30, y: 0.512 },
      { x: 0.295, y: 0.548 },
      { x: 0.305, y: 0.585 },
      { x: 0.33, y: 0.618 },
      { x: 0.37, y: 0.645 },
      { x: 0.42, y: 0.662 },
      { x: 0.48, y: 0.668 },
      { x: 0.54, y: 0.66 },
      { x: 0.58, y: 0.638 },
      { x: 0.605, y: 0.605 },
    ];

    organicLine.forEach(p => {
      points.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        baseX: p.x,
        baseY: p.y,
      });
    });

    pointsRef.current = points;
  }, []);

  const draw = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const size = Math.min(width, height) * 0.62;
    const offsetX = (width - size) / 2;
    const offsetY = (height - size) / 2;

    ctx.clearRect(0, 0, width, height);

    const points = pointsRef.current;
    if (points.length < 2) return;

    ctx.beginPath();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Start point
    const startX = points[0].x * size + offsetX;
    const startY = points[0].y * size + offsetY;
    ctx.moveTo(startX, startY);

    // Draw smooth bezier through all points
    for (let i = 1; i < points.length - 2; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2];

      const cp1x = p1.x * size + offsetX + (p2.x - p0.x) * size * 0.1;
      const cp1y = p1.y * size + offsetY + (p2.y - p0.y) * size * 0.1;
      const cp2x = p2.x * size + offsetX - (p3.x - p1.x) * size * 0.1;
      const cp2y = p2.y * size + offsetY - (p3.y - p1.y) * size * 0.1;
      const endX = p2.x * size + offsetX;
      const endY = p2.y * size + offsetY;

      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, endX, endY);
    }

    // Last two segments
    const n = points.length;
    const last1 = points[n - 2];
    const last0 = points[n - 3];
    const last = points[n - 1];

    const cp1x = last1.x * size + offsetX + (last.x - last0.x) * size * 0.1;
    const cp1y = last1.y * size + offsetY + (last.y - last0.y) * size * 0.1;
    ctx.quadraticCurveTo(cp1x, cp1y, last.x * size + offsetX, last.y * size + offsetY);

    ctx.stroke();
  }, []);

  const update = useCallback((width: number, height: number, deltaTime: number) => {
    const size = Math.min(width, height) * 0.62;
    const offsetX = (width - size) / 2;
    const offsetY = (height - size) / 2;
    const dt = Math.min(deltaTime / 16.67, 2.5);

    const mouse = mouseRef.current;
    const points = pointsRef.current;
    const elapsed = Date.now() - startTimeRef.current;

    points.forEach((point, i) => {
      const currentX = point.x * size + offsetX;
      const currentY = point.y * size + offsetY;

      // Wave propagation from neighbors
      let waveX = 0;
      let waveY = 0;

      if (i > 0) {
        waveX += (points[i - 1].vx - point.vx) * PROPAGATION;
        waveY += (points[i - 1].vy - point.vy) * PROPAGATION;
      }
      if (i < points.length - 1) {
        waveX += (points[i + 1].vx - point.vx) * PROPAGATION;
        waveY += (points[i + 1].vy - point.vy) * PROPAGATION;
      }

      // Mouse interaction - very localized and gentle
      const dx = currentX - mouse.x;
      const dy = currentY - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let fx = 0;
      let fy = 0;

      if (dist < MOUSE_RADIUS && dist > 0.5) {
        const falloff = 1 - (dist / MOUSE_RADIUS);
        const strength = falloff * falloff * MOUSE_STRENGTH * (mouse.pressed ? 1.5 : 1);
        fx = (dx / dist) * strength;
        fy = (dy / dist) * strength;
      }

      // Extremely subtle idle breathing
      const phase = elapsed * IDLE_SPEED + i * 0.25;
      const idleX = Math.sin(phase) * IDLE_AMPLITUDE;
      const idleY = Math.cos(phase * 0.6) * IDLE_AMPLITUDE * 0.4;

      // Soft spring back to rest
      const springX = (point.baseX - point.x) * STIFFNESS * size * dt;
      const springY = (point.baseY - point.y) * STIFFNESS * size * dt;

      // Accumulate forces
      const ax = springX + fx + idleX + waveX;
      const ay = springY + fy + idleY + waveY;

      point.vx = (point.vx + ax * dt) * DAMPING;
      point.vy = (point.vy + ay * dt) * DAMPING;

      point.x += point.vx / size;
      point.y += point.vy / size;
    });
  }, []);

  const animate = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const deltaTime = lastTimeRef.current ? timestamp - lastTimeRef.current : 16.67;
    lastTimeRef.current = timestamp;

    const width = canvas.width / (window.devicePixelRatio || 1);
    const height = canvas.height / (window.devicePixelRatio || 1);

    update(width, height, deltaTime);
    draw(ctx, width, height);

    animationRef.current = requestAnimationFrame(animate);
  }, [update, draw]);

  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.scale(dpr, dpr);
    }
  }, []);

  const handlePointerMove = useCallback((e: PointerEvent) => {
    mouseRef.current.x = e.clientX;
    mouseRef.current.y = e.clientY;
  }, []);

  const handlePointerDown = useCallback((e: PointerEvent) => {
    mouseRef.current.pressed = true;
    mouseRef.current.x = e.clientX;
    mouseRef.current.y = e.clientY;
  }, []);

  const handlePointerUp = useCallback(() => {
    mouseRef.current.pressed = false;
  }, []);

  const handlePointerLeave = useCallback(() => {
    mouseRef.current.x = -1000;
    mouseRef.current.y = -1000;
    mouseRef.current.pressed = false;
  }, []);

  useEffect(() => {
    initPoints();
    handleResize();

    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointerleave', handlePointerLeave);

    const preventTouch = (e: TouchEvent) => e.preventDefault();
    window.addEventListener('touchmove', preventTouch, { passive: false });

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('touchmove', preventTouch);

      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [initPoints, handleResize, animate, handlePointerMove, handlePointerDown, handlePointerUp, handlePointerLeave]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full touch-none cursor-default"
      style={{ background: '#ffffff' }}
    />
  );
}

export default App;
