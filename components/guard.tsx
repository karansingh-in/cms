"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import Mark from "./mark";
import { useAuth, useData } from "./providers";

/**
 * The whole gate: not signed in goes to /login, and nothing renders until the
 * cached snapshot is in hand, so no screen ever draws a fake empty day.
 */
export default function Guard({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const { loading } = useData();
  const pathname = usePathname();
  const router = useRouter();
  const isLogin = pathname.replace(/\/$/, "") === "/login";

  useEffect(() => {
    if (!ready) return;
    if (!user && !isLogin) router.replace("/login");
    if (user && isLogin) router.replace("/");
  }, [ready, user, isLogin, router]);

  if (isLogin) return <>{children}</>;

  if (!ready || !user || loading) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Mark size={40} className="opacity-30" />
      </div>
    );
  }

  return <>{children}</>;
}
