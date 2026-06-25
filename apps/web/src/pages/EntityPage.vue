<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import type { EntityCardResponse } from "@postamat/api-client";
import { adminApi } from "@/app/admin-api";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import EntityTimeline from "@/components/EntityTimeline.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useValidationDialog } from "@/composables/useValidationDialog";
import { entityFieldLabel, entityTypeLabel, localizedScalarLabel } from "@/lib/labels";

const props = defineProps<{
  entityType: string;
  entityId: string;
}>();

const { state } = useSession();
const cardState = useAsyncState<EntityCardResponse>();
const commentText = ref("");
const actionError = ref("");
const savingComment = ref(false);
const runningManualOpen = ref(false);
const timelineMode = ref<"preview" | "all">("preview");
const timelineLoadingAll = ref(false);
const commentInputRef = ref<HTMLTextAreaElement | null>(null);
const entityValidation = useValidationDialog<"comment">({
  defaultTitle: "Не удалось сохранить комментарий",
  defaultIntro: "Заполните обязательное поле перед сохранением комментария:",
});
const isEntityValidationDialogOpen = entityValidation.isOpen;
const entityValidationDialogTitle = entityValidation.title;
const entityValidationDialogIntro = entityValidation.intro;
const entityValidationMessages = entityValidation.messages;

function resetTimelineState(): void {
  timelineMode.value = "preview";
  timelineLoadingAll.value = false;
}

async function loadCard(mode: "preview" | "all" = timelineMode.value): Promise<void> {
  timelineMode.value = mode;
  await cardState.run(() => adminApi.getEntityCard(props.entityType, props.entityId, { timeline_mode: mode }));
}

async function showAllTimeline(): Promise<void> {
  if (timelineMode.value === "all" || timelineLoadingAll.value) {
    return;
  }

  timelineLoadingAll.value = true;
  try {
    await loadCard("all");
  } finally {
    timelineLoadingAll.value = false;
  }
}

onMounted(() => {
  void loadCard();
});

useGlobalRefresh(() => loadCard());

watch(
  () => [props.entityType, props.entityId],
  () => {
    resetTimelineState();
    void loadCard();
  },
);

async function submitComment(): Promise<void> {
  if (commentText.value.trim().length === 0) {
    entityValidation.open([{ field: "comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }]);
    return;
  }

  savingComment.value = true;
  actionError.value = "";
  entityValidation.reset();

  try {
    await adminApi.addComment({
      entity_type: props.entityType,
      entity_id: props.entityId,
      comment_text: commentText.value.trim(),
    });
    commentText.value = "";
    await loadCard();
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : "Не удалось сохранить комментарий";
  } finally {
    savingComment.value = false;
  }
}

async function closeEntityValidationDialog(): Promise<void> {
  await entityValidation.close(() => commentInputRef.value);
}

async function manualOpenCell(): Promise<void> {
  if (!(state.role === "admin" && props.entityType === "cell")) {
    return;
  }

  const reason = window.prompt("Причина ручного открытия", "Сервисная проверка механики");
  if (!reason || reason.trim().length === 0) {
    return;
  }

  runningManualOpen.value = true;
  actionError.value = "";

  try {
    await adminApi.manualOpenCell(props.entityId, reason.trim());
    await loadCard();
  } catch (error) {
    actionError.value = error instanceof Error ? error.message : "Не удалось выполнить ручное открытие";
  } finally {
    runningManualOpen.value = false;
  }
}

const card = computed(() => cardState.data.value?.card ?? null);
const entityLabel = computed(() => entityTypeLabel(props.entityType));
const fieldEntries = computed(() => {
  if (!card.value) {
    return [];
  }

  return Object.entries(card.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
</script>

<template>
  <AppShell>
    <PageHeader
      :title="`AD-06 · Карточка ${entityLabel}`"
      subtitle="Детали объекта, лента событий и управляемые действия"
    >
      <template #actions>
        <button
          v-if="state.role === 'admin' && props.entityType === 'cell'"
          type="button"
          class="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 active:translate-y-px active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="runningManualOpen"
          @click="manualOpenCell"
        >
          {{ runningManualOpen ? "Выполняю..." : "Ручное открытие" }}
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="cardState.error.value" :message="cardState.error.value" />
    <ErrorBanner v-if="actionError" :message="actionError" />

    <LoadingBlock v-if="cardState.loading.value && !card" />

    <template v-else-if="card">
      <section class="glass-panel p-4">
        <h2 class="text-xl font-extrabold text-slate-900">{{ card.title }}</h2>
        <p class="mt-1 text-sm text-slate-600">{{ card.subtitle }}</p>

        <dl class="mt-4 grid gap-3 md:grid-cols-2">
          <div
            v-for="entry in fieldEntries"
            :key="entry.key"
            class="rounded-xl border border-slate-200 bg-white px-3 py-2"
          >
            <dt class="text-xs uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
            <dd class="mt-1 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
          </div>
        </dl>
      </section>

      <section class="glass-panel mt-4 p-4">
        <EntityTimeline
          title="Журнал событий"
          :events="card.timeline"
          :total="card.timeline_total"
          :loading-more="timelineLoadingAll"
          @show-all="showAllTimeline"
        />
      </section>

      <section class="glass-panel mt-4 p-4">
        <h2 class="text-sm font-semibold text-slate-800">Комментарий оператора</h2>
        <div class="mt-3 flex flex-col gap-2 sm:flex-row">
          <textarea
            ref="commentInputRef"
            v-model="commentText"
            rows="3"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="Добавьте комментарий к объекту"
          />
          <button
            type="button"
            class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
            :disabled="savingComment"
            @click="submitComment"
          >
            {{ savingComment ? "Сохраняю..." : "Сохранить" }}
          </button>
        </div>
      </section>
    </template>

    <ValidationIssuesDialog
      :open="isEntityValidationDialogOpen"
      :title="entityValidationDialogTitle"
      :intro="entityValidationDialogIntro"
      :issues="entityValidationMessages"
      @close="closeEntityValidationDialog"
    />
  </AppShell>
</template>
