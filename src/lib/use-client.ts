import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** True after hydration. Lets components read localStorage during render without effects. */
export function useIsClient(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
