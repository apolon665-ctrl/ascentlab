"use client";

import type { ReactNode } from "react";
import { AppearanceProvider } from "@/context/AppearanceContext";
import { ToastProvider } from "@/context/ToastContext";
import { AuthProvider } from "@/context/AuthContext";
import { UpgradeModalProvider } from "@/context/UpgradeModalContext";
import { MotionProvider } from "@/components/motion/MotionProvider";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <AppearanceProvider>
        <ToastProvider>
          <AuthProvider>
            <UpgradeModalProvider>{children}</UpgradeModalProvider>
          </AuthProvider>
        </ToastProvider>
      </AppearanceProvider>
    </MotionProvider>
  );
}
