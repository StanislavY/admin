<script setup lang="ts">
withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    intro?: string;
    issues: string[];
    confirmText?: string;
  }>(),
  {
    title: "Проверьте заполнение полей",
    intro: "Перед сохранением исправьте следующие поля:",
    confirmText: "Исправить",
  },
);

const emit = defineEmits<{
  close: [];
}>();

function closeDialog(): void {
  emit("close");
}
</script>

<template>
  <div
    v-if="open"
    class="ios-dialog-safe-bottom fixed inset-0 z-[70] overflow-y-auto bg-slate-950/55 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="validation-issues-dialog-title"
    @click.self="closeDialog"
  >
    <section class="glass-panel mx-auto my-0 w-full max-w-md rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <h3 id="validation-issues-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">{{ title }}</h3>
        <button
          type="button"
          class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
          @click="closeDialog"
        >
          Закрыть
        </button>
      </div>
      <p class="mt-2 text-sm text-slate-700">{{ intro }}</p>
      <ul class="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-800">
        <li v-for="issue in issues" :key="issue">{{ issue }}</li>
      </ul>
      <div class="mt-4 flex justify-end">
        <button
          type="button"
          class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
          @click="closeDialog"
        >
          {{ confirmText }}
        </button>
      </div>
    </section>
  </div>
</template>
