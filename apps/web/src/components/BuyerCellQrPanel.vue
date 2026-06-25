<script setup lang="ts">
import { computed, ref, watch } from "vue";

import {
  buildBuyerCellQrFileName,
  buildBuyerCellQrPrintHtml,
  buildBuyerCellQrTarget,
  buyerCellQrModeDescription,
} from "@/lib/buyer-cell-qr";
import { buildQrCodeSvg, buildSvgDataUrl } from "@/lib/qr-code";

const props = defineProps<{
  lockerId: string;
  lockerRef: string;
  cellNumber: number;
  storefrontBaseUrl?: string | null;
  coreApiBaseUrl: string;
}>();

const qrCodeBuildToken = ref(0);
const qrCodeGenerating = ref(false);
const qrCodeSvgMarkup = ref("");
const qrCodeSvgDataUrl = ref("");
const qrCodeError = ref("");

const qrTarget = computed(() =>
  buildBuyerCellQrTarget({
    cellNumber: props.cellNumber,
    lockerId: props.lockerId,
    storefrontBaseUrl: props.storefrontBaseUrl,
    coreApiBaseUrl: props.coreApiBaseUrl,
  }),
);
const qrModeDescription = computed(() => buyerCellQrModeDescription(qrTarget.value.mode));
const hasQrCodePreview = computed(() => Boolean(qrCodeSvgMarkup.value && qrCodeSvgDataUrl.value));
const qrPreviewAlt = computed(() => `QR-код покупателя для ${props.lockerRef} / ${qrTarget.value.cellLabel}`);

function downloadQrCode(): void {
  if (!hasQrCodePreview.value) {
    qrCodeError.value = "QR-код еще не готов для скачивания.";
    return;
  }

  const link = document.createElement("a");
  link.href = qrCodeSvgDataUrl.value;
  link.download = buildBuyerCellQrFileName(props.lockerRef, qrTarget.value.cellLabel);
  document.body.append(link);
  link.click();
  link.remove();
}

function printQrCode(): void {
  if (!hasQrCodePreview.value) {
    qrCodeError.value = "QR-код еще не готов для печати.";
    return;
  }

  const printWindow = window.open("about:blank", "_blank", "width=480,height=680");
  if (!printWindow) {
    qrCodeError.value = "Браузер заблокировал окно печати. Разрешите всплывающие окна и повторите.";
    return;
  }

  try {
    printWindow.document.open();
    printWindow.document.write(
      buildBuyerCellQrPrintHtml({
        lockerRef: props.lockerRef,
        cellLabel: qrTarget.value.cellLabel,
        qrSvgMarkup: qrCodeSvgMarkup.value,
        targetUrl: qrTarget.value.url,
      }),
    );
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => {
      try {
        printWindow.print();
      } catch {
        qrCodeError.value = "Не удалось автоматически открыть печать. Используйте Ctrl/Cmd+P в окне QR-кода.";
      }
    }, 180);
  } catch {
    qrCodeError.value = "Не удалось сформировать окно печати в текущем браузере.";
  }
}

watch(
  qrTarget,
  (target) => {
    const requestToken = qrCodeBuildToken.value + 1;
    qrCodeBuildToken.value = requestToken;
    qrCodeError.value = "";
    qrCodeGenerating.value = true;

    void (async () => {
      try {
        const svgMarkup = await buildQrCodeSvg(target.url);
        if (requestToken !== qrCodeBuildToken.value) {
          return;
        }
        qrCodeSvgMarkup.value = svgMarkup;
        qrCodeSvgDataUrl.value = buildSvgDataUrl(svgMarkup);
      } catch {
        if (requestToken !== qrCodeBuildToken.value) {
          return;
        }
        qrCodeSvgMarkup.value = "";
        qrCodeSvgDataUrl.value = "";
        qrCodeError.value = "Не удалось сформировать QR-код для этой ячейки.";
      } finally {
        if (requestToken === qrCodeBuildToken.value) {
          qrCodeGenerating.value = false;
        }
      }
    })();
  },
  { immediate: true },
);
</script>

<template>
  <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 class="text-sm font-semibold text-slate-800">QR-код покупателя</h4>
        <p class="mt-1 text-xs text-slate-600">
          Покупатель сканирует этот код телефоном, чтобы открыть покупку по ячейке {{ qrTarget.cellLabel }}.
        </p>
      </div>

      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="!hasQrCodePreview"
          @click="printQrCode"
        >
          Печать QR-кода
        </button>
        <button
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40"
          :disabled="!hasQrCodePreview"
          @click="downloadQrCode"
        >
          Скачать SVG
        </button>
      </div>
    </div>

    <div class="mt-3 grid gap-3 lg:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
      <div class="rounded-xl border border-slate-200 bg-white p-3">
        <img
          v-if="hasQrCodePreview"
          :src="qrCodeSvgDataUrl"
          :alt="qrPreviewAlt"
          class="mx-auto block max-w-[220px]"
        />
        <p v-else-if="qrCodeGenerating" class="text-sm text-slate-500">Формируем QR-код...</p>
        <p v-else class="text-sm text-rose-600">{{ qrCodeError }}</p>
      </div>

      <div class="space-y-3">
        <div class="rounded-xl border border-slate-200 bg-white p-3">
          <p class="text-[11px] uppercase tracking-wide text-slate-500">Режим ссылки</p>
          <p class="mt-1 text-sm font-semibold text-slate-900">
            {{ qrTarget.mode === "storefront" ? "Публичная витрина" : "Fallback на storefront API core" }}
          </p>
          <p class="mt-1 text-xs text-slate-600">{{ qrModeDescription }}</p>
        </div>

        <div class="rounded-xl border border-slate-200 bg-white p-3">
          <p class="text-[11px] uppercase tracking-wide text-slate-500">Payload QR</p>
          <p class="mt-1 break-all font-mono text-xs text-slate-800">{{ qrTarget.url }}</p>
        </div>
      </div>
    </div>
  </section>
</template>
