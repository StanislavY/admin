import { ref } from "vue";

export function useAsyncState<TData>() {
  const data = ref<TData | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const hasSettledOnce = ref(false);

  async function run(loader: () => Promise<TData>): Promise<void> {
    loading.value = true;
    error.value = null;

    try {
      data.value = await loader();
    } catch (err) {
      error.value = err instanceof Error ? err.message : "Не удалось загрузить данные";
    } finally {
      loading.value = false;
      hasSettledOnce.value = true;
    }
  }

  function reset(): void {
    data.value = null;
    loading.value = false;
    error.value = null;
    hasSettledOnce.value = false;
  }

  return {
    data,
    loading,
    error,
    hasSettledOnce,
    run,
    reset,
  };
}
