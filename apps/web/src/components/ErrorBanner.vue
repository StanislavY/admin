<script setup lang="ts">
defineProps<{
  message: string;
}>();
</script>

<template>
  <section class="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
    {{ message }}
  </section>
</template>
