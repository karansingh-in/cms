"use client";

import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { isNative } from "./native";

const STYLE = { light: ImpactStyle.Light, medium: ImpactStyle.Medium, heavy: ImpactStyle.Heavy };

/** No-ops in the browser; on the phone every meaningful action gets a click. */
export async function tap(style: keyof typeof STYLE = "light") {
  if (!isNative()) return;
  try {
    await Haptics.impact({ style: STYLE[style] });
  } catch {
    /* haptics are a bonus */
  }
}

export async function confirmed() {
  if (!isNative()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    /* haptics are a bonus */
  }
}
