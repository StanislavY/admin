<script setup lang="ts">
defineProps<{
  title: string;
  subtitle: string;
}>();
</script>

<template>
  <header class="mb-3 flex flex-wrap items-start justify-between gap-2">
    <div>
      <h1 class="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl md:text-[1.72rem]">{{ title }}</h1>
      <p class="mt-0.5 text-[13px] leading-5 text-slate-600 sm:text-sm">{{ subtitle }}</p>
    </div>
    <div class="flex items-center gap-1.5">
      <slot name="actions" />
    </div>
  </header>
</template>
