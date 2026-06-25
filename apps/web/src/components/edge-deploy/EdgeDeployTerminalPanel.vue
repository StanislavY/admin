<script setup lang="ts">
import { ref } from "vue";
import type { EdgeDeploySessionResponse } from "@postamat/api-client";
import type { BadgeTone } from "@/lib/status";
import type { EdgeDeployScriptStage } from "@/lib/edge-deploy";
import StatusBadge from "@/components/StatusBadge.vue";
import EdgeDeployStageRail from "./EdgeDeployStageRail.vue";

type EdgeDeployStageProgressState = "pending" | "running" | "done" | "failed";

interface EdgeDeployStageProgressItem {
  index: number;
  key: EdgeDeployScriptStage;
  label: string;
  description: string;
  state: EdgeDeployStageProgressState;
  stateLabel: string;
  stripClass: string;
}

defineProps<{
  sessionBadgeLabel: string;
  sessionBadgeTone: BadgeTone;
  operationLabel: string;
  hasVerifiedBuild: boolean;
  compactVerifiedBuildLabel: string;
  sshStatusBadgeLabel: string;
  sshStatusBadgeTone: BadgeTone;
  websocketState: "disconnected" | "connecting" | "connected";
  runtimeCleaned: boolean;
  canCopyTerminalBuffer: boolean;
  message: string;
  stageProgressItems: EdgeDeployStageProgressItem[];
  activeStageKey: EdgeDeployScriptStage | null;
  warning: EdgeDeploySessionResponse["warning"];
  terminalCopyFeedback: string;
}>();

defineEmits<{
  copySelection: [];
  copyBuffer: [];
}>();

const terminalPanelRef = ref<HTMLElement | null>(null);
const terminalContainerRef = ref<HTMLDivElement | null>(null);

function getTerminalContainer(): HTMLDivElement | null {
  return terminalContainerRef.value;
}

function scrollIntoView(): void {
  terminalPanelRef.value?.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

defineExpose({
  getTerminalContainer,
  scrollIntoView,
});
</script>

<template>
  <section
    ref="terminalPanelRef"
    class="flex min-h-[30rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 p-3 text-slate-100 sm:h-[28rem] sm:min-h-0 lg:h-[clamp(28rem,62vh,48rem)]"
  >
    <div class="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3 sm:items-center">
      <div class="flex min-w-0 flex-wrap items-center gap-2">
        <StatusBadge :label="sessionBadgeLabel" :tone="sessionBadgeTone" />
        <span class="rounded-full border border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-300">
          {{ operationLabel }}
        </span>
        <span
          class="rounded-full border px-2 py-1 text-[11px] font-semibold"
          :class="hasVerifiedBuild ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200' : 'border-slate-700 text-slate-400'"
        >
          {{ compactVerifiedBuildLabel }}
        </span>
        <StatusBadge :label="sshStatusBadgeLabel" :tone="sshStatusBadgeTone" />
        <span class="rounded-full border border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-300">
          WS: {{ websocketState }}
        </span>
        <span
          v-if="runtimeCleaned"
          class="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-200"
        >
          Runtime cleaned
        </span>
      </div>
      <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
        <button
          type="button"
          class="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          @click="$emit('copySelection')"
        >
          Скопировать выделение
        </button>
        <button
          type="button"
          class="shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white disabled:cursor-not-allowed disabled:border-slate-800 disabled:text-slate-500"
          :disabled="!canCopyTerminalBuffer"
          @click="$emit('copyBuffer')"
        >
          Скопировать весь лог
        </button>
      </div>
    </div>

    <div class="mt-2 flex flex-wrap items-center gap-2 text-xs">
      <p class="min-w-0 flex-1 text-slate-400">
        {{ message }}
      </p>
    </div>

    <EdgeDeployStageRail :items="stageProgressItems" :active-stage-key="activeStageKey" />

    <div
      v-if="warning"
      class="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100"
    >
      <p class="font-semibold">{{ warning.title }}</p>
      <p class="mt-1">{{ warning.message }}</p>
      <p class="mt-1 text-amber-200/90">{{ warning.next_action }}</p>
    </div>

    <p v-if="terminalCopyFeedback" class="mt-2 text-xs font-semibold text-teal-300">
      {{ terminalCopyFeedback }}
    </p>

    <div class="mt-3 flex h-[clamp(13rem,42vh,20rem)] min-h-0 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-2 sm:h-auto sm:min-h-[16rem] sm:flex-1">
      <div ref="terminalContainerRef" class="h-full min-h-0 w-full overflow-hidden" />
    </div>
  </section>
</template>
