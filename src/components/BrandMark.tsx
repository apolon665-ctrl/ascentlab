"use client";

import { AscentLabIcon } from "./AscentLabIcon";

interface BrandMarkProps {
  size?: number;
  className?: string;
}

export function BrandMark({ size = 34, className = "" }: BrandMarkProps) {
  return <AscentLabIcon size={size} className={className} />;
}
