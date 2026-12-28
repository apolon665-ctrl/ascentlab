"use client";

import type { ReactNode } from "react";
import { LayoutGroup, MotionConfig } from "framer-motion";
import { SMOOTH_TRANSITION } from "./MotionPrimitives";

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={SMOOTH_TRANSITION}>
      <LayoutGroup id="ascentlab-app-shell">{children}</LayoutGroup>
    </MotionConfig>
  );
}
