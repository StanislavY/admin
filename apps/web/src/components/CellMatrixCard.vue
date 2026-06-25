<script setup lang="ts">
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { CellListItem, CellStatus, DoorState } from "@postamat/api-client";
import { formatDateTime } from "@/lib/format";
import { cellStatusTone, doorStateTone, toneClass } from "@/lib/status";

const props = defineProps<{
  cell: CellListItem;
  interactionMode?: "navigate" | "emit";
}>();
const emit = defineEmits<{
  (event: "select", cell: CellListItem): void;
}>();

const statusLabels: Record<CellStatus, string> = {
  empty: "Пусто",
  ready: "Готова",
  reserved: "Резерв",
  dispensed: "Выдана",
  mismatch: "Сбой",
  blocked: "Блок",
};

const statusShortLabels: Record<CellStatus, string> = {
  empty: "Пуст.",
  ready: "Гот.",
  reserved: "Рез.",
  dispensed: "Выд.",
  mismatch: "Сбой",
  blocked: "Блок",
};

const doorLabels: Record<DoorState, string> = {
  open: "Открыта",
  closed: "Закрыта",
};

const doorShortLabels: Record<DoorState, string> = {
  open: "Откр.",
  closed: "Закр.",
};

function statusIconPaths(status: CellStatus): readonly string[] {
  switch (status) {
    case "ready":
      return ["M4.75 12a7.25 7.25 0 1 0 14.5 0a7.25 7.25 0 1 0-14.5 0", "M8.9 12.1l2.1 2.1 4.1-4.1"];
    case "reserved":
      return ["M12 7v5l3 2", "M21 12a9 9 0 1 1-9-9"];
    case "dispensed":
      return ["M4.75 12a7.25 7.25 0 1 0 14.5 0a7.25 7.25 0 1 0-14.5 0", "M8.5 12h7", "M12.5 9l3 3-3 3"];
    case "empty":
      return ["M4.5 4.5h15v15h-15z", "M4.5 10h15", "M10 4.5v15"];
    case "mismatch":
    case "blocked":
      return ["M12 4.75L20 19H4z", "M12 9v4"];
    default:
      return ["M12 4.75L20 19H4z", "M12 9v4"];
  }
}

function doorIconPaths(state: DoorState): readonly string[] {
  if (state === "open") {
    return ["M5 4.5h8v15H5z", "M13 7.5h6v9h-6", "M14.75 12h.01"];
  }
  return ["M5 4.5h14v15H5z", "M9 4.5v15", "M9.75 12h.01"];
}

const statusToneClass = computed(() => toneClass(cellStatusTone(props.cell.status)));
const doorToneClass = computed(() => toneClass(doorStateTone(props.cell.door_state)));
const statusTooltip = computed(() => `Статус ячейки: ${statusLabels[props.cell.status]}`);
const doorTooltip = computed(() => `Статус дверцы: ${doorLabels[props.cell.door_state]}`);
const contentLabel = computed(() => props.cell.actual_product?.name?.trim() ?? "");
const showContent = computed(() => contentLabel.value.length > 0);
const hasDetails = computed(() => showContent.value || Boolean(props.cell.expected_product));
const resolvedInteractionMode = computed(() => props.interactionMode ?? "navigate");
const rootComponent = computed(() => (resolvedInteractionMode.value === "emit" ? "button" : RouterLink));
const rootProps = computed(() =>
  resolvedInteractionMode.value === "emit"
    ? { type: "button" as const }
    : { to: { name: "entity", params: { entityType: "cell", entityId: props.cell.cell_id } } },
);

const cardClass = computed(() => ({
  "border-emerald-200 bg-emerald-50": props.cell.status === "ready" || props.cell.status === "dispensed",
  "border-amber-200 bg-amber-50": props.cell.status === "reserved",
  "border-rose-200 bg-rose-50": props.cell.status === "mismatch" || props.cell.status === "blocked",
  "border-slate-200 bg-slate-50": props.cell.status === "empty",
  "ring-2 ring-amber-400": props.cell.door_state === "open",
}));

function handleCardClick(): void {
  if (resolvedInteractionMode.value === "emit") {
    emit("select", props.cell);
  }
}
</script>

