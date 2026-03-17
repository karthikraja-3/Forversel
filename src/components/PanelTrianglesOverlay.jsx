import { useMemo } from "react";
import { useReducedMotion } from "framer-motion";

const palette = [
  "hsl(320,100%,70%)",
  "hsl(240,100%,70%)",
  "hsl(160,100%,70%)",
  "hsl(80,100%,70%)",
];

const makeLayout = (count) => {
  const layouts = [];
  for (let i = 0; i < count; i += 1) {
    const left = (i * 23) % 100;
    const top = (i * 17 + 13) % 100;
    const scale = 0.75 + ((i * 11) % 30) / 100;
    const rotation = ((i * 37) % 360) - 180;
    const opacity = 0.18 + ((i * 9) % 25) / 100;
    layouts.push({ left: `${left}%`, top: `${top}%`, scale, rotation, opacity });
  }
  return layouts;
};

const PanelTrianglesOverlay = ({ className = "", count = 10 }) => {
  const prefersReducedMotion = useReducedMotion();
  const shapes = useMemo(() => makeLayout(count), [count]);

  if (prefersReducedMotion) return null;

  return (
    <div className={`panel-triangles-overlay ${className}`.trim()} aria-hidden="true">
      {shapes.map((shape, index) => (
        <svg
          key={index}
          className="panel-triangles-shape"
          viewBox="0 0 100 115"
          preserveAspectRatio="xMidYMin slice"
          style={{
            left: shape.left,
            top: shape.top,
            opacity: shape.opacity,
            transform: `translate(-50%, -50%) rotate(${shape.rotation}deg) scale(${shape.scale})`,
          }}
        >
          {palette.map((stroke, strokeIndex) => (
            <polygon
              // eslint-disable-next-line react/no-array-index-key
              key={strokeIndex}
              points=""
              fill="none"
              stroke={stroke}
              strokeWidth="3"
            >
              <animate
                attributeName="points"
                repeatCount="indefinite"
                dur="4s"
                begin={`${strokeIndex}s`}
                from="50 57.5, 50 57.5, 50 57.5"
                to="50 -75, 175 126, -75 126"
              />
            </polygon>
          ))}
        </svg>
      ))}
    </div>
  );
};

export default PanelTrianglesOverlay;

