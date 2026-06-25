<script setup lang="ts">
import { computed } from "vue";

type KpiAccent = "brand" | "warning" | "critical";
type KpiIcon = "online" | "offline" | "open_cells" | "sync" | "incidents";

const props = withDefaults(
  defineProps<{
    title: string;
    value: string | number;
    hint: string;
    accent?: KpiAccent;
    icon?: KpiIcon;
  }>(),
  {
    accent: "brand",
    icon: "online",
  },
);

const iconPathsByName: Record<KpiIcon, readonly string[]> = {
  online: ["M4.8 12.4a10.4 10.4 0 0 1 14.4 0", "M7.75 15.2a6.2 6.2 0 0 1 8.5 0", "M10.7 18a2.05 2.05 0 0 1 2.6 0"],
  offline: ["M4.8 12.4a10.4 10.4 0 0 1 14.4 0", "M7.75 15.2a6.2 6.2 0 0 1 8.5 0", "M10.7 18a2.05 2.05 0 0 1 2.6 0", "M5 5l14 14"],
  open_cells: ["M4.5 4.5h15v15h-15z", "M4.5 10h15", "M10 4.5v15"],
  sync: ["M7 8h10", "M17 8l-2.25-2.25", "M17 8l-2.25 2.25", "M17 16H7", "M7 16l2.25-2.25", "M7 16l2.25 2.25"],
  incidents: ["M12 4.75L20 19H4z", "M12 9v5"],
};

const cardToneByAccent: Record<KpiAccent, string> = {
  brand: "border-teal-200/90",
  warning: "border-amber-200/90",
  critical: "border-rose-200/90",
};

const iconToneByAccent: Record<KpiAccent, string> = {
  brand: "text-teal-700 border-teal-200 bg-teal-50/80",
  warning: "text-amber-700 border-amber-200 bg-amber-50/80",
  critical: "text-rose-700 border-rose-200 bg-rose-50/80",
};

const iconPaths = computed(() => iconPathsByName[props.icon]);
const cardTone = computed(() => cardToneByAccent[props.accent]);
const markerTone = computed(() => iconToneByAccent[props.accent]);
const hasIncidentDot = computed(() => props.icon === "incidents");
</script>

<template>
  <article class="glass-panel page-enter rounded-xl p-2 min-[380px]:p-2.5 sm:p-3" :class="cardTone">
    <div class="flex items-center justify-between gap-1">
      <p class="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold leading-4 text-slate-600">
        <span class="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-lg border" :class="markerTone">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.65"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-3.5 w-3.5"
            aria-hidden="true"
          >
            <path v-for="path in iconPaths" :key="`${props.icon}-${path}`" :d="path" />
            <circle v-if="hasIncidentDot" cx="12" cy="16.1" r="0.95" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <span class="truncate">{{ props.title }}</span>
      </p>
      <p class="text-xl font-extrabold leading-none tracking-tight text-slate-900 min-[430px]:text-2xl">{{ props.value }}</p>
    </div>
    <p class="mt-0.5 hidden text-[10px] leading-3.5 text-slate-500 min-[470px]:block">{{ props.hint }}</p>
  </article>
</template>
