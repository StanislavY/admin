<script setup lang="ts">
import { computed } from "vue";
import { toneClass, type BadgeTone } from "@/lib/status";

const props = withDefaults(
  defineProps<{
    label: string;
    tone?: BadgeTone;
  }>(),
  {
    tone: "neutral",
  },
);

const klass = computed(() => toneClass(props.tone));
</script>

<template>
  <span
    class="inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4"
    :class="klass"
  >
    {{ label }}
  </span>
</template>
