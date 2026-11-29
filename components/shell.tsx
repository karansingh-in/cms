"use client";

import FirstRun from "./first-run";
import { useData } from "./providers";
import TabBar from "./tabbar";

/** An account with no state document gets one choice before any screen opens. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const { hasState } = useData();
  if (!hasState) return <FirstRun />;

  return (
    <>
      <div className="mx-auto min-h-dvh w-full max-w-[520px] px-5 pb-32">{children}</div>
      <TabBar />
    </>
  );
}
