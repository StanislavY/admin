<script setup lang="ts">
import { computed } from "vue";
import type { TimelineEvent } from "@postamat/api-client";
import { formatDateTime } from "@/lib/format";
import { entityFieldLabel, localizedScalarLabel } from "@/lib/labels";
import { getTimelineFilmFrame } from "@/lib/timeline-film";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    events: TimelineEvent[];
    total?: number;
    currentEntry: number;
    loading?: boolean;
    emptyText?: string;
  }>(),
  {
    title: "Журнал изменений",
    total: undefined,
    loading: false,
    emptyText: "История изменений пока не накоплена.",
  },
);

const emit = defineEmits<{
  close: [];
  previous: [];
  next: [];
  openHelp: [];
}>();

const resolvedTotal = computed(() => props.total ?? props.events.length);
const currentFrame = computed(() => getTimelineFilmFrame(resolvedTotal.value, props.currentEntry));
const currentEvent = computed(() => {
  if (!currentFrame.value) {
    return null;
  }

  return props.events[currentFrame.value.currentIndex] ?? null;
});

function formatTimelineValue(value: string | null): string {
  if (value === null || value.length === 0) {
    return "—";
  }
  return localizedScalarLabel(value);
}
</script>

<template>
  <div
    v-if="props.open"
    class="ios-dialog-safe-bottom fixed inset-0 z-[59] overflow-y-auto bg-slate-950/55 p-3 sm:p-4"
    role="dialog"
    aria-modal="true"
    aria-labelledby="timeline-film-dialog-title"
    @click.self="emit('close')"
  >
    <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 id="timeline-film-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            {{ props.title }} ({{ resolvedTotal }})
          </h3>
          <p v-if="currentFrame" class="mt-1 text-sm text-slate-600">
            Запись {{ currentFrame.currentNumber }} из {{ currentFrame.total }}. По кнопке «Назад» доступно
            {{ currentFrame.backCount }}, по кнопке «Вперед» доступно {{ currentFrame.forwardCount }}.
          </p>
          <p v-else-if="props.loading" class="mt-1 text-sm text-slate-600">
            Готовим полную ленту событий для покадрового просмотра.
          </p>
          <p v-else class="mt-1 text-sm text-slate-600">
            Просмотр журнала по одной записи за раз.
          </p>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="emit('openHelp')"
          >
            Справка
          </button>
          <button
            type="button"
            class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
            aria-label="Закрыть журнал изменений"
            @click="emit('close')"
          >
            ×
          </button>
        </div>
      </div>

      <template v-if="currentEvent && currentFrame">
        <div
          v-if="props.loading"
          class="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
        >
          Догружаем полную ленту событий. Текущая запись уже доступна для просмотра.
        </div>

        <section class="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <p class="text-[11px] uppercase tracking-wide text-slate-500">Текущая запись</p>
            <p class="mt-1 text-lg font-bold text-slate-900">
              {{ currentFrame.currentNumber }} / {{ currentFrame.total }}
            </p>
            <p class="mt-1 text-xs text-slate-500">Нумерация идет от самой новой записи к более старым.</p>
          </article>

          <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <p class="text-[11px] uppercase tracking-wide text-slate-500">Назад</p>
            <p class="mt-1 text-lg font-bold text-slate-900">{{ currentFrame.backCount }}</p>
            <p class="mt-1 text-xs text-slate-500">Еще более старых записей.</p>
          </article>

          <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <p class="text-[11px] uppercase tracking-wide text-slate-500">Вперед</p>
            <p class="mt-1 text-lg font-bold text-slate-900">{{ currentFrame.forwardCount }}</p>
            <p class="mt-1 text-xs text-slate-500">Более новых записей.</p>
          </article>

          <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <p class="text-[11px] uppercase tracking-wide text-slate-500">Дата и время</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ formatDateTime(currentEvent.created_at) }}</p>
            <p class="mt-1 text-xs text-slate-500">{{ currentEvent.title }}</p>
          </article>
        </section>

        <section class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">ID события</p>
              <p class="mono mt-1 text-xs text-slate-700 break-all">{{ currentEvent.event_id }}</p>
            </div>

            <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">Тип события</p>
              <p class="mt-1 text-sm font-semibold text-slate-900">{{ localizedScalarLabel(currentEvent.event_type) }}</p>
            </div>

            <div v-if="currentEvent.actor_id" class="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">Кто изменил</p>
              <p class="mono mt-1 text-xs text-slate-700 break-all">{{ currentEvent.actor_id }}</p>
            </div>

            <div v-if="currentEvent.request_id" class="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">request_id</p>
              <p class="mono mt-1 text-xs text-slate-700 break-all">{{ currentEvent.request_id }}</p>
            </div>

            <div v-if="currentEvent.operation_id" class="rounded-lg border border-slate-200 bg-white px-3 py-2 sm:col-span-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">operation_id</p>
              <p class="mono mt-1 text-xs text-slate-700 break-all">{{ currentEvent.operation_id }}</p>
            </div>
          </div>
        </section>

        <article class="mt-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <h4 class="text-base font-semibold text-slate-900">{{ currentEvent.title }}</h4>
          <p v-if="currentEvent.details" class="mt-2 text-sm text-slate-700">{{ currentEvent.details }}</p>

          <div v-if="currentEvent.field_changes?.length" class="mt-3 space-y-2">
            <div
              v-for="change in currentEvent.field_changes"
              :key="`${currentEvent.event_id}-${change.field}`"
              class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
            >
              <p class="text-[11px] uppercase tracking-wide text-slate-500">{{ entityFieldLabel(change.field) }}</p>
              <div class="mt-1 grid gap-2 sm:grid-cols-2">
                <div class="rounded-md border border-slate-200 bg-white px-2 py-1.5">
                  <p class="text-[11px] uppercase tracking-wide text-slate-400">Было</p>
                  <p class="mt-0.5 break-all text-sm text-slate-700">{{ formatTimelineValue(change.old_value) }}</p>
                </div>
                <div class="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1.5">
                  <p class="text-[11px] uppercase tracking-wide text-emerald-700">Стало</p>
                  <p class="mt-0.5 break-all text-sm text-slate-900">{{ formatTimelineValue(change.new_value) }}</p>
                </div>
              </div>
            </div>
          </div>
        </article>
      </template>

      <div
        v-else-if="props.loading"
        class="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600"
      >
        Загружаем записи журнала...
      </div>

      <p
        v-else
        class="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500"
      >
        {{ props.emptyText }}
      </p>

      <div class="mt-4 flex flex-col gap-2 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p v-if="currentFrame" class="text-xs text-slate-500">
          Всего записей: {{ currentFrame.total }}. Назад: {{ currentFrame.backCount }}. Вперед: {{ currentFrame.forwardCount }}.
        </p>
        <p v-else class="text-xs text-slate-500">
          Всего записей: {{ resolvedTotal }}.
        </p>

        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
            :disabled="props.loading || !currentFrame?.canGoBack"
            @click="emit('previous')"
          >
            Назад ({{ currentFrame?.backCount ?? 0 }})
          </button>
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
            :disabled="props.loading || !currentFrame?.canGoForward"
            @click="emit('next')"
          >
            Вперед ({{ currentFrame?.forwardCount ?? 0 }})
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
