<script setup lang="ts">
defineProps<{
  title: string;
  description: string;
}>();
</script>

<template>
  <section class="glass-panel p-4 text-center sm:p-5">
    <h2 class="text-base font-semibold text-slate-900 sm:text-lg">{{ title }}</h2>
    <p class="mt-1 text-sm text-slate-600">{{ description }}</p>
  </section>
</template>
