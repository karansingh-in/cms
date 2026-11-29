"use client";

import { FirebaseMessaging } from "@capacitor-firebase/messaging";
import { doc, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { isNative } from "./native";

/** Registers this device with FCM and keeps its token current. */
export async function registerPush(uid: string): Promise<boolean> {
  if (!isNative()) return false;
  try {
    let permission = await FirebaseMessaging.checkPermissions();
    if (permission.receive !== "granted") permission = await FirebaseMessaging.requestPermissions();
    if (permission.receive !== "granted") return false;

    const { token } = await FirebaseMessaging.getToken();
    if (token) await saveToken(uid, token);
    return true;
  } catch {
    // Firebase is not configured for Android yet; the app itself still works.
    return false;
  }
}

function saveToken(uid: string, token: string) {
  return setDoc(doc(db, "users", uid, "devices", token), {
    platform: "android",
    updatedAt: new Date().toISOString(),
  });
}

export async function watchPushToken(uid: string) {
  if (!isNative()) return () => {};
  try {
    const handle = await FirebaseMessaging.addListener(
      "tokenChanged" as never,
      ((event: { token?: string }) => {
        if (event.token) saveToken(uid, event.token).catch(() => {});
      }) as never,
    );
    return () => handle.remove();
  } catch {
    return () => {};
  }
}
