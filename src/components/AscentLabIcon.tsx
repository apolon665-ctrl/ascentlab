import type { SVGProps } from "react";

export interface AscentLabIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * AscentLab geometric A-peak icon (icon-only vector mark).
 * Two flat 60-degree shapes in Electric Violet (#7C3AED) and Bright Amethyst (#A855F7).
 */
export function AscentLabIcon({
  size = 28,
  className = "",
  ...rest
}: AscentLabIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      role="img"
      aria-label="AscentLab"
      className={`shrink-0 ${className}`}
      {...rest}
    >
      <polygon
        points="32,7.8 39.7,21.1 34.1,30.8 32,27.2 15.3,56.2 4,56.2"
        fill="#7C3AED"
      />
      <polygon
        points="41.6,24.5 60,56.2 48.8,56.2 37.6,36.9 32,46.5 35.2,46.5 40.8,56.2 23.2,56.2"
        fill="#A855F7"
      />
    </svg>
  );
}
