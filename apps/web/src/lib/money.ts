"use client";

import { formatMoney } from "@livepro/core";
import { useCallback } from "react";
import { useWorkspace } from "@/components/workspace-context";

/** Formats minor units in the workspace's currency. */
export function useMoney(): (minor: number) => string {
  const { currency } = useWorkspace();
  return useCallback((minor: number) => formatMoney(minor, currency || "GBP"), [currency]);
}

/** Minor units → the plain number a money input shows ("1250.5" for 125050). */
export const moneyInput = (minor: number | null | undefined) => (minor == null ? "" : String(minor / 100));
