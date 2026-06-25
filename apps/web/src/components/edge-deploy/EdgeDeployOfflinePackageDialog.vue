<script setup lang="ts">
import { ref } from "vue";

import offlineHelpRaw from "../../../../../docs/HELP/dialogs/EDGE_DEPLOY_OFFLINE_DIALOG.md?raw";
import ErrorBanner from "../ErrorBanner.vue";

defineProps<{
  open: boolean;
  lockerLabel: string;
  lockerRef: string;
  isDownloading: boolean;
  downloadStatusMessage: string;
  errorMessage: string;
}>();

defineEmits<{
  close: [];
  download: [];
}>();

const isHelpOpen = ref(false);
</script>

<template>
  <div
    v-if="open"
    class="ios-dialog-safe-bottom fixed inset-0 z-[97] overflow-y-auto bg-slate-950/55 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="edge-deploy-offline-title"
    @click.self="$emit('close')"
  >
    <section class="glass-panel mx-auto w-full max-w-3xl rounded-3xl border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
      <div class="relative min-h-11 pr-32 sm:pr-36">
        <div>
          <h3 id="edge-deploy-offline-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Offline установка Edge
          </h3>
          <p class="mt-1 text-sm text-slate-600">
            Подготовка сервисной USB-флешки для постамата {{ lockerLabel }}.
          </p>
        </div>

        <div class="absolute right-0 top-0 flex items-center gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="isHelpOpen = true"
          >
            Справка
          </button>
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
            aria-label="Закрыть offline-диалог"
            @click="$emit('close')"
          >
            ×
          </button>
        </div>
      </div>

      <ErrorBanner v-if="errorMessage" class="mt-4" :message="errorMessage" />

      <div class="mt-4 grid gap-4 text-sm leading-6 text-slate-800">
        <section class="rounded-2xl border border-teal-200 bg-teal-50 p-4">
          <p class="text-xs font-semibold uppercase tracking-wide text-teal-700">Рекомендуемый вариант</p>
          <p class="mt-1 font-semibold text-slate-900">Флешка в формате exFAT</p>
          <p class="mt-2">
            Подходит для Windows, Linux и macOS. Архив нужно распаковать так, чтобы в корне флешки появился каталог
            <code class="rounded bg-white px-1.5 py-0.5 text-xs text-slate-900">postamat-edge-offline/</code>.
          </p>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Альтернатива</p>
          <p class="mt-1 font-semibold text-slate-900">Флешка в формате ext4</p>
          <p class="mt-2">
            Подходит для Linux-only сервисного сценария. Если флешка используется только с Linux-ноутбуком, этот режим
            тоже поддерживается.
          </p>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <p class="font-semibold text-slate-900">Что будет в архиве</p>
          <ul class="mt-2 list-disc space-y-1 pl-5 text-slate-700">
            <li><code>install.sh</code> и <code>uninstall.sh</code> для локального запуска на Orange Pi.</li>
            <li><code>precheck.sh</code>, <code>status.sh</code>, <code>collect_logs.sh</code>.</li>
            <li><code>Makefile</code> с короткими командами для сервисного режима.</li>
            <li>Готовый release с <code>edge-agent</code>, <code>edge.env</code> и kiosk service.</li>
          </ul>
        </section>

        <section class="rounded-2xl border border-slate-200 bg-white p-4">
          <p class="font-semibold text-slate-900">Краткий порядок действий</p>
          <ol class="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
            <li>Скачайте архив для выбранного постамата.</li>
            <li>Распакуйте его на USB-флешку в каталог <code>postamat-edge-offline/</code>.</li>
            <li>Подключите флешку к Orange Pi.</li>
            <li>Откройте локальную консоль и перейдите в каталог пакета.</li>
            <li>Запустите <code>bash precheck.sh</code>, затем <code>sudo bash install.sh</code>.</li>
          </ol>
        </section>

        <section class="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p class="font-semibold text-emerald-900">Подготовка экранного режима</p>
          <p class="mt-2 text-emerald-800">
            <code>install.sh</code> сначала проверит kiosk runtime и при необходимости установит через
            <code>apt-get</code> отлаженный набор <code>weston + cog</code>. Если он недоступен, скрипт попробует
            fallback-варианты <code>xinit + Xorg + Chromium</code> и <code>cage + Chromium</code>.
          </p>
          <p class="mt-2 text-emerald-800">
            Если на Orange Pi нет apt-доступа и runtime не установлен заранее, установка остановится до отключения
            desktop/display manager.
          </p>
        </section>

        <section class="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p class="font-semibold text-amber-900">Для сервисного режима</p>
          <p class="mt-2 text-amber-800">
            Пока kiosk активен, выход через сенсор не предполагается. Для локального обслуживания понадобится внешняя
            USB-клавиатура и переход в текстовую консоль, например <code>Ctrl+Alt+F2</code>.
          </p>
        </section>

        <div v-if="downloadStatusMessage" class="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {{ downloadStatusMessage }}
        </div>

        <div class="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            class="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-teal-500 hover:bg-teal-500 disabled:cursor-not-allowed disabled:border-teal-100 disabled:bg-teal-300"
            :disabled="isDownloading || !lockerRef.trim()"
            @click="$emit('download')"
          >
            {{ isDownloading ? "Готовлю архив..." : "Скачать архив" }}
          </button>
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            :disabled="isDownloading"
            @click="$emit('close')"
          >
            Закрыть
          </button>
        </div>
      </div>
    </section>
  </div>

  <div
    v-if="isHelpOpen"
    class="ios-dialog-safe-bottom fixed inset-0 z-[98] overflow-y-auto bg-slate-950/55 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="edge-deploy-offline-help-title"
    @click.self="isHelpOpen = false"
  >
    <section class="glass-panel mx-auto w-full max-w-3xl rounded-3xl border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 id="edge-deploy-offline-help-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Справка по offline-установке
          </h3>
          <p class="mt-1 text-sm text-slate-600">
            Как подготовить USB-флешку и какие команды запускать на Orange Pi.
          </p>
        </div>
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          aria-label="Закрыть справку offline-диалога"
          @click="isHelpOpen = false"
        >
          ×
        </button>
      </div>
      <div class="mt-4 whitespace-pre-line text-sm leading-6 text-slate-800">{{ offlineHelpRaw }}</div>
    </section>
  </div>
</template>
