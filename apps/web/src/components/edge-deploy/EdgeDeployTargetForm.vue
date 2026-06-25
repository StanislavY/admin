<script setup lang="ts">
import { ref } from "vue";
import type { LockerListItem } from "@postamat/api-client";
import type {
  EdgeDeployDraft,
  EdgeDeployDraftErrors,
  EdgeDeployLockerCandidate,
} from "@/lib/edge-deploy";

type DraftTextField = "ssh_host" | "ssh_port" | "ssh_user" | "ssh_password";

defineProps<{
  draft: EdgeDeployDraft;
  errors: EdgeDeployDraftErrors;
  lockerSearchQuery: string;
  hasDeployableLockers: boolean;
  isLockerPickerOpen: boolean;
  filteredDeployableLockers: EdgeDeployLockerCandidate[];
  lockerPickerActiveIndex: number;
  selectedDeployableLocker: EdgeDeployLockerCandidate | null;
  selectedLocker: LockerListItem | null;
  preferredLockerExclusionMessage: string;
  canStart: boolean;
  isHydratingSession: boolean;
  deployActionLabel: string;
  uninstallActionLabel: string;
  canRunPrecheck: boolean;
  isPrechecking: boolean;
  canTerminate: boolean;
  isSubmitting: boolean;
  canOpenShell: boolean;
  canOpenOfflinePackage: boolean;
  isDownloadingOfflinePackage: boolean;
}>();

const emit = defineEmits<{
  updateLockerSearchQuery: [value: string];
  lockerSearchFocus: [];
  lockerSearchBlur: [];
  lockerSearchInput: [];
  lockerSearchKeydown: [event: KeyboardEvent];
  applyLockerCandidate: [candidate: EdgeDeployLockerCandidate];
  updateDraftField: [field: DraftTextField, value: string];
  requestStartDeploy: [];
  requestUninstallDeploy: [];
  requestOpenOfflinePackageDialog: [];
  runPrecheck: [];
  terminateSession: [];
  openShell: [];
}>();

const lockerSearchInputRef = ref<HTMLInputElement | null>(null);

function updateSearchQuery(event: Event): void {
  emit("updateLockerSearchQuery", event.target instanceof HTMLInputElement ? event.target.value : "");
  emit("lockerSearchInput");
}

function updateDraftField(field: DraftTextField, event: Event): void {
  emit("updateDraftField", field, event.target instanceof HTMLInputElement ? event.target.value : "");
}

function blurLockerSearchInput(): void {
  lockerSearchInputRef.value?.blur();
}

defineExpose({
  blurLockerSearchInput,
});
</script>

