<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    label?: string;
    compact?: boolean;
    rows?: number;
    class?: string;
  }>(),
  {
    label: "Загружаем данные...",
    compact: false,
    rows: 3,
    class: "",
  },
);

const skeletonRows = Array.from({ length: Math.max(1, props.rows) }, (_, index) => index);
</script>

<template>
  <section
    :class="compact ? ['flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600', props.class] : ['rounded-xl border border-slate-200 bg-white/85 p-3', props.class]"
    role="status"
    aria-live="polite"
  >
    <div class="inline-flex items-center gap-2">
      <span class="inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-teal-600" aria-hidden="true" />
      <span class="font-medium text-slate-700">{{ label }}</span>
    </div>

    <div v-if="!compact" class="mt-3 space-y-2">
      <div
        v-for="row in skeletonRows"
        :key="`section-load-row-${row}`"
        class="h-3 animate-pulse rounded bg-slate-200/85"
        :class="row === skeletonRows.length - 1 ? 'w-2/3' : 'w-full'"
      />
    </div>
  </section>
</template>
