"use client";

import { registerPlugin } from "@capacitor/core";
import { isNative } from "./native";

type Bridge = {
  isWifi(): Promise<{ wifi: boolean }>;
  download(options: { url: string; name: string }): Promise<{ path: string }>;
  open(options: { name: string }): Promise<void>;
  prune(options: { days: number }): Promise<{ removed: number }>;
};

const Files = registerPlugin<Bridge>("PaperFiles");

const CELLULAR_KEY = "paper-cellular";

export function cellularAllowed() {
  try {
    return localStorage.getItem(CELLULAR_KEY) === "yes";
  } catch {
    return false;
  }
}

export function setCellularAllowed(allowed: boolean) {
  try {
    localStorage.setItem(CELLULAR_KEY, allowed ? "yes" : "no");
  } catch {
    /* setting is best-effort */
  }
}

export async function cachePapers(picks: { id: string; pdfUrl: string }[]) {
  if (!isNative() || picks.length === 0) return;
  try {
    const { wifi } = await Files.isWifi();
    if (!wifi && !cellularAllowed()) return;
    await Promise.allSettled(picks.map((pick) => Files.download({ url: pick.pdfUrl, name: pick.id })));
  } catch {
    /* offline PDFs are an enhancement, not a blocker */
  }
}

export async function openPaper(id: string, url: string) {
  if (!isNative()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    await Files.open({ name: id });
  } catch {
    const { wifi } = await Files.isWifi();
    if (!wifi && !cellularAllowed()) return;
    await Files.download({ url, name: id });
    await Files.open({ name: id });
  }
}

export async function prunePapers() {
  if (!isNative()) return;
  try {
    await Files.prune({ days: 14 });
  } catch {
    /* nothing to prune */
  }
}