<template>
  <section class="min-w-0 rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <div class="grid gap-3">
      <label class="block">
        <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Постамат (hardware Orange Pi)
        </span>
        <div class="relative mt-1">
          <input
            ref="lockerSearchInputRef"
            :value="lockerSearchQuery"
            type="text"
            autocomplete="off"
            placeholder="Найти postamat по названию, адресу или IP"
            class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
            :disabled="!hasDeployableLockers"
            role="combobox"
            :aria-expanded="isLockerPickerOpen && hasDeployableLockers"
            aria-controls="edge-deploy-locker-picker"
            aria-autocomplete="list"
            @focus="$emit('lockerSearchFocus')"
            @blur="$emit('lockerSearchBlur')"
            @input="updateSearchQuery"
            @keydown="$emit('lockerSearchKeydown', $event)"
          />
          <ul
            v-if="isLockerPickerOpen && hasDeployableLockers"
            id="edge-deploy-locker-picker"
            class="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
            role="listbox"
          >
            <li v-if="!filteredDeployableLockers.length" class="px-3 py-2 text-xs text-slate-500">
              Ничего не найдено. Уточните название, адрес или IP.
            </li>
            <li
              v-for="(candidate, index) in filteredDeployableLockers"
              :key="candidate.locker_ref"
              role="option"
              :aria-selected="candidate.locker_ref === draft.locker_ref"
            >
              <button
                type="button"
                class="w-full rounded-lg px-3 py-2 text-left text-xs text-slate-700 transition"
                :class="index === lockerPickerActiveIndex ? 'bg-teal-50 text-teal-900' : 'hover:bg-slate-100'"
                @mousedown.prevent="$emit('applyLockerCandidate', candidate)"
              >
                {{ candidate.display_label }}
              </button>
            </li>
          </ul>
        </div>
        <p class="mt-1 text-[11px] text-slate-500">
          Выбран: {{ selectedDeployableLocker?.locker_ref || "не выбран" }}
        </p>
        <p v-if="preferredLockerExclusionMessage" class="mt-1 text-xs text-amber-700">
          {{ preferredLockerExclusionMessage }}
        </p>
        <p v-if="!hasDeployableLockers" class="mt-1 text-xs text-slate-600">
          Нет подходящих postamat для deploy. Задайте `hardware_edge_url` в карточке постамата.
        </p>
        <p v-if="errors.locker_ref" class="mt-1 text-xs text-rose-600">{{ errors.locker_ref }}</p>
      </label>

      <label class="block">
        <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">SSH host</span>
        <input
          :value="draft.ssh_host"
          type="text"
          autocomplete="off"
          placeholder="192.168.31.6"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
          @input="updateDraftField('ssh_host', $event)"
        />
        <p class="mt-1 text-[11px] text-slate-500">
          Текущий hardware target: {{ selectedLocker?.hardware_edge_url || "не назначен" }}
        </p>
        <p v-if="errors.ssh_host" class="mt-1 text-xs text-rose-600">{{ errors.ssh_host }}</p>
      </label>

      <div class="grid gap-3 sm:grid-cols-2">
        <label class="block">
          <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">SSH порт</span>
          <input
            :value="draft.ssh_port"
            type="number"
            min="1"
            max="65535"
            step="1"
            class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
            @input="updateDraftField('ssh_port', $event)"
          />
          <p v-if="errors.ssh_port" class="mt-1 text-xs text-rose-600">{{ errors.ssh_port }}</p>
        </label>

        <label class="block">
          <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">SSH логин</span>
          <input
            :value="draft.ssh_user"
            type="text"
            autocomplete="username"
            class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
            @input="updateDraftField('ssh_user', $event)"
          />
          <p v-if="errors.ssh_user" class="mt-1 text-xs text-rose-600">{{ errors.ssh_user }}</p>
        </label>
      </div>

      <label class="block">
        <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">SSH пароль</span>
        <input
          :value="draft.ssh_password"
          type="password"
          autocomplete="current-password"
          placeholder="••••••••"
          class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
          @input="updateDraftField('ssh_password', $event)"
        />
        <p class="mt-1 text-[11px] text-slate-500">
          Пароль хранится только в этой вкладке до её закрытия и не записывается в БД.
        </p>
        <p v-if="errors.ssh_password" class="mt-1 text-xs text-rose-600">{{ errors.ssh_password }}</p>
      </label>

      <div class="space-y-3 pt-2">
        <div class="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-teal-500 hover:bg-teal-500 disabled:cursor-not-allowed disabled:border-teal-100 disabled:bg-teal-300"
            :disabled="!canStart || isHydratingSession"
            @click="$emit('requestStartDeploy')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="M10 3v10m0 0 4-4m-4 4-4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M4 15.5h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            {{ deployActionLabel }}
          </button>
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-50 disabled:cursor-not-allowed disabled:border-rose-100 disabled:text-rose-300"
            :disabled="!canStart || isHydratingSession"
            @click="$emit('requestUninstallDeploy')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="M6 7h8m-6 0v8m4-8v8M8 4h4l1 2H7l1-2Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M5 7l.7 9h8.6L15 7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ uninstallActionLabel }}
          </button>
        </div>
        <div>
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-50 disabled:cursor-not-allowed disabled:border-sky-100 disabled:text-sky-300"
            :disabled="!canOpenOfflinePackage"
            @click="$emit('requestOpenOfflinePackageDialog')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="M10 3v10m0 0 4-4m-4 4-4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M4 15.5h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
            </svg>
            {{ isDownloadingOfflinePackage ? "Готовлю offline-архив..." : "Offline установка" }}
          </button>
        </div>
        <div class="grid gap-2 sm:grid-cols-3">
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-100 disabled:cursor-not-allowed disabled:border-sky-100 disabled:text-sky-300"
            :disabled="!canRunPrecheck"
            @click="$emit('runPrecheck')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="M5 10.5 8.2 14 15 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ isPrechecking ? "Проверяю SSH..." : "Проверить SSH" }}
          </button>
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition hover:border-amber-300 hover:bg-amber-100 disabled:cursor-not-allowed disabled:border-amber-100 disabled:text-amber-300"
            :disabled="!canTerminate || isSubmitting"
            @click="$emit('terminateSession')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="M6 6h8v8H6z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
            Прервать
          </button>
          <button
            type="button"
            class="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300"
            :disabled="!canOpenShell || isSubmitting"
            @click="$emit('openShell')"
          >
            <svg aria-hidden="true" class="h-4 w-4" viewBox="0 0 20 20" fill="none">
              <path d="m5 7 3 3-3 3m5 0h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            Shell
          </button>
        </div>
      </div>
    </div>
  </section>
</template>
