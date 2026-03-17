import { useEffect, useMemo, useRef } from "react";

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const LightPillar = ({
  topColor = "#5227FF",
  bottomColor = "#FF9FFC",
  intensity = 1,
  rotationSpeed = 0.3,
  glowAmount = 0.002,
  pillarWidth = 3,
  pillarHeight = 0.4,
  noiseIntensity = 0.5,
  pillarRotation = 25,
  interactive = false,
  mixBlendMode = "screen",
  quality = "high",
}) => {
  const pillarRef = useRef(null);
  const wrapRef = useRef(null);

  const styles = useMemo(() => {
    const safeIntensity = clamp(intensity, 0.1, 3);
    const safeNoise = clamp(noiseIntensity, 0, 1);
    const safeGlow = clamp(glowAmount, 0, 0.03);
    const safeWidth = clamp(pillarWidth, 0.5, 8);
    const safeHeight = clamp(pillarHeight, 0.1, 1);
    const blur = quality === "high" ? 32 : quality === "medium" ? 24 : 18;

    return {
      "--lp-top": topColor,
      "--lp-bottom": bottomColor,
      "--lp-intensity": safeIntensity,
      "--lp-noise": safeNoise,
      "--lp-glow": `${safeGlow * 1800}px`,
      "--lp-width": `${safeWidth * 10}vw`,
      "--lp-height": `${safeHeight * 100}%`,
      "--lp-blur": `${blur}px`,
      "--lp-rotate": `${pillarRotation}deg`,
      "--lp-mix": mixBlendMode,
    };
  }, [
    topColor,
    bottomColor,
    intensity,
    noiseIntensity,
    glowAmount,
    pillarWidth,
    pillarHeight,
    pillarRotation,
    mixBlendMode,
    quality,
  ]);

  useEffect(() => {
    const pillar = pillarRef.current;
    if (!pillar) return undefined;

    let rafId = 0;
    let running = true;
    const start = performance.now();

    const tick = (now) => {
      if (!running) return;
      const seconds = (now - start) / 1000;
      const angle = pillarRotation + Math.sin(seconds * rotationSpeed) * 6;
      pillar.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
    };
  }, [rotationSpeed, pillarRotation]);

  useEffect(() => {
    if (!interactive) return undefined;
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    const onMove = (event) => {
      const rect = wrap.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      wrap.style.setProperty("--lp-mouse-x", `${x * 18}px`);
      wrap.style.setProperty("--lp-mouse-y", `${y * 18}px`);
    };

    const onLeave = () => {
      wrap.style.setProperty("--lp-mouse-x", "0px");
      wrap.style.setProperty("--lp-mouse-y", "0px");
    };

    wrap.addEventListener("mousemove", onMove);
    wrap.addEventListener("mouseleave", onLeave);
    return () => {
      wrap.removeEventListener("mousemove", onMove);
      wrap.removeEventListener("mouseleave", onLeave);
    };
  }, [interactive]);

  return (
    <div className="light-pillar-wrap" ref={wrapRef} style={styles}>
      <div className="light-pillar-core" ref={pillarRef} />
      <div className="light-pillar-bloom" />
      <div className="light-pillar-noise" />
    </div>
  );
};

export default LightPillar;
