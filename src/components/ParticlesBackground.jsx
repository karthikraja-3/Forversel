import { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "framer-motion";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const randomBetween = (min, max) => min + Math.random() * (max - min);

const toRgbString = (value) => {
  if (Array.isArray(value)) return value.join(",");
  if (typeof value === "string") return value.trim();
  return "255,255,255";
};

const createParticle = (width, height, options) => {
  const angle = Math.random() * Math.PI * 2;
  const baseSpeed = randomBetween(options.speedMin, options.speedMax);
  return {
    x: Math.random() * width,
    y: Math.random() * height,
    vx: Math.cos(angle) * baseSpeed,
    vy: Math.sin(angle) * baseSpeed,
    size: randomBetween(options.sizeMin, options.sizeMax),
    alpha: randomBetween(options.alphaMin, options.alphaMax),
    rotation: Math.random() * Math.PI * 2,
  };
};

const getTargetCount = (width, height, options) => {
  if (typeof options.targetCount === "number") return clamp(options.targetCount, options.minParticles, options.maxParticles);
  const area = width * height;
  const densityTarget = Math.round(area / options.densityArea);
  return clamp(densityTarget, options.minParticles, options.maxParticles);
};

const drawPolygon = (ctx, x, y, radius, sides, rotation) => {
  const safeSides = Math.max(3, Math.round(sides));
  const step = (Math.PI * 2) / safeSides;
  ctx.beginPath();
  for (let i = 0; i < safeSides; i += 1) {
    const a = rotation + i * step;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
};

const presets = {
  global: {
    targetCount: 300,
    minParticles: 160,
    maxParticles: 360,
    densityArea: 5200,
    sizeMin: 6,
    sizeMax: 16,
    alphaMin: 0.18,
    alphaMax: 0.55,
    speedMin: 0.18,
    speedMax: 0.75,
    lineDistance: 150,
    lineWidth: 1,
    particleColor: "0,0,0",
    lineColor: "244,99,0",
    shape: "polygon",
    polygonSides: 10,
    interaction: "repulse",
    repulseDistance: 200,
    repulseStrength: 0.35,
    clickPushCount: 4,
  },
  auth: {
    minParticles: 90,
    maxParticles: 220,
    densityArea: 6000,
    sizeMin: 1.2,
    sizeMax: 3.2,
    alphaMin: 0.35,
    alphaMax: 0.85,
    speedMin: 0.15,
    speedMax: 0.55,
    lineDistance: 150,
    lineWidth: 1,
    particleColor: "255,255,255",
    lineColor: "255,255,255",
    shape: "circle",
    polygonSides: 5,
    interaction: "grab",
    repulseDistance: 200,
    repulseStrength: 0.25,
    clickPushCount: 4,
  },
};

const ParticlesBackground = ({ className = "", preset = "auth" }) => {
  const canvasRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  const options = useMemo(() => presets[preset] || presets.auth, [preset]);

  useEffect(() => {
    if (prefersReducedMotion) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    const mouse = { x: 0, y: 0, active: false };
    let lastPointerAt = 0;
    let animationFrameId = 0;
    let particles = [];
    let width = 0;
    let height = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;

      const nextWidth = parent.clientWidth || window.innerWidth;
      const nextHeight = parent.clientHeight || window.innerHeight;
      width = nextWidth;
      height = nextHeight;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(nextWidth * dpr));
      canvas.height = Math.max(1, Math.floor(nextHeight * dpr));
      canvas.style.width = `${nextWidth}px`;
      canvas.style.height = `${nextHeight}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = getTargetCount(nextWidth, nextHeight, options);
      if (particles.length > targetCount) {
        particles = particles.slice(0, targetCount);
      } else {
        while (particles.length < targetCount) {
          particles.push(createParticle(nextWidth, nextHeight, options));
        }
      }
    };

    const wrap = (particle) => {
      if (particle.x < 0) particle.x += width;
      if (particle.x > width) particle.x -= width;
      if (particle.y < 0) particle.y += height;
      if (particle.y > height) particle.y -= height;
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      if (mouse.active && Date.now() - lastPointerAt > 1200) {
        mouse.active = false;
      }

      const linkDistance = options.lineDistance;
      const linkDistanceSq = linkDistance * linkDistance;
      const linkColor = toRgbString(options.lineColor);
      const particleColor = toRgbString(options.particleColor);

      const repulseDistanceSq = options.repulseDistance * options.repulseDistance;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (mouse.active && options.interaction === "repulse") {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 0.0001 && distSq < repulseDistanceSq) {
            const dist = Math.sqrt(distSq);
            const strength = (1 - dist / options.repulseDistance) * options.repulseStrength;
            p.vx += (dx / dist) * strength;
            p.vy += (dy / dist) * strength;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.99;
        p.vy *= 0.99;
        wrap(p);
      }

      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];

        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > linkDistanceSq) continue;

          const t = 1 - distSq / linkDistanceSq;
          const opacity = 0.18 + t * 0.22;
          ctx.strokeStyle = `rgba(${linkColor},${opacity})`;
          ctx.lineWidth = options.lineWidth;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      if (mouse.active && options.interaction === "grab") {
        const grabDistance = 140;
        const grabDistanceSq = grabDistance * grabDistance;
        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > grabDistanceSq) continue;

          const t = 1 - distSq / grabDistanceSq;
          ctx.strokeStyle = `rgba(${linkColor},${0.25 + t * 0.55})`;
          ctx.lineWidth = options.lineWidth;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }
      }

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        ctx.fillStyle = `rgba(${particleColor},${p.alpha})`;
        if (options.shape === "polygon") {
          drawPolygon(ctx, p.x, p.y, p.size, options.polygonSides, p.rotation);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      animationFrameId = window.requestAnimationFrame(draw);
    };

    resize();
    animationFrameId = window.requestAnimationFrame(draw);

    const getPoint = (event) => {
      const parentEl = canvas.parentElement;
      if (!parentEl) return { x: 0, y: 0 };
      const rect = parentEl.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    };

    const onPointerMove = (event) => {
      const point = getPoint(event);
      mouse.x = point.x;
      mouse.y = point.y;
      mouse.active = true;
      lastPointerAt = Date.now();
    };

    const onPointerDown = (event) => {
      const point = getPoint(event);
      mouse.x = point.x;
      mouse.y = point.y;
      mouse.active = true;
      lastPointerAt = Date.now();

      for (let i = 0; i < options.clickPushCount; i += 1) {
        const p = createParticle(width, height, options);
        p.x = point.x;
        p.y = point.y;
        particles.push(p);
      }

      if (particles.length > options.maxParticles) {
        particles = particles.slice(particles.length - options.maxParticles);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("resize", resize, { passive: true });

    const ro = canvas.parentElement ? new ResizeObserver(resize) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", resize);
      if (ro) ro.disconnect();
    };
  }, [options, prefersReducedMotion]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};

export default ParticlesBackground;
