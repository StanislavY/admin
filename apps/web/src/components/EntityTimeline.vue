<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { TimelineEvent } from "@postamat/api-client";
import { formatDateTime } from "@/lib/format";
import { entityFieldLabel, localizedScalarLabel } from "@/lib/labels";

const props = withDefaults(
  defineProps<{
    title?: string;
    events: TimelineEvent[];
    total?: number;
    previewCount?: number;
    emptyText?: string;
    loadingMore?: boolean;
  }>(),
  {
    title: "Журнал событий",
    total: undefined,
    previewCount: 3,
    emptyText: "История изменений пока не накоплена.",
    loadingMore: false,
  },
);

const emit = defineEmits<{
  showAll: [];
}>();

const isExpanded = ref(false);

const resolvedTotal = computed(() => props.total ?? props.events.length);
const hasOverflow = computed(() => resolvedTotal.value > props.previewCount);
const needsRemoteExpand = computed(() => props.events.length < resolvedTotal.value);
const displayedEvents = computed(() => (isExpanded.value ? props.events : props.events.slice(0, props.previewCount)));
const summaryText = computed(() => {
  if (resolvedTotal.value === 0) {
    return "Записей пока нет";
  }
  if (props.loadingMore) {
    return `Загружаем полный журнал: ${props.events.length} из ${resolvedTotal.value}`;
  }
  if (isExpanded.value || !hasOverflow.value) {
    return `Показаны все записи: ${displayedEvents.value.length}`;
  }
  return `Показаны последние ${displayedEvents.value.length} из ${resolvedTotal.value}`;
});

watch(
  () => [props.title, props.total, props.events[0]?.event_id ?? ""],
  () => {
    isExpanded.value = false;
  },
);

function toggleExpanded(): void {
  if (isExpanded.value) {
    isExpanded.value = false;
    return;
  }

  isExpanded.value = true;
  if (needsRemoteExpand.value) {
    emit("showAll");
  }
}

function formatTimelineValue(value: string | null): string {
  if (value === null || value.length === 0) {
    return "—";
  }
  return localizedScalarLabel(value);
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-2">
      <div>
        <h4 class="text-sm font-semibold text-slate-800">{{ props.title }} ({{ resolvedTotal }})</h4>
        <p class="mt-0.5 text-xs text-slate-500">{{ summaryText }}</p>
      </div>
      <button
        v-if="hasOverflow"
        type="button"
        class="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
        :disabled="props.loadingMore"
        @click="toggleExpanded"
      >
        {{ props.loadingMore ? "Загружаю..." : (isExpanded ? "Свернуть" : "Показать все") }}
      </button>
    </div>

    <div v-if="props.events.length > 0" class="mt-2 space-y-2">
    <article
      v-for="event in displayedEvents"
      :key="event.event_id"
      class="rounded-lg border border-slate-200 bg-white px-3 py-2"
    >
      <div class="flex items-center justify-between gap-2">
        <p class="text-sm font-semibold text-slate-900">{{ event.title }}</p>
        <p class="text-xs text-slate-500">{{ formatDateTime(event.created_at) }}</p>
      </div>
      <p class="mt-1 text-xs text-slate-500">{{ localizedScalarLabel(event.event_type) }}</p>
      <p v-if="event.actor_id" class="mt-1 text-xs text-slate-500">Автор: <span class="mono">{{ event.actor_id }}</span></p>
      <p v-if="event.details" class="mt-1 text-sm text-slate-700">{{ event.details }}</p>

      <div v-if="event.field_changes?.length" class="mt-2 space-y-2">
        <div
          v-for="change in event.field_changes"
          :key="`${event.event_id}-${change.field}`"
          class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
        >
          <p class="text-[11px] uppercase tracking-wide text-slate-500">{{ entityFieldLabel(change.field) }}</p>
          <div class="mt-1 grid gap-2 sm:grid-cols-2">
            <div class="rounded-md border border-slate-200 bg-white px-2 py-1.5">
              <p class="text-[11px] uppercase tracking-wide text-slate-400">Было</p>
              <p class="mt-0.5 text-sm text-slate-700 break-all">{{ formatTimelineValue(change.old_value) }}</p>
            </div>
            <div class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5">
              <p class="text-[11px] uppercase tracking-wide text-emerald-700">Стало</p>
              <p class="mt-0.5 text-sm text-slate-900 break-all">{{ formatTimelineValue(change.new_value) }}</p>
            </div>
          </div>
        </div>
      </div>

      <p v-if="event.request_id" class="mt-1 text-xs text-slate-500 mono">request_id: {{ event.request_id }}</p>
      <p v-if="event.operation_id" class="text-xs text-slate-500 mono">operation_id: {{ event.operation_id }}</p>
    </article>
    </div>

    <p v-else class="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-sm text-slate-500">
      {{ props.emptyText }}
    </p>
  </div>
</template>
