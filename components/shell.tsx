"use client";

import { usePathname } from "next/navigation";
import FirstRun from "./first-run";
import { useData } from "./providers";
import TabBar from "./tabbar";

/** An account with no state document gets one choice before any screen opens. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const { hasState } = useData();
  const pathname = usePathname();
  const isLogin = pathname.replace(/\/$/, "") === "/login";

  // The sign-in page is outside the app gate and has no tab bar or first-run.
  if (isLogin) return <div className="mx-auto w-full max-w-[520px] px-6">{children}</div>;

  if (!hasState)
    return (
      <div className="mx-auto w-full max-w-[520px] px-6">
        <FirstRun />
      </div>
    );

  return (
    <>
      <div className="mx-auto min-h-dvh w-full max-w-[520px] px-6 pb-36">{children}</div>
      <TabBar />
    </>
  );
}
