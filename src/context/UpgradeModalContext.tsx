"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  UpgradeToProModal,
  type UpgradeModalPayload,
} from "@/components/UpgradeToProModal";
import { ProWelcomeModal } from "@/components/ProWelcomeModal";

interface UpgradeModalContextValue {
  openUpgradeModal: (payload?: UpgradeModalPayload) => void;
  closeUpgradeModal: () => void;
}

const UpgradeModalContext = createContext<UpgradeModalContextValue | null>(
  null,
);

export function UpgradeModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [payload, setPayload] = useState<UpgradeModalPayload | null>(null);

  const openUpgradeModal = useCallback((nextPayload?: UpgradeModalPayload) => {
    setPayload(nextPayload ?? null);
    setIsOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const value = useMemo(
    () => ({ openUpgradeModal, closeUpgradeModal }),
    [closeUpgradeModal, openUpgradeModal],
  );

  return (
    <UpgradeModalContext.Provider value={value}>
      {children}
      <UpgradeToProModal
        isOpen={isOpen}
        payload={payload}
        onClose={closeUpgradeModal}
      />
      <ProWelcomeModal />
    </UpgradeModalContext.Provider>
  );
}

export function useUpgradeModal(): UpgradeModalContextValue {
  const ctx = useContext(UpgradeModalContext);
  if (!ctx) {
    throw new Error(
      "useUpgradeModal must be used within an UpgradeModalProvider.",
    );
  }
  return ctx;
}