<template>
  <component
    :is="rootComponent"
    v-bind="rootProps"
    :data-testid="`cell-matrix-card-${cell.cell_id}`"
    class="rounded-xl border p-2.5 text-sm transition hover:scale-[1.01]"
    :class="cardClass"
    @click="handleCardClick"
  >
    <div class="flex items-center justify-between gap-1.5">
      <p class="font-bold leading-none text-slate-900">#{{ cell.cell_number }}</p>

      <span class="group relative">
        <span
          tabindex="0"
          class="inline-flex min-w-0 items-center gap-1 rounded-full border px-1 py-0.5 text-[9px] font-semibold leading-3 min-[430px]:px-1.5 min-[430px]:text-[10px]"
          :class="statusToneClass"
          :aria-label="statusTooltip"
          :title="statusTooltip"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.65"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-3 w-3 shrink-0"
            aria-hidden="true"
          >
            <path v-for="path in statusIconPaths(cell.status)" :key="`${cell.cell_id}-status-${path}`" :d="path" />
            <circle v-if="cell.status === 'mismatch' || cell.status === 'blocked'" cx="12" cy="16.1" r="0.95" fill="currentColor" stroke="none" />
          </svg>
          <span class="min-[430px]:hidden">{{ statusShortLabels[cell.status] }}</span>
          <span class="hidden min-[430px]:inline whitespace-nowrap">{{ statusLabels[cell.status] }}</span>
        </span>
        <span
          role="tooltip"
          class="pointer-events-none absolute -top-1 right-0 z-20 hidden -translate-y-full whitespace-nowrap rounded-md bg-slate-900 px-1.5 py-1 text-[10px] font-semibold leading-none text-white shadow-md group-hover:block group-focus-within:block"
        >
          {{ statusTooltip }}
        </span>
      </span>
    </div>

    <div class="mt-1 flex justify-end">
      <span class="group relative">
        <span
          tabindex="0"
          class="inline-flex min-w-0 items-center gap-1 rounded-full border px-1 py-0.5 text-[9px] font-semibold leading-3 min-[430px]:px-1.5 min-[430px]:text-[10px]"
          :class="doorToneClass"
          :aria-label="doorTooltip"
          :title="doorTooltip"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.65"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-3 w-3 shrink-0"
            aria-hidden="true"
          >
            <path v-for="path in doorIconPaths(cell.door_state)" :key="`${cell.cell_id}-door-${path}`" :d="path" />
          </svg>
          <span class="min-[430px]:hidden">{{ doorShortLabels[cell.door_state] }}</span>
          <span class="hidden min-[430px]:inline whitespace-nowrap">{{ doorLabels[cell.door_state] }}</span>
        </span>
        <span
          role="tooltip"
          class="pointer-events-none absolute -top-1 right-0 z-20 hidden -translate-y-full whitespace-nowrap rounded-md bg-slate-900 px-1.5 py-1 text-[10px] font-semibold leading-none text-white shadow-md group-hover:block group-focus-within:block"
        >
          {{ doorTooltip }}
        </span>
      </span>
    </div>

    <div v-if="hasDetails" class="mt-1.5 space-y-1">
      <p v-if="showContent" class="flex min-w-0 items-center gap-1 text-[10px] leading-3.5 text-slate-600">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.65"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3.5 w-3.5 shrink-0 text-slate-500"
          aria-hidden="true"
        >
          <path d="M12 4l8 4.5v9L12 22l-8-4.5v-9z" />
          <path d="M12 4v18" />
          <path d="M20 8.5l-8 4.5-8-4.5" />
        </svg>
        <span class="sr-only">В ячейке:</span>
        <span class="min-w-0 truncate rounded-md border border-slate-200 bg-white/85 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800">
          {{ contentLabel }}
        </span>
      </p>

      <p v-if="cell.expected_product" class="flex min-w-0 items-center gap-1 text-[10px] leading-3.5 text-slate-600">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.65"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3.5 w-3.5 shrink-0 text-amber-700"
          aria-hidden="true"
        >
          <path d="M12 4v4" />
          <path d="M12 16v4" />
          <path d="M4 12h4" />
          <path d="M16 12h4" />
          <circle cx="12" cy="12" r="3.5" />
        </svg>
        <span class="min-w-0 truncate">
          <span class="text-slate-500">Ожидается:</span>
          {{ cell.expected_product.name }}
        </span>
      </p>
    </div>

    <p class="text-[10px] text-slate-500" :class="hasDetails ? 'mt-1.5' : 'mt-2'">{{ formatDateTime(cell.updated_at) }}</p>
  </component>
</template>
