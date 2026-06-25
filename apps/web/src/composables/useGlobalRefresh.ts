import { onBeforeUnmount, onMounted } from "vue";

export type GlobalRefreshReason = "manual" | "auto";

export type GlobalRefreshPayload = {
  reason: GlobalRefreshReason;
  triggeredAt: number;
};

type GlobalRefreshListener = (payload: GlobalRefreshPayload) => void | Promise<void>;

const listeners = new Set<GlobalRefreshListener>();

export function useGlobalRefresh(listener: GlobalRefreshListener): void {
  onMounted(() => {
    listeners.add(listener);
  });

  onBeforeUnmount(() => {
    listeners.delete(listener);
  });
}

export async function triggerGlobalRefresh(reason: GlobalRefreshReason = "manual"): Promise<void> {
  const payload: GlobalRefreshPayload = {
    reason,
    triggeredAt: Date.now(),
  };

  const pending = [...listeners].map((listener) => Promise.resolve(listener(payload)));
  await Promise.allSettled(pending);
}
