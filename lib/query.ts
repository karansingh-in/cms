"use client";

import { useSearchParams } from "next/navigation";

/** Query parameters instead of segments: a static export cannot pre-render ids
 *  that live in Firestore. Always used inside a Suspense boundary. */
export function useQuery(): Record<string, string> {
  const params = useSearchParams();
  return Object.fromEntries(params.entries());
}
