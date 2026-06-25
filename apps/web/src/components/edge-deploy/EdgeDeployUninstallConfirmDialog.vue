<script setup lang="ts">
defineProps<{
  open: boolean;
  lockerLabel: string;
}>();

defineEmits<{
  close: [];
  confirm: [];
}>();
</script>

<template>
  <div
    v-if="open"
    class="ios-dialog-safe-bottom fixed inset-0 z-[97] overflow-y-auto bg-slate-950/55 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="edge-deploy-uninstall-confirm-title"
    @click.self="$emit('close')"
  >
    <section class="glass-panel mx-auto w-full max-w-lg rounded-3xl border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 id="edge-deploy-uninstall-confirm-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Подтвердите полное удаление Edge
          </h3>
          <p class="mt-1 text-sm text-slate-600">
            {{ lockerLabel }}
          </p>
        </div>
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          aria-label="Закрыть подтверждение удаления"
          @click="$emit('close')"
        >
          ×
        </button>
      </div>

      <div class="mt-4 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        <p class="font-semibold">Это destructive-операция.</p>
        <p class="mt-2">
          Будут удалены service `postamat-edge`, release-директории, `/etc/postamat/edge.env` и runtime-данные `/var/lib/postamat-edge`.
        </p>
      </div>

      <div class="mt-4 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
          @click="$emit('close')"
        >
          Отмена
        </button>
        <button
          type="button"
          class="rounded-xl border border-rose-200 bg-rose-600 px-4 py-2 text-sm font-semibold text-white transition hover:border-rose-500 hover:bg-rose-500"
          @click="$emit('confirm')"
        >
          Подтвердить удаление
        </button>
      </div>
    </section>
  </div>
</template>
