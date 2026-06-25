<script setup lang="ts">
import { nextTick, ref, watch, type ComponentPublicInstance } from "vue";
import type { EdgeDeployScriptStage } from "@/lib/edge-deploy";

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

const props = defineProps<{
  items: EdgeDeployStageProgressItem[];
  activeStageKey: EdgeDeployScriptStage | null;
}>();

const stagePillRefs = ref<HTMLElement[]>([]);

function setStagePillRef(element: Element | ComponentPublicInstance | null, index: number): void {
  const resolvedElement =
    element instanceof HTMLElement
      ? element
      : element && "$el" in element && element.$el instanceof HTMLElement
        ? element.$el
        : null;
  if (!(resolvedElement instanceof HTMLElement)) {
    delete stagePillRefs.value[index];
    return;
  }
  stagePillRefs.value[index] = resolvedElement;
}

function syncActiveStagePillIntoView(): void {
  const nextIndex = props.items.findIndex((item) => item.key === props.activeStageKey);
  const target = stagePillRefs.value[nextIndex];
  if (!target) {
    return;
  }
  target.scrollIntoView({
    behavior: "smooth",
    block: "nearest",
    inline: "center",
  });
}

watch(
  () => [props.activeStageKey, props.items.length],
  async () => {
    await nextTick();
    syncActiveStagePillIntoView();
  },
  { immediate: true },
);
</script>

<template>
  <div class="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 p-2">
    <ol
      class="flex snap-x snap-mandatory flex-nowrap gap-2 overflow-x-auto px-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
      <li
        v-for="(item, index) in items"
        :key="item.key"
        :ref="(element) => setStagePillRef(element, index)"
        class="snap-center"
      >
        <div
          class="flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-[11px] font-semibold transition-all duration-200"
          :class="[
            item.stripClass,
            item.key === activeStageKey
              ? 'min-w-[72vw] justify-between sm:min-w-[20rem] lg:min-w-[24rem]'
              : 'min-w-[5.75rem] justify-start',
          ]"
          :title="`${item.index}. ${item.label} — ${item.stateLabel}`"
        >
          <span class="inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-current/30 px-1 text-[10px]">
            {{ item.index }}
          </span>
          <span class="truncate">{{ item.label }}</span>
          <span
            v-if="item.key === activeStageKey"
            class="rounded-full border border-current/30 px-2 py-0.5 text-[10px] uppercase tracking-wide"
          >
            {{ item.stateLabel }}
          </span>
        </div>
      </li>
    </ol>
  </div>
</template>
