<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { HttpError } from "@postamat/api-client";
import type {
  CellListItem,
  CellsResponse,
  EntityCardResponse,
  HardwareConfigValidationResponse,
  LockerHardwareConfigResponse,
  LockerKioskDisplayAction,
  LockerKioskDisplayResponse,
  LockersResponse,
  ProductsResponse,
} from "@postamat/api-client";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { adminApi } from "@/app/admin-api";
import { appConfig } from "@/app/config";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import BuyerCellQrPanel from "@/components/BuyerCellQrPanel.vue";
import CellMatrixCard from "@/components/CellMatrixCard.vue";
import EdgeDeployDialog from "@/components/EdgeDeployDialog.vue";
import EmptyState from "@/components/EmptyState.vue";
import EntityTimeline from "@/components/EntityTimeline.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import JsonEditorSurface from "@/components/JsonEditorSurface.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import SectionLoadState from "@/components/SectionLoadState.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import TimelineFilmDialog from "@/components/TimelineFilmDialog.vue";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { useMediaQuery } from "@/composables/useMediaQuery";
import { useValidationDialog, type ValidationDialogIssue } from "@/composables/useValidationDialog";
import { formatApiErrorMessage } from "@/lib/api-error";
import {
  buildBuyerCellQrTarget,
  buildBuyerLockerQrSheetPrintHtml,
} from "@/lib/buyer-cell-qr";
import { formatDateTime, formatMoneyMinor } from "@/lib/format";
import {
  applyLocksPreset,
  buildHardwareAppliedBackupExportFilename,
  BUTTON_STATE_OPTIONS,
  buildHardwareDraftExportFilename,
  buildFixedHardwareCellMappings,
  buildHardwareConfigPayload,
  COMMAND_ENCODING_OPTIONS,
  diffHardwareConfigValues,
  extractHardwareUnknownFields,
  HARDWARE_AUDIO_OUTPUT_OPTIONS,
  LOCKS_DRIVER_OPTIONS,
  LOCKS_PROFILE_PRESET_OPTIONS,
  PARITY_OPTIONS,
  PORT_SELECTION_MODE_OPTIONS,
  SCANNER_PARSER_MODE_OPTIONS,
  SCANNER_ROLE_OPTIONS,
  SCANNER_TYPE_OPTIONS,
  STANDARD_BAUD_RATES,
  cloneHardwareFormConfig,
  defaultLockerHardwareConfigTemplate,
  formatHardwareValidationIssue,
  formatHardwarePathLabel,
  hardwareConfigFieldMeta,
  hardwareDraftStatusLabel,
  prettyHardwareConfig,
  parseHardwareCellNumber,
  isStandardBaudRate,
  normalizeHardwareFormConfig,
  resolveHardwareDraftStatus,
  safeParseHardwareJsonDraft,
  serializeHardwareFormConfig,
  stableHardwareConfigString,
  toCanonicalHardwareCellId,
  validateHardwareForm,
  type HardwareCellMappingEntry,
  type HardwareFormSerial,
  type HardwareUnknownFieldEntry,
  type LockerHardwareFormConfig,
  type LocksProfilePreset,
} from "@/lib/hardware-config";
import {
  kioskDisplayCommandStatusLabel,
  kioskDisplayStatusLabel,
  kioskDisplayStatusTone,
} from "@/lib/kiosk-display";
import { connectivityTone } from "@/lib/status";
import { connectivityLabel, entityFieldLabel, localizedScalarLabel } from "@/lib/labels";
import { resolveProductImageUrl } from "@/lib/product-image";
import { clampTimelineEntryNumber, normalizeTimelineEntryNumber } from "@/lib/timeline-film";
import lockersPageHelpRaw from "../../../../docs/HELP/pages/LOCKERS_PAGE.md?raw";
import lockerCardDialogHelpRaw from "../../../../docs/HELP/dialogs/LOCKER_CARD_DIALOG.md?raw";
import lockerHardwareDialogHelpRaw from "../../../../docs/HELP/dialogs/LOCKER_HARDWARE_DIALOG.md?raw";
import cellCardDialogHelpRaw from "../../../../docs/HELP/dialogs/CELL_CARD_DIALOG.md?raw";
import productCardDialogHelpRaw from "../../../../docs/HELP/dialogs/LOCKERS_PRODUCT_CARD_DIALOG.md?raw";
import productJournalDialogHelpRaw from "../../../../docs/HELP/dialogs/PRODUCT_JOURNAL_DIALOG.md?raw";

const route = useRoute();
const router = useRouter();
const { state } = useSession();
const lockerDialogQueryKey = "locker_dialog_id";
const lockerHardwareDialogQueryKey = "locker_hardware_dialog_id";
const cellDialogQueryKey = "cell_dialog_id";
const productDialogQueryKey = "product_dialog_id";
const productJournalEntryQueryKey = "product_journal_entry";
const edgeDeployDialogQueryKey = "edge_deploy_dialog";
const edgeDeploySessionQueryKey = "edge_deploy_session_id";
const edgeDeployOfflineDialogQueryKey = "edge_deploy_offline_dialog";
type HardwarePreviewAction = "save" | "apply";
type HardwareCompareBase = "core_desired" | "edge_desired" | "edge_applied";
type JsonEditorMode = "tree" | "text";

type JsonEditorSurfaceExpose = {
  formatDocument: () => { ok: true; message: "" } | { ok: false; message: string };
  validateDocument: () => { ok: true; message: "" } | { ok: false; message: string };
  focusEditor: () => void;
};

const HARDWARE_COMPARE_BASE_OPTIONS: Array<{ value: HardwareCompareBase; label: string }> = [
  { value: "core_desired", label: "Центр (целевая)" },
  { value: "edge_desired", label: "Постамат (ожидаемая)" },
  { value: "edge_applied", label: "Постамат (текущая)" },
];

const lockersState = useAsyncState<LockersResponse>();
const cellsState = useAsyncState<CellsResponse>();
const productsState = useAsyncState<ProductsResponse>();
const lockerCardState = useAsyncState<EntityCardResponse>();
const lockerHardwareState = useAsyncState<LockerHardwareConfigResponse>();
const lockerKioskDisplayState = useAsyncState<LockerKioskDisplayResponse>();
const cellCardState = useAsyncState<EntityCardResponse>();
const productCardState = useAsyncState<EntityCardResponse>();
const selectedLockerRef = ref("");
const isLockerCardDialogOpen = ref(false);
const isHelpDialogOpen = ref(false);
const isCellCardDialogOpen = ref(false);
const isProductCardDialogOpen = ref(false);
const isProductJournalDialogOpen = ref(false);
const selectedCellId = ref("");
const selectedProductId = ref("");
const productJournalEntryNumber = ref(1);
const productDialogSource = ref<"expected" | "actual">("expected");
const helpDialogScope = ref<"page" | "locker_dialog" | "locker_hardware_dialog" | "cell_dialog" | "product_dialog" | "product_journal_dialog">("page");
const lockerTimelineMode = ref<"preview" | "all">("preview");
const lockerTimelineLoadingAll = ref(false);
const cellTimelineMode = ref<"preview" | "all">("preview");
const cellTimelineLoadingAll = ref(false);
const productTimelineMode = ref<"preview" | "all">("preview");
const productTimelineLoadingAll = ref(false);
const lockerActionError = ref("");
const lockerHardwareActionError = ref("");
const lockerHardwareActionSuccess = ref("");
const lockerKioskDisplayActionError = ref("");
const lockerKioskDisplayActionSuccess = ref("");
const runningLockerKioskDisplayAction = ref(false);
const lockerKioskServiceModeUntilDraft = ref("");
const lockerHardwareFormConfig = ref<LockerHardwareFormConfig>(cloneHardwareFormConfig(defaultLockerHardwareConfigTemplate));
const lockerHardwareUnknownFields = ref<HardwareUnknownFieldEntry[]>([]);
const lockerHardwarePreservedCellMappings = ref<HardwareCellMappingEntry[]>([]);
const lockerHardwareMappingOutputDrafts = ref<Record<string, string>>({});
const isLockerHardwareDialogOpen = ref(false);
const refreshingLockerHardwareFromEdge = ref(false);
const lockerHardwareValidationMessages = ref<string[]>([]);
const isLockerHardwareValidationDialogOpen = ref(false);
const lockerHardwareValidationDialogTitle = ref("Проверка hardware-config");
const lockerHardwareValidationDialogIntro = ref("Проверьте детали ниже и исправьте поля без потери локальных изменений:");
const applyingLockerHardware = ref(false);
const isLockerHardwareApplyConfirmOpen = ref(false);
const isLockerHardwareApplyBackupConfirmOpen = ref(false);
const lockerHardwarePreviewAction = ref<HardwarePreviewAction>("apply");
const lockerHardwarePreviewCompareBase = ref<HardwareCompareBase>("edge_desired");
const lockerHardwarePreviewMode = ref<"compact" | "full">("compact");
const lockerHardwarePreviewValidationState = ref<"idle" | "checking" | "valid" | "invalid" | "error">("idle");
const lockerHardwarePreviewValidationMessages = ref<string[]>([]);
const lockerHardwarePreviewValidatedConfig = ref<Record<string, unknown> | null>(null);
const lockerHardwarePreviewBackupState = ref<"idle" | "downloading" | "ready" | "error">("idle");
const lockerHardwarePreviewBackupError = ref("");
const lockerHardwarePreviewBackupConfirmed = ref(false);
const isLockerHardwareFieldHelpDialogOpen = ref(false);
const lockerHardwareFieldHelpPath = ref("");
const lockerHardwareFieldHelpFallbackLabel = ref("");
const lockerHardwareFieldHelpFallbackText = ref("");
const lockerEngineerPasswordDraft = ref("");
const lockerEngineerPasswordConfirmDraft = ref("");
const lockerEngineerPasswordError = ref("");
const lockerEngineerPasswordSuccess = ref("");
const lockerRegistryActionError = ref("");
const lockerRegistryActionSuccess = ref("");
const buyerQrActionError = ref("");
const printingLockerBuyerQrs = ref(false);
const showCreateLockerForm = ref(false);
const creatingLocker = ref(false);
const savingLockerRegistry = ref(false);
const deletingLocker = ref(false);
const newLockerRef = ref("");
const newLockerAddress = ref("");
const newLockerHardwareEdgeUrl = ref("");
const newLockerCellCount = ref("24");
const selectedLockerAddressDraft = ref("");
const selectedLockerHardwareEdgeUrlDraft = ref("");
const lockerCommentText = ref("");
const savingLockerHardware = ref(false);
const savingLockerEngineerPassword = ref(false);
const savingLockerComment = ref(false);
const cellActionError = ref("");
const cellActionSuccess = ref("");
const cellCommentText = ref("");
const savingCellComment = ref(false);
const runningManualOpen = ref(false);
const runningCellAssignmentUpdate = ref(false);
const cellExpectedProductDraft = ref("");
const syncingDialogsFromRoute = ref(false);
const dialogValidation = useValidationDialog<DialogValidationField>();
const isDialogValidationOpen = dialogValidation.isOpen;
const dialogValidationTitle = dialogValidation.title;
const dialogValidationIntro = dialogValidation.intro;
const dialogValidationMessages = dialogValidation.messages;
const lockerCommentInputRef = ref<HTMLTextAreaElement | null>(null);
const cellCommentInputRef = ref<HTMLTextAreaElement | null>(null);
const customLocksBaudRate = ref("");
const customScannerBaudRate = ref("");
const lockerHardwareRawDraftText = ref("");
const lockerHardwareRawDraftDirty = ref(false);
const lockerHardwareRawDraftParseError = ref("");
const lockerHardwareRawDraftLastSyncedText = ref("");
const lockerHardwareSavedBaselineSerialized = ref(stableHardwareConfigString(serializeHardwareFormConfig(defaultLockerHardwareConfigTemplate)));
const lockerHardwareRawDraftEditingEnabled = ref(false);
const lockerHardwareRawDraftFileInputRef = ref<HTMLInputElement | null>(null);
const lockerHardwareRawDraftEditorRef = ref<JsonEditorSurfaceExpose | null>(null);
const lockerHardwareRawDraftEditorMode = ref<JsonEditorMode>("tree");
const lockerHardwareRawDraftEditorModeLockedToViewport = ref(true);
const lockerHardwarePreviewViewerMode = ref<JsonEditorMode>("tree");
const lockerHardwarePreviewViewerModeLockedToViewport = ref(true);
const isLockerHardwareMobileCompareOpen = ref(false);
const lockerHardwareMobileCompareSide = ref<"base" | "next">("next");
const isCompactJsonViewport = useMediaQuery("(max-width: 767px)");
let lockerHardwarePreviewRequestId = 0;

type CellProductPreview = {
  product_id: string;
  sku: string;
  name: string;
  image_url?: string;
  description_text?: string;
  price_minor?: number;
  currency_code?: string;
  is_active?: boolean;
};

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

type HelpCellStatusLegend = {
  key: "ready" | "dispensed" | "reserved" | "empty" | "mismatch" | "blocked";
  label: string;
  description: string;
  toneClass: string;
};

type HelpDoorStatusLegend = {
  key: "closed" | "open";
  label: string;
  description: string;
  toneClass: string;
};

type DialogValidationField = "locker_comment" | "cell_comment";

type DialogValidationIssue = ValidationDialogIssue<DialogValidationField>;

function readLockerRefFromQuery(): string {
  return readQueryValue("locker_ref");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function mergeHardwareSnapshotValues(base: unknown, overlay: unknown): unknown {
  if (overlay === undefined) {
    return base;
  }
  if (Array.isArray(base) && Array.isArray(overlay)) {
    return overlay;
  }
  const baseRecord = asRecord(base);
  const overlayRecord = asRecord(overlay);
  if (baseRecord && overlayRecord) {
    const result: Record<string, unknown> = { ...baseRecord };
    for (const [key, value] of Object.entries(overlayRecord)) {
      result[key] = mergeHardwareSnapshotValues(baseRecord[key], value);
    }
    return result;
  }
  return overlay;
}

function getPreferredHardwareConfigSnapshot(config: LockerHardwareConfigResponse | null | undefined): Record<string, unknown> {
  const runtime = asRecord(config?.runtime);
  const runtimeDesired = asRecord(runtime?.desired);
  const runtimeDesiredConfig = asRecord(runtimeDesired?.config) ?? {};
  const desiredConfig = asRecord(config?.desired?.config) ?? {};
  const appliedConfig = asRecord(config?.applied?.config) ?? {};
  return mergeHardwareSnapshotValues(
    mergeHardwareSnapshotValues(appliedConfig, desiredConfig),
    runtimeDesiredConfig,
  ) as Record<string, unknown>;
}

function getAppliedHardwareConfigSnapshot(config: LockerHardwareConfigResponse | null | undefined): Record<string, unknown> {
  const runtime = asRecord(config?.runtime);
  const runtimeApplied = asRecord(asRecord(runtime?.applied)?.config);
  if (runtimeApplied && Object.keys(runtimeApplied).length > 0) {
    return runtimeApplied;
  }
  const appliedConfig = asRecord(config?.applied?.config);
  return appliedConfig ?? {};
}

function getAppliedHardwareConfigRevision(config: LockerHardwareConfigResponse | null | undefined): string | null {
  const runtime = asRecord(config?.runtime);
  const runtimeApplied = asRecord(runtime?.applied);
  if (typeof runtimeApplied?.revision === "string" && runtimeApplied.revision.trim().length > 0) {
    return runtimeApplied.revision;
  }
  if (typeof config?.applied?.revision === "string" && config.applied.revision.trim().length > 0) {
    return config.applied.revision;
  }
  return null;
}

function formatLockerHardwareAppliedBackupDownloadError(error: unknown): string {
  const lockerRef = selectedLocker.value?.locker_ref?.trim() || "неизвестный постамат";

  if (error instanceof HttpError) {
    const payload = asRecord(error.payload);
    const envelopeError = asRecord(payload?.error);
    const errorCode = typeof envelopeError?.code === "string" ? envelopeError.code.trim() : "";

    if (errorCode === "ADM-LOCKER-EDGE-CONFIG-001") {
      return `Для постамата ${lockerRef} не настроен адрес подключения в центре. Укажите адрес постамата в карточке и повторите попытку.`;
    }

    if (errorCode === "ADM-LOCKER-EDGE-CONFIG-002") {
      return `Для постамата ${lockerRef} в центре не настроен служебный ключ доступа к конфигурации. Это технический ключ CORE_EDGE_ADMIN_TOKEN: по нему центр запрашивает текущую конфигурацию у постамата. Обычно его задают в файле projects/core/.env в переменной CORE_EDGE_ADMIN_TOKEN. Уточните значение у инженера или администратора стенда, сохраните настройку и повторите попытку.`;
    }

    if (errorCode === "ADM-LOCKER-EDGE-UNAVAILABLE-003" || error.status === 502 || error.status === 503) {
      return `Постамат ${lockerRef} в данный момент находится оффлайн или не отвечает. Повторите попытку позже.`;
    }
  }

  return formatApiErrorMessage(error, "Не удалось скачать текущую конфигурацию постамата.");
}

function resolveLockerHardwareMappingsCellCount(): number {
  const fromForm = lockerHardwareFormConfig.value.locks.cell_count;
  if (Number.isInteger(fromForm) && fromForm > 0) {
    return Math.min(512, fromForm);
  }
  const fromRows = lockerHardwareFormConfig.value.locks.cell_mappings.length;
  if (Number.isInteger(fromRows) && fromRows > 0) {
    return Math.min(512, fromRows);
  }
  return 24;
}

function syncLockerHardwareMappingOutputDrafts(): void {
  const nextDrafts: Record<string, string> = {};
  lockerHardwareFormConfig.value.locks.cell_mappings.forEach((item) => {
    const existing = lockerHardwareMappingOutputDrafts.value[item.cell_id]?.trim();
    if (existing && /^\d+$/.test(existing) && Number(existing) === item.physical_output) {
      nextDrafts[item.cell_id] = existing;
      return;
    }
    nextDrafts[item.cell_id] = typeof item.physical_output === "number" ? String(item.physical_output) : "";
  });
  lockerHardwareMappingOutputDrafts.value = nextDrafts;
}

function rebuildLockerHardwareFixedMappings(includePreserved: boolean): void {
  const cellCount = resolveLockerHardwareMappingsCellCount();
  const sourceMappings = includePreserved
    ? [...lockerHardwareFormConfig.value.locks.cell_mappings, ...lockerHardwarePreservedCellMappings.value]
    : lockerHardwareFormConfig.value.locks.cell_mappings;
  const normalized = buildFixedHardwareCellMappings({
    cellCount,
    mappings: sourceMappings,
  });
  lockerHardwareFormConfig.value.locks.cell_mappings = normalized.fixed;
  lockerHardwarePreservedCellMappings.value = normalized.preserved;
  syncLockerHardwareMappingOutputDrafts();
}

const locksUsesSirDriver = computed(() => lockerHardwareFormConfig.value.locks.driver === "sir_legacy");

function applyLockerHardwarePreset(preset: LocksProfilePreset): void {
  lockerHardwareFormConfig.value = applyLocksPreset(lockerHardwareFormConfig.value, preset);
  syncCustomBaudRateDrafts();
  syncLockerHardwareRawDraftFromForm(true);
}

function applyLockerHardwareSnapshot(snapshot: unknown): void {
  lockerHardwareFormConfig.value = normalizeHardwareFormConfig(snapshot);
  lockerHardwareUnknownFields.value = extractHardwareUnknownFields(snapshot);
  lockerHardwarePreservedCellMappings.value = [];
  rebuildLockerHardwareFixedMappings(false);
  syncCustomBaudRateDrafts();
  syncLockerHardwareRawDraftFromForm(true);
}

function buildComparableHardwarePayload(snapshot: unknown): Record<string, unknown> {
  const form = normalizeHardwareFormConfig(snapshot);
  const normalizedMappings = buildFixedHardwareCellMappings({
    cellCount: Number.isInteger(form.locks.cell_count) && form.locks.cell_count > 0 ? form.locks.cell_count : 24,
    mappings: form.locks.cell_mappings,
  });
  form.locks.cell_mappings = normalizedMappings.fixed;
  const preservedUnknownFields = normalizedMappings.preserved.map((item, index) => {
    const payload: Record<string, unknown> = {};
    if (item.cell_id.trim().length > 0) {
      payload.cell_id = item.cell_id;
    }
    if (typeof item.physical_output === "number") {
      payload.physical_output = item.physical_output;
    }
    return {
      path: `$.locks.cell_mappings[${form.locks.cell_count + index}]`,
      raw_json: JSON.stringify(payload, null, 2),
    };
  });
  const result = buildHardwareConfigPayload(form, [
    ...extractHardwareUnknownFields(snapshot),
    ...preservedUnknownFields,
  ]);
  return result.payload ?? {};
}

function resetLockerHardwarePreviewState(): void {
  lockerHardwarePreviewRequestId += 1;
  lockerHardwarePreviewMode.value = "compact";
  lockerHardwarePreviewValidationState.value = "idle";
  lockerHardwarePreviewValidationMessages.value = [];
  lockerHardwarePreviewValidatedConfig.value = null;
  lockerHardwarePreviewBackupState.value = "idle";
  lockerHardwarePreviewBackupError.value = "";
  lockerHardwarePreviewBackupConfirmed.value = false;
  isLockerHardwareApplyBackupConfirmOpen.value = false;
  isLockerHardwareMobileCompareOpen.value = false;
  lockerHardwareMobileCompareSide.value = "next";
  lockerHardwarePreviewViewerModeLockedToViewport.value = true;
  syncLockerHardwarePreviewViewerModeToViewport(true);
}

function captureLockerHardwareSavedBaseline(snapshot: unknown): void {
  lockerHardwareSavedBaselineSerialized.value = stableHardwareConfigString(buildComparableHardwarePayload(snapshot));
}

function resetLockerHardwareRawDraftState(): void {
  lockerHardwareRawDraftText.value = "";
  lockerHardwareRawDraftDirty.value = false;
  lockerHardwareRawDraftParseError.value = "";
  lockerHardwareRawDraftLastSyncedText.value = "";
  lockerHardwareRawDraftEditingEnabled.value = false;
}

function syncLockerHardwareRawDraftFromForm(force = false): void {
  if (lockerHardwareRawDraftDirty.value && !force) {
    return;
  }
  const payload = lockerHardwarePayloadBuild.value.payload ?? serializeHardwareFormConfig(lockerHardwareFormConfig.value);
  const prettyDraft = prettyHardwareConfig(payload);
  lockerHardwareRawDraftText.value = prettyDraft;
  lockerHardwareRawDraftLastSyncedText.value = prettyDraft;
  lockerHardwareRawDraftDirty.value = false;
  lockerHardwareRawDraftParseError.value = "";
}

function closeLockerHardwareFieldHelpDialog(): void {
  isLockerHardwareFieldHelpDialogOpen.value = false;
  lockerHardwareFieldHelpPath.value = "";
  lockerHardwareFieldHelpFallbackLabel.value = "";
  lockerHardwareFieldHelpFallbackText.value = "";
}

function readQueryValue(key: string): string {
  const value = route.query[key];
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : "";
  }
  return "";
}

async function loadCellsByLocker(lockerRef: string): Promise<void> {
  await cellsState.run(() => adminApi.listLockerCells(lockerRef));
}

async function loadProductsCatalog(): Promise<void> {
  await productsState.run(() => adminApi.listProducts());
}

function resetLockerTimelineState(): void {
  lockerTimelineMode.value = "preview";
  lockerTimelineLoadingAll.value = false;
}

function resetCellTimelineState(): void {
  cellTimelineMode.value = "preview";
  cellTimelineLoadingAll.value = false;
}

function resetProductTimelineState(): void {
  productTimelineMode.value = "preview";
  productTimelineLoadingAll.value = false;
}

async function loadLockerCard(lockerId: string, timelineMode: "preview" | "all" = lockerTimelineMode.value): Promise<void> {
  lockerTimelineMode.value = timelineMode;
  await lockerCardState.run(() => adminApi.getEntityCard("locker", lockerId, { timeline_mode: timelineMode }));
  if (selectedLockerRef.value) {
    await Promise.all([
      loadLockerHardware(selectedLockerRef.value),
      loadLockerKioskDisplay(selectedLockerRef.value),
    ]);
  }
}

async function loadLockerKioskDisplay(lockerRef: string): Promise<void> {
  if (!lockerRef) {
    lockerKioskDisplayState.reset();
    lockerKioskServiceModeUntilDraft.value = "";
    lockerKioskDisplayActionError.value = "";
    lockerKioskDisplayActionSuccess.value = "";
    return;
  }
  await lockerKioskDisplayState.run(() => adminApi.getLockerKioskDisplay(lockerRef));
}

async function loadLockerHardware(lockerRef: string): Promise<void> {
  if (!lockerRef) {
    lockerHardwareState.reset();
    applyLockerHardwareSnapshot(defaultLockerHardwareConfigTemplate);
    captureLockerHardwareSavedBaseline(defaultLockerHardwareConfigTemplate);
    resetLockerHardwarePreviewState();
    lockerEngineerPasswordDraft.value = "";
    lockerEngineerPasswordConfirmDraft.value = "";
    lockerEngineerPasswordError.value = "";
    lockerEngineerPasswordSuccess.value = "";
    return;
  }

  const hasUnsavedDraft =
    lockerHardwareHasUnsavedDraft.value;
  const shouldPreserveExistingData =
    lockerHardwareState.hasSettledOnce.value && lockerHardwareState.data.value?.locker_ref === lockerRef;

  if (!shouldPreserveExistingData) {
    lockerHardwareState.reset();
  }

  lockerHardwareState.loading.value = true;
  lockerHardwareState.error.value = null;
  try {
    lockerHardwareState.data.value = await adminApi.getLockerHardwareConfig(lockerRef);
  } catch (error) {
    lockerHardwareState.error.value = formatApiErrorMessage(error, "Не удалось загрузить конфигурацию оборудования постамата.");
  } finally {
    lockerHardwareState.loading.value = false;
    lockerHardwareState.hasSettledOnce.value = true;
  }
  if (!hasUnsavedDraft) {
    const savedSnapshot = lockerHardwareState.data.value?.desired?.config ?? defaultLockerHardwareConfigTemplate;
    applyLockerHardwareSnapshot(savedSnapshot);
    captureLockerHardwareSavedBaseline(savedSnapshot);
    lockerHardwareValidationMessages.value = [];
    isLockerHardwareValidationDialogOpen.value = false;
    isLockerHardwareApplyConfirmOpen.value = false;
    resetLockerHardwarePreviewState();
  }
  lockerEngineerPasswordDraft.value = "";
  lockerEngineerPasswordConfirmDraft.value = "";
  lockerEngineerPasswordError.value = "";
  lockerEngineerPasswordSuccess.value = "";
}

async function loadCellCard(cellId: string, timelineMode: "preview" | "all" = cellTimelineMode.value): Promise<void> {
  cellTimelineMode.value = timelineMode;
  await cellCardState.run(() => adminApi.getEntityCard("cell", cellId, { timeline_mode: timelineMode }));
}

async function loadProductCard(productId: string, timelineMode: "preview" | "all" = productTimelineMode.value): Promise<void> {
  productTimelineMode.value = timelineMode;
  await productCardState.run(() => adminApi.getEntityCard("product", productId, { timeline_mode: timelineMode }));
}

async function showAllLockerTimeline(): Promise<void> {
  if (!selectedLocker.value || lockerTimelineMode.value === "all" || lockerTimelineLoadingAll.value) {
    return;
  }

  lockerTimelineLoadingAll.value = true;
  try {
    await loadLockerCard(selectedLocker.value.locker_id, "all");
  } finally {
    lockerTimelineLoadingAll.value = false;
  }
}

async function showAllCellTimeline(): Promise<void> {
  if (selectedCellId.value.length === 0 || cellTimelineMode.value === "all" || cellTimelineLoadingAll.value) {
    return;
  }

  cellTimelineLoadingAll.value = true;
  try {
    await loadCellCard(selectedCellId.value, "all");
  } finally {
    cellTimelineLoadingAll.value = false;
  }
}

function readProductJournalEntryFromQuery(): number | null {
  return normalizeTimelineEntryNumber(readQueryValue(productJournalEntryQueryKey));
}

async function refreshLockers(): Promise<void> {
  await lockersState.run(() => adminApi.listLockers());

  const lockerItems = lockersState.data.value?.items ?? [];

  if (lockerItems.length === 0) {
    selectedLockerRef.value = "";
    cellsState.data.value = { items: [], total: 0 };
    return;
  }
  const firstLocker = lockerItems[0];

  if (!firstLocker) {
    selectedLockerRef.value = "";
    cellsState.data.value = { items: [], total: 0 };
    return;
  }

  const fromQuery = readLockerRefFromQuery();
  const resolvedLockerRef = lockerItems.some((locker) => locker.locker_ref === fromQuery)
    ? fromQuery
    : lockerItems.some((locker) => locker.locker_ref === selectedLockerRef.value)
      ? selectedLockerRef.value
      : firstLocker.locker_ref;

  selectedLockerRef.value = resolvedLockerRef;

  if (route.query.locker_ref !== resolvedLockerRef) {
    void router.replace({
      query: {
        ...route.query,
        locker_ref: resolvedLockerRef,
      },
    });
  }

  await loadCellsByLocker(resolvedLockerRef);
}

function resetLockerRegistryForm(): void {
  newLockerRef.value = "";
  newLockerAddress.value = "";
  newLockerHardwareEdgeUrl.value = "";
  newLockerCellCount.value = "24";
}

function openCreateLockerForm(): void {
  showCreateLockerForm.value = true;
  lockerRegistryActionError.value = "";
  lockerRegistryActionSuccess.value = "";
}

function cancelCreateLockerForm(): void {
  showCreateLockerForm.value = false;
  creatingLocker.value = false;
  lockerRegistryActionError.value = "";
  resetLockerRegistryForm();
}

async function createLocker(): Promise<void> {
  const lockerRef = newLockerRef.value.trim();
  const address = newLockerAddress.value.trim();
  const hardwareEdgeUrl = newLockerHardwareEdgeUrl.value.trim();
  const cellCount = Number.parseInt(newLockerCellCount.value.trim(), 10);

  if (!lockerRef || !address) {
    lockerRegistryActionError.value = "Укажите locker_ref и адрес нового постамата.";
    return;
  }
  if (!Number.isInteger(cellCount) || cellCount < 1 || cellCount > 200) {
    lockerRegistryActionError.value = "Число ячеек должно быть в диапазоне от 1 до 200.";
    return;
  }

  lockerRegistryActionError.value = "";
  lockerRegistryActionSuccess.value = "";
  creatingLocker.value = true;
  try {
    const response = await adminApi.createLocker({
      locker_ref: lockerRef,
      address,
      hardware_edge_url: hardwareEdgeUrl || undefined,
      cell_count: cellCount,
    });
    resetLockerRegistryForm();
    showCreateLockerForm.value = false;
    const edgeConnectionMessage = response.edge_connection?.message?.trim() ?? "";
    if (edgeConnectionMessage) {
      lockerRegistryActionSuccess.value = `Постамат ${response.locker_ref} добавлен. ${edgeConnectionMessage}`;
    } else {
      lockerRegistryActionSuccess.value = `Постамат ${response.locker_ref} добавлен.`;
    }
    await refreshLockers();
    await selectLocker(response.locker_ref);
  } catch (error) {
    lockerRegistryActionError.value = formatApiErrorMessage(
      error,
      "Не удалось добавить постамат."
    );
  } finally {
    creatingLocker.value = false;
  }
}

async function selectLocker(lockerRef: string): Promise<void> {
  selectedLockerRef.value = lockerRef;
  clearLockerCardDialogState();
  clearCellCardDialogState();
  const nextQuery: LocationQueryRaw = {
    ...route.query,
    locker_ref: lockerRef,
  };
  delete nextQuery[lockerDialogQueryKey];
  delete nextQuery[lockerHardwareDialogQueryKey];
  delete nextQuery[cellDialogQueryKey];
  delete nextQuery[productDialogQueryKey];
  delete nextQuery[productJournalEntryQueryKey];
  void router.replace({
    query: nextQuery,
  });
  await loadCellsByLocker(lockerRef);
}

async function removeSelectedLocker(): Promise<void> {
  if (!selectedLocker.value || deletingLocker.value) {
    return;
  }

  const locker = selectedLocker.value;
  if (
    !window.confirm(
      `Удалить постамат ${locker.locker_ref}? Это допустимо только для пустых dev-записей без операций.`
    )
  ) {
    return;
  }

  lockerRegistryActionError.value = "";
  lockerRegistryActionSuccess.value = "";
  deletingLocker.value = true;
  try {
    await adminApi.deleteLocker(locker.locker_ref);
    clearLockerCardDialogState();
    clearCellCardDialogState();
    lockerRegistryActionSuccess.value = `Постамат ${locker.locker_ref} удален.`;
    await refreshLockers();
  } catch (error) {
    lockerRegistryActionError.value = formatApiErrorMessage(
      error,
      "Не удалось удалить постамат."
    );
  } finally {
    deletingLocker.value = false;
  }
}

async function saveSelectedLockerRegistry(): Promise<void> {
  if (!selectedLocker.value || savingLockerRegistry.value) {
    return;
  }

  const address = selectedLockerAddressDraft.value.trim();
  if (!address) {
    lockerRegistryActionError.value = "Укажите адрес или описание постамата.";
    return;
  }

  lockerRegistryActionError.value = "";
  lockerRegistryActionSuccess.value = "";
  savingLockerRegistry.value = true;
  try {
    const response = await adminApi.updateLocker(
      selectedLocker.value.locker_ref,
      {
        address,
        hardware_edge_url: selectedLockerHardwareEdgeUrlDraft.value.trim(),
      },
    );
    lockerRegistryActionSuccess.value = `Настройки постамата ${response.locker_ref} сохранены.`;
    await refreshLockers();
    await selectLocker(response.locker_ref);
  } catch (error) {
    lockerRegistryActionError.value = formatApiErrorMessage(
      error,
      "Не удалось сохранить настройки постамата."
    );
  } finally {
    savingLockerRegistry.value = false;
  }
}

function openEdgeDeployDialog(): void {
  void router.replace({
    query: {
      ...route.query,
      [edgeDeployDialogQueryKey]: "1",
    },
  });
}

function closeEdgeDeployDialog(): void {
  const nextQuery = { ...route.query };
  delete nextQuery[edgeDeployDialogQueryKey];
  delete nextQuery[edgeDeploySessionQueryKey];
  delete nextQuery[edgeDeployOfflineDialogQueryKey];
  void router.replace({ query: nextQuery });
}

function updateEdgeDeploySessionId(sessionId: string | null): void {
  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [edgeDeployDialogQueryKey]: "1",
  };
  if (sessionId && sessionId.trim()) {
    nextQuery[edgeDeploySessionQueryKey] = sessionId.trim();
  } else {
    delete nextQuery[edgeDeploySessionQueryKey];
  }
  void router.replace({ query: nextQuery });
}

function updateEdgeDeployOfflineDialogOpen(open: boolean): void {
  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [edgeDeployDialogQueryKey]: "1",
  };
  if (edgeDeploySessionId.value.trim()) {
    nextQuery[edgeDeploySessionQueryKey] = edgeDeploySessionId.value.trim();
  }
  if (open) {
    nextQuery[edgeDeployOfflineDialogQueryKey] = "1";
  } else {
    delete nextQuery[edgeDeployOfflineDialogQueryKey];
  }
  void router.replace({ query: nextQuery });
}

async function openLockerCardDialog(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  const activeLockerId = readQueryValue(lockerDialogQueryKey);
  if (activeLockerId === selectedLocker.value.locker_id) {
    if (!isLockerCardDialogOpen.value) {
      await syncDialogsFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [lockerDialogQueryKey]: selectedLocker.value.locker_id,
  };
  delete nextQuery[lockerHardwareDialogQueryKey];
  delete nextQuery[cellDialogQueryKey];
  delete nextQuery[productDialogQueryKey];
  delete nextQuery[productJournalEntryQueryKey];
  await router.replace({ query: nextQuery });
}

function closeLockerCardDialog(): void {
  const activeLockerId = readQueryValue(lockerDialogQueryKey);
  if (activeLockerId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[lockerDialogQueryKey];
    delete nextQuery[lockerHardwareDialogQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }
  clearLockerCardDialogState();
}

function clearLockerCardDialogState(): void {
  isLockerCardDialogOpen.value = false;
  resetLockerTimelineState();
  resetDialogValidationState();
  lockerActionError.value = "";
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "";
  lockerKioskDisplayActionError.value = "";
  lockerKioskDisplayActionSuccess.value = "";
  lockerKioskServiceModeUntilDraft.value = "";
  runningLockerKioskDisplayAction.value = false;
  applyLockerHardwareSnapshot(defaultLockerHardwareConfigTemplate);
  captureLockerHardwareSavedBaseline(defaultLockerHardwareConfigTemplate);
  resetLockerHardwarePreviewState();
  resetLockerHardwareRawDraftState();
  closeLockerHardwareFieldHelpDialog();
  isLockerHardwareDialogOpen.value = false;
  lockerCommentText.value = "";
  lockerCardState.reset();
  lockerHardwareState.reset();
  lockerKioskDisplayState.reset();
}

async function openLockerHardwareDialog(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }
  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [lockerDialogQueryKey]: selectedLocker.value.locker_id,
    [lockerHardwareDialogQueryKey]: selectedLocker.value.locker_id,
  };
  await router.replace({ query: nextQuery });
}

function closeLockerHardwareDialog(): void {
  closeLockerHardwareFieldHelpDialog();
  closeLockerHardwareApplyConfirm();
  const nextQuery = { ...route.query };
  delete nextQuery[lockerHardwareDialogQueryKey];
  void router.replace({ query: nextQuery });
}

async function openCellCardDialog(cell: CellListItem): Promise<void> {
  const activeCellId = readQueryValue(cellDialogQueryKey);
  if (activeCellId === cell.cell_id) {
    if (!isCellCardDialogOpen.value) {
      await syncDialogsFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [cellDialogQueryKey]: cell.cell_id,
  };
  delete nextQuery[lockerDialogQueryKey];
  delete nextQuery[lockerHardwareDialogQueryKey];
  delete nextQuery[productDialogQueryKey];
  await router.replace({ query: nextQuery });
}

function closeCellCardDialog(): void {
  const activeCellId = readQueryValue(cellDialogQueryKey);
  if (activeCellId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[cellDialogQueryKey];
    delete nextQuery[productDialogQueryKey];
    delete nextQuery[productJournalEntryQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }
  clearCellCardDialogState();
}

function clearCellCardDialogState(): void {
  clearProductCardDialogState();
  isCellCardDialogOpen.value = false;
  resetCellTimelineState();
  resetDialogValidationState();
  selectedCellId.value = "";
  cellActionError.value = "";
  cellActionSuccess.value = "";
  cellCommentText.value = "";
  cellExpectedProductDraft.value = "";
  cellCardState.data.value = null;
  cellCardState.error.value = null;
}

function resetDialogValidationState(): void {
  dialogValidation.reset();
}

function openDialogValidation(
  issues: DialogValidationIssue[],
  options?: {
    title?: string;
    intro?: string;
  },
): void {
  dialogValidation.open(issues, options);
}

async function closeDialogValidation(): Promise<void> {
  const targetByField: Record<DialogValidationField, HTMLTextAreaElement | null> = {
    locker_comment: lockerCommentInputRef.value,
    cell_comment: cellCommentInputRef.value,
  };
  await dialogValidation.close((field) => targetByField[field]);
}

async function openProductCardDialog(productId: string, source: "expected" | "actual"): Promise<void> {
  if (!productId || selectedCellId.value.length === 0) {
    return;
  }

  const activeProductId = readQueryValue(productDialogQueryKey);
  if (activeProductId === productId) {
    if (!isProductCardDialogOpen.value) {
      await syncDialogsFromRoute();
    }
    return;
  }

  productDialogSource.value = source;
  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [productDialogQueryKey]: productId,
  };
  delete nextQuery[productJournalEntryQueryKey];
  await router.replace({ query: nextQuery });
}

function closeProductCardDialog(): void {
  const activeProductId = readQueryValue(productDialogQueryKey);
  if (activeProductId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[productDialogQueryKey];
    delete nextQuery[productJournalEntryQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }
  clearProductCardDialogState();
}

function clearProductCardDialogState(): void {
  clearProductJournalDialogState();
  isProductCardDialogOpen.value = false;
  resetProductTimelineState();
  selectedProductId.value = "";
  productCardState.data.value = null;
  productCardState.error.value = null;
  if (helpDialogScope.value === "product_dialog") {
    isHelpDialogOpen.value = false;
  }
}

function openPageHelpDialog(): void {
  helpDialogScope.value = "page";
  isHelpDialogOpen.value = true;
}

function openLockerDialogHelpDialog(): void {
  helpDialogScope.value = "locker_dialog";
  isHelpDialogOpen.value = true;
}

function openLockerHardwareDialogHelpDialog(): void {
  helpDialogScope.value = "locker_hardware_dialog";
  isHelpDialogOpen.value = true;
}

function openCellDialogHelpDialog(): void {
  helpDialogScope.value = "cell_dialog";
  isHelpDialogOpen.value = true;
}

function openProductDialogHelpDialog(): void {
  helpDialogScope.value = "product_dialog";
  isHelpDialogOpen.value = true;
}

function openProductJournalHelpDialog(): void {
  helpDialogScope.value = "product_journal_dialog";
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
}

function clearProductJournalDialogState(): void {
  isProductJournalDialogOpen.value = false;
  productJournalEntryNumber.value = 1;
  if (helpDialogScope.value === "product_journal_dialog") {
    isHelpDialogOpen.value = false;
  }
}

async function openProductJournalDialog(entryNumber = 1): Promise<void> {
  if (!selectedProductId.value || (productCard.value?.timeline_total ?? 0) === 0) {
    return;
  }

  await router.replace({
    query: {
      ...route.query,
      [productJournalEntryQueryKey]: String(entryNumber),
    },
  });
}

function closeProductJournalDialog(): void {
  const activeEntry = readQueryValue(productJournalEntryQueryKey);
  if (activeEntry.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[productJournalEntryQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }

  clearProductJournalDialogState();
}

function navigateProductJournal(offset: -1 | 1): void {
  const total = productCard.value?.timeline_total ?? productTimeline.value.length;
  const nextEntry = clampTimelineEntryNumber(productJournalEntryNumber.value + offset, total);
  if (nextEntry === null || nextEntry === productJournalEntryNumber.value) {
    return;
  }

  void router.replace({
    query: {
      ...route.query,
      [productJournalEntryQueryKey]: String(nextEntry),
    },
  });
}

async function syncProductJournalDialogFromRoute(
  productId: string,
  requestedEntryNumber: number | null,
): Promise<void> {
  if (!requestedEntryNumber) {
    clearProductJournalDialogState();
    return;
  }

  isProductJournalDialogOpen.value = true;

  const timelineTotal = productCard.value?.timeline_total ?? 0;
  const displayedEventsCount = productTimeline.value.length;
  const needsFullTimeline = timelineTotal > displayedEventsCount;

  if (needsFullTimeline && productTimelineMode.value !== "all" && !productTimelineLoadingAll.value) {
    productTimelineLoadingAll.value = true;
    try {
      await loadProductCard(productId, "all");
    } finally {
      productTimelineLoadingAll.value = false;
    }
  }

  const resolvedTotal = productCard.value?.timeline_total ?? 0;
  const resolvedEntryNumber = clampTimelineEntryNumber(requestedEntryNumber, resolvedTotal);

  if (resolvedEntryNumber === null) {
    clearProductJournalDialogState();
    const nextQuery = { ...route.query };
    delete nextQuery[productJournalEntryQueryKey];
    await router.replace({ query: nextQuery });
    return;
  }

  productJournalEntryNumber.value = resolvedEntryNumber;
  if (resolvedEntryNumber !== requestedEntryNumber) {
    await router.replace({
      query: {
        ...route.query,
        [productJournalEntryQueryKey]: String(resolvedEntryNumber),
      },
    });
  }
}

async function syncDialogsFromRoute(): Promise<void> {
  if (syncingDialogsFromRoute.value) {
    return;
  }

  syncingDialogsFromRoute.value = true;

  try {
    const shouldOpenEdgeDeployDialog = readQueryValue(edgeDeployDialogQueryKey) === "1";
    if (!shouldOpenEdgeDeployDialog && readQueryValue(edgeDeploySessionQueryKey).length > 0) {
      const nextQuery = { ...route.query };
      delete nextQuery[edgeDeploySessionQueryKey];
      delete nextQuery[edgeDeployOfflineDialogQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    if (!shouldOpenEdgeDeployDialog && readQueryValue(edgeDeployOfflineDialogQueryKey).length > 0) {
      const nextQuery = { ...route.query };
      delete nextQuery[edgeDeployOfflineDialogQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    const routeLockerRef = readLockerRefFromQuery();
    if (routeLockerRef.length > 0 && routeLockerRef !== selectedLockerRef.value) {
      const hasLocker = lockers.value.some((locker) => locker.locker_ref === routeLockerRef);
      if (hasLocker) {
        selectedLockerRef.value = routeLockerRef;
        await loadCellsByLocker(routeLockerRef);
      }
    }

    const routeCellDialogId = readQueryValue(cellDialogQueryKey);
    const rawJournalEntry = readQueryValue(productJournalEntryQueryKey);
    const routeJournalEntry = readProductJournalEntryFromQuery();
    if (rawJournalEntry.length > 0 && !routeJournalEntry) {
      const nextQuery = { ...route.query };
      delete nextQuery[productJournalEntryQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }
    if (routeCellDialogId.length > 0) {
      if (readQueryValue(lockerDialogQueryKey).length > 0) {
        const nextQuery = { ...route.query };
        delete nextQuery[lockerDialogQueryKey];
        delete nextQuery[lockerHardwareDialogQueryKey];
        await router.replace({ query: nextQuery });
        return;
      }

      const targetCell = matrixCells.value.find((cell) => cell.cell_id === routeCellDialogId);
      if (!targetCell) {
        clearCellCardDialogState();
        const nextQuery = { ...route.query };
        delete nextQuery[cellDialogQueryKey];
        delete nextQuery[productDialogQueryKey];
        delete nextQuery[productJournalEntryQueryKey];
        await router.replace({ query: nextQuery });
        return;
      }

      clearLockerCardDialogState();
      if (!(isCellCardDialogOpen.value && selectedCellId.value === routeCellDialogId)) {
        resetCellTimelineState();
        selectedCellId.value = routeCellDialogId;
        cellActionError.value = "";
        cellActionSuccess.value = "";
        cellCommentText.value = "";
        isCellCardDialogOpen.value = true;
        await loadCellCard(routeCellDialogId);
      }

      const routeProductDialogId = readQueryValue(productDialogQueryKey);
      if (routeProductDialogId.length > 0) {
        const expectedProductId = targetCell.expected_product?.product_id ?? "";
        const actualProductId = targetCell.actual_product?.product_id ?? "";
        const isExpected = expectedProductId === routeProductDialogId;
        const isActual = actualProductId === routeProductDialogId;

        if (!isExpected && !isActual) {
          clearProductCardDialogState();
          const nextQuery = { ...route.query };
          delete nextQuery[productDialogQueryKey];
          delete nextQuery[productJournalEntryQueryKey];
          await router.replace({ query: nextQuery });
          return;
        }

        const source: "expected" | "actual" = isExpected ? "expected" : "actual";
        productDialogSource.value = source;
        const desiredTimelineMode: "preview" | "all" = routeJournalEntry ? "all" : "preview";
        if (!(isProductCardDialogOpen.value && selectedProductId.value === routeProductDialogId)) {
          resetProductTimelineState();
          clearProductJournalDialogState();
          selectedProductId.value = routeProductDialogId;
          isProductCardDialogOpen.value = true;
          await loadProductCard(routeProductDialogId, desiredTimelineMode);
          await syncProductJournalDialogFromRoute(routeProductDialogId, routeJournalEntry);
          return;
        }

        if (!productCardState.data.value && !productCardState.loading.value) {
          await loadProductCard(routeProductDialogId, desiredTimelineMode);
        }
        await syncProductJournalDialogFromRoute(routeProductDialogId, routeJournalEntry);
      } else {
        clearProductCardDialogState();
      }
      return;
    }

    clearCellCardDialogState();
    if (readQueryValue(productDialogQueryKey).length > 0 || routeJournalEntry) {
      const nextQuery = { ...route.query };
      delete nextQuery[productDialogQueryKey];
      delete nextQuery[productJournalEntryQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    const routeLockerDialogId = readQueryValue(lockerDialogQueryKey);
    if (routeLockerDialogId.length > 0) {
      const targetLocker = lockers.value.find((locker) => locker.locker_id === routeLockerDialogId);
      if (!targetLocker) {
        clearLockerCardDialogState();
        const nextQuery = { ...route.query };
        delete nextQuery[lockerDialogQueryKey];
        delete nextQuery[lockerHardwareDialogQueryKey];
        await router.replace({ query: nextQuery });
        return;
      }

      if (selectedLockerRef.value !== targetLocker.locker_ref) {
        selectedLockerRef.value = targetLocker.locker_ref;
        await loadCellsByLocker(targetLocker.locker_ref);
      }

      if (route.query.locker_ref !== targetLocker.locker_ref) {
        await router.replace({
          query: {
            ...route.query,
            locker_ref: targetLocker.locker_ref,
          },
        });
        return;
      }

      if (!(isLockerCardDialogOpen.value && selectedLocker.value?.locker_id === routeLockerDialogId)) {
        resetLockerTimelineState();
        lockerActionError.value = "";
        lockerCommentText.value = "";
        isLockerCardDialogOpen.value = true;
        await loadLockerCard(routeLockerDialogId);
      }
      const routeLockerHardwareDialogId = readQueryValue(lockerHardwareDialogQueryKey);
      isLockerHardwareDialogOpen.value = routeLockerHardwareDialogId === routeLockerDialogId;
      return;
    }

    if (readQueryValue(lockerHardwareDialogQueryKey).length > 0) {
      const nextQuery = { ...route.query };
      delete nextQuery[lockerHardwareDialogQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    clearLockerCardDialogState();
    clearProductCardDialogState();
  } finally {
    syncingDialogsFromRoute.value = false;
  }
}

function sanitizeHelpInline(value: string): string {
  return value.replace(/`/g, "").replace(/\*\*/g, "").trim();
}

function parseHelpSections(raw: string): HelpSection[] {
  const lines = raw.split("\n").map((line) => line.trim());
  const sections: HelpSection[] = [];
  let current: HelpSection | null = null;

  for (const line of lines) {
    if (line.length === 0) {
      continue;
    }

    if (
      line.startsWith("Дата:") ||
      line.startsWith("Статус:") ||
      line.startsWith("Фаза:") ||
      line.startsWith("Связанные документы:") ||
      line.startsWith("## Сноски") ||
      line.startsWith("Разделы ") ||
      line.startsWith("[^")
    ) {
      continue;
    }

    if (line.startsWith("# ")) {
      continue;
    }

    if (line.startsWith("## ")) {
      if (current) {
        sections.push(current);
      }
      current = {
        title: sanitizeHelpInline(line.replace(/^##\s+/, "")),
        paragraphs: [],
        bullets: [],
        steps: [],
      };
      continue;
    }

    if (!current) {
      current = {
        title: "Общее",
        paragraphs: [],
        bullets: [],
        steps: [],
      };
    }

    if (/^\d+\.\s+/.test(line)) {
      current.steps.push(sanitizeHelpInline(line.replace(/^\d+\.\s+/, "")));
      continue;
    }

    if (line.startsWith("- ")) {
      current.bullets.push(sanitizeHelpInline(line.replace(/^- /, "")));
      continue;
    }

    current.paragraphs.push(sanitizeHelpInline(line));
  }

  if (current) {
    sections.push(current);
  }

  return sections;
}

function helpCellStatusIconPaths(status: HelpCellStatusLegend["key"]): readonly string[] {
  switch (status) {
    case "ready":
      return ["M4.75 12a7.25 7.25 0 1 0 14.5 0a7.25 7.25 0 1 0-14.5 0", "M8.9 12.1l2.1 2.1 4.1-4.1"];
    case "reserved":
      return ["M12 7v5l3 2", "M21 12a9 9 0 1 1-9-9"];
    case "dispensed":
      return ["M4.75 12a7.25 7.25 0 1 0 14.5 0a7.25 7.25 0 1 0-14.5 0", "M8.5 12h7", "M12.5 9l3 3-3 3"];
    case "empty":
      return ["M4.5 4.5h15v15h-15z", "M4.5 10h15", "M10 4.5v15"];
    default:
      return ["M12 4.75L20 19H4z", "M12 9v4"];
  }
}

function helpDoorStatusIconPaths(state: HelpDoorStatusLegend["key"]): readonly string[] {
  if (state === "open") {
    return ["M5 4.5h8v15H5z", "M13 7.5h6v9h-6", "M14.75 12h.01"];
  }
  return ["M5 4.5h14v15H5z", "M9 4.5v15", "M9.75 12h.01"];
}

onMounted(async () => {
  await Promise.all([refreshLockers(), loadProductsCatalog()]);
  await syncDialogsFromRoute();
});

useGlobalRefresh(async ({ reason }) => {
  await Promise.all([refreshLockers(), loadProductsCatalog()]);
  await syncDialogsFromRoute();
  if (isLockerCardDialogOpen.value && selectedLocker.value) {
    if (
      reason === "auto" &&
      (
        lockerHardwareHasUnsavedDraft.value ||
        isLockerHardwareApplyConfirmOpen.value ||
        isLockerHardwareApplyBackupConfirmOpen.value
      )
    ) {
      return;
    }
    await loadLockerCard(selectedLocker.value.locker_id);
  }
  if (isCellCardDialogOpen.value && selectedCellId.value.length > 0) {
    await loadCellCard(selectedCellId.value);
  }
  if (isProductCardDialogOpen.value && selectedProductId.value.length > 0) {
    await loadProductCard(selectedProductId.value, isProductJournalDialogOpen.value ? "all" : "preview");
  }
});

watch(
  () => [
    route.query.locker_ref,
    route.query[lockerDialogQueryKey],
    route.query[lockerHardwareDialogQueryKey],
    route.query[cellDialogQueryKey],
    route.query[productDialogQueryKey],
    route.query[productJournalEntryQueryKey],
    route.query[edgeDeployDialogQueryKey],
    route.query[edgeDeploySessionQueryKey],
    route.query[edgeDeployOfflineDialogQueryKey],
  ],
  () => {
    void syncDialogsFromRoute();
  },
);

const lockers = computed(() => lockersState.data.value?.items ?? []);
const selectedLocker = computed(() => lockers.value.find((locker) => locker.locker_ref === selectedLockerRef.value) ?? null);
const hasSelectedLockerRegistryChanges = computed(() => {
  if (!selectedLocker.value) {
    return false;
  }
  return (
    selectedLockerAddressDraft.value.trim() !== selectedLocker.value.address
    || selectedLockerHardwareEdgeUrlDraft.value.trim() !== (selectedLocker.value.hardware_edge_url ?? "")
  );
});
const matrixCells = computed(() =>
  [...(cellsState.data.value?.items ?? [])].sort((left, right) => left.cell_number - right.cell_number),
);
const selectedCell = computed(() => matrixCells.value.find((cell) => cell.cell_id === selectedCellId.value) ?? null);

function closeBuyerQrPrintWindow(printWindow: Window | null): void {
  if (!printWindow) {
    return;
  }
  try {
    printWindow.close();
  } catch {
    // Ignore close errors from browser sandbox policies.
  }
}

async function printSelectedLockerBuyerQrs(): Promise<void> {
  if (!selectedLocker.value || matrixCells.value.length === 0 || printingLockerBuyerQrs.value) {
    return;
  }

  buyerQrActionError.value = "";

  const printWindow = window.open("about:blank", "_blank", "width=1080,height=860");
  if (!printWindow) {
    buyerQrActionError.value = "Браузер заблокировал окно печати. Разрешите всплывающие окна и повторите.";
    return;
  }

  printingLockerBuyerQrs.value = true;
  try {
    const { buildQrCodeSvg } = await import("@/lib/qr-code");
    const qrItems = await Promise.all(
      matrixCells.value.map(async (cell) => {
        const target = buildBuyerCellQrTarget({
          cellNumber: cell.cell_number,
          lockerId: cell.locker_id,
          storefrontBaseUrl: appConfig.storefrontBaseUrl,
          coreApiBaseUrl: appConfig.coreApiBaseUrl,
        });
        const qrSvgMarkup = await buildQrCodeSvg(target.url);
        return {
          cellLabel: target.cellLabel,
          qrSvgMarkup,
          targetUrl: target.url,
          mode: target.mode,
        };
      }),
    );

    const printHtml = buildBuyerLockerQrSheetPrintHtml({
      lockerRef: selectedLocker.value.locker_ref,
      lockerAddress: selectedLocker.value.address,
      mode: qrItems[0]?.mode ?? "core_api_fallback",
      items: qrItems.map((item) => ({
        cellLabel: item.cellLabel,
        qrSvgMarkup: item.qrSvgMarkup,
        targetUrl: item.targetUrl,
      })),
    });

    printWindow.document.open();
    printWindow.document.write(printHtml);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => {
      try {
        printWindow.print();
      } catch {
        buyerQrActionError.value = "Не удалось автоматически открыть печать. Используйте Ctrl/Cmd+P в окне QR-листа.";
      }
    }, 180);
  } catch (error) {
    closeBuyerQrPrintWindow(printWindow);
    buyerQrActionError.value =
      error instanceof Error ? error.message : "Не удалось сформировать печатный лист QR-кодов ячеек.";
  } finally {
    printingLockerBuyerQrs.value = false;
  }
}

const products = computed(() => productsState.data.value?.items ?? []);
const activeProducts = computed(() =>
  [...products.value]
    .filter((item) => item.is_active)
    .sort((left, right) => left.name.localeCompare(right.name, "ru")),
);
const productsById = computed(() => new Map(products.value.map((item) => [item.product_id, item] as const)));
const isEdgeDeployDialogOpen = computed(() => readQueryValue(edgeDeployDialogQueryKey) === "1");
const edgeDeploySessionId = computed(() => readQueryValue(edgeDeploySessionQueryKey));
const isEdgeDeployOfflineDialogOpen = computed(() => readQueryValue(edgeDeployOfflineDialogQueryKey) === "1");
const selectedCellExpectedProductId = computed(() => selectedCell.value?.expected_product?.product_id ?? "");
const normalizedCellExpectedProductDraft = computed(() => cellExpectedProductDraft.value.trim());
const hasCellExpectedProductChanges = computed(() => {
  if (!selectedCell.value) {
    return false;
  }
  return selectedCellExpectedProductId.value !== normalizedCellExpectedProductDraft.value;
});
const expectedProductPreview = computed<CellProductPreview | null>(() => {
  if (!selectedCell.value?.expected_product) {
    return null;
  }
  const fromCell = selectedCell.value.expected_product;
  const fromCatalog = productsById.value.get(fromCell.product_id);
  return {
    product_id: fromCell.product_id,
    sku: fromCatalog?.sku ?? fromCell.sku,
    name: fromCatalog?.name ?? fromCell.name,
    image_url: fromCatalog?.image_url,
    description_text: fromCatalog?.description_text,
    price_minor: fromCatalog?.price_minor,
    currency_code: fromCatalog?.currency_code,
    is_active: fromCatalog?.is_active,
  };
});
const actualProductPreview = computed<CellProductPreview | null>(() => {
  if (!selectedCell.value?.actual_product) {
    return null;
  }
  const fromCell = selectedCell.value.actual_product;
  const fromCatalog = productsById.value.get(fromCell.product_id);
  return {
    product_id: fromCell.product_id,
    sku: fromCatalog?.sku ?? fromCell.sku,
    name: fromCatalog?.name ?? fromCell.name,
    image_url: fromCatalog?.image_url,
    description_text: fromCatalog?.description_text,
    price_minor: fromCatalog?.price_minor,
    currency_code: fromCatalog?.currency_code,
    is_active: fromCatalog?.is_active,
  };
});
const lockerCard = computed(() => lockerCardState.data.value?.card ?? null);
const lockerHardware = computed(() => lockerHardwareState.data.value ?? null);
const lockerKioskDisplay = computed(() => lockerKioskDisplayState.data.value ?? null);
const lockerKioskDisplayBusy = computed(
  () => lockerKioskDisplayState.loading.value || runningLockerKioskDisplayAction.value,
);
const lockerCardFieldEntries = computed(() => {
  if (!lockerCard.value) {
    return [];
  }

  return Object.entries(lockerCard.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
const lockerTimeline = computed(() => lockerCard.value?.timeline ?? []);
const lockerHardwareDiscoveredPorts = computed(() => lockerHardware.value?.apply.discovered_ports ?? []);
const lockerHardwareHistory = computed(() => lockerHardware.value?.history ?? []);
const lockerHardwareMappingsCellCount = computed(() => resolveLockerHardwareMappingsCellCount());
const lockerHardwareMappingsRows = computed(() => {
  const outputByCanonicalCell = new Map<string, number | null>();
  lockerHardwareFormConfig.value.locks.cell_mappings.forEach((item) => {
    const parsedCellNumber = parseHardwareCellNumber(item.cell_id);
    if (parsedCellNumber === null || parsedCellNumber > lockerHardwareMappingsCellCount.value) {
      return;
    }
    outputByCanonicalCell.set(toCanonicalHardwareCellId(parsedCellNumber), item.physical_output);
  });

  return Array.from({ length: lockerHardwareMappingsCellCount.value }, (_, index) => {
    const cellNumber = index + 1;
    const canonicalCellId = toCanonicalHardwareCellId(cellNumber);
    const fallbackOutput = outputByCanonicalCell.get(canonicalCellId);
    return {
      canonicalCellId,
      displayCellId: `C${cellNumber}`,
      outputDraft: lockerHardwareMappingOutputDrafts.value[canonicalCellId]
        ?? (typeof fallbackOutput === "number" ? String(fallbackOutput) : String(cellNumber)),
    };
  });
});
const lockerHardwarePreservedMappingsUnknownFields = computed<HardwareUnknownFieldEntry[]>(() =>
  lockerHardwarePreservedCellMappings.value
    .map((item, index) => {
      const cellNumber = parseHardwareCellNumber(item.cell_id);
      const canonicalCellId = cellNumber === null ? item.cell_id.trim() : toCanonicalHardwareCellId(cellNumber);
      if (!canonicalCellId) {
        return null;
      }
      const payload: Record<string, unknown> = { cell_id: canonicalCellId };
      if (typeof item.physical_output === "number") {
        payload.physical_output = item.physical_output;
      }
      return {
        path: `$.locks.cell_mappings[${lockerHardwareMappingsCellCount.value + index}]`,
        raw_json: JSON.stringify(payload, null, 2),
      };
    })
    .filter((entry): entry is HardwareUnknownFieldEntry => Boolean(entry)),
);
const lockerHardwareDesiredConfig = computed<Record<string, unknown>>(() => (lockerHardware.value?.desired.config ?? {}) as Record<string, unknown>);
const lockerHardwareAppliedConfig = computed<Record<string, unknown>>(() => (lockerHardware.value?.applied.config ?? {}) as Record<string, unknown>);
const lockerHardwareRuntimeDesiredConfig = computed<Record<string, unknown>>(() => {
  const runtime = asRecord(lockerHardware.value?.runtime);
  const desired = asRecord(runtime?.desired);
  return (asRecord(desired?.config) ?? {}) as Record<string, unknown>;
});
const lockerHardwareRuntimeAppliedConfig = computed<Record<string, unknown>>(() => {
  const runtime = asRecord(lockerHardware.value?.runtime);
  const applied = asRecord(runtime?.applied);
  return (asRecord(applied?.config) ?? {}) as Record<string, unknown>;
});
const lockerHardwareEdgeAppliedConfig = computed<Record<string, unknown>>(() => {
  if (Object.keys(lockerHardwareRuntimeAppliedConfig.value).length > 0) {
    return lockerHardwareRuntimeAppliedConfig.value;
  }
  return lockerHardwareAppliedConfig.value;
});
const lockerHardwareRuntimeDesiredRevision = computed(() => {
  const runtime = asRecord(lockerHardware.value?.runtime);
  const desired = asRecord(runtime?.desired);
  return typeof desired?.revision === "string" ? desired.revision : "—";
});
const lockerHardwareRuntimeAppliedRevision = computed(() => {
  const runtime = asRecord(lockerHardware.value?.runtime);
  const applied = asRecord(runtime?.applied);
  if (typeof applied?.revision === "string") {
    return applied.revision;
  }
  return lockerHardware.value?.applied.revision ?? "—";
});
const lockerHardwarePreviewBaseConfig = computed<Record<string, unknown>>(() => {
  if (lockerHardwarePreviewCompareBase.value === "core_desired") {
    return lockerHardwareDesiredConfig.value;
  }
  if (lockerHardwarePreviewCompareBase.value === "edge_applied") {
    return lockerHardwareEdgeAppliedConfig.value;
  }
  return lockerHardwareRuntimeDesiredConfig.value;
});
const lockerHardwarePreviewBaseHasData = computed(() => Object.keys(lockerHardwarePreviewBaseConfig.value).length > 0);
const lockerHardwarePreviewBaseLabel = computed(() => {
  if (lockerHardwarePreviewCompareBase.value === "core_desired") {
    return "Центр (целевая)";
  }
  if (lockerHardwarePreviewCompareBase.value === "edge_applied") {
    return "Постамат (текущая)";
  }
  return "Постамат (ожидаемая)";
});
const lockerHardwarePreviewDefaultCompareBase = computed<HardwareCompareBase>(() => {
  if (lockerHardwarePreviewAction.value === "save") {
    return "core_desired";
  }
  if (Object.keys(lockerHardwareRuntimeDesiredConfig.value).length > 0) {
    return "edge_desired";
  }
  if (Object.keys(lockerHardwareEdgeAppliedConfig.value).length > 0) {
    return "edge_applied";
  }
  return "core_desired";
});
const lockerHardwarePayloadBuild = computed(() =>
  buildHardwareConfigPayload(
    lockerHardwareFormConfig.value,
    [...lockerHardwareUnknownFields.value, ...lockerHardwarePreservedMappingsUnknownFields.value],
  ),
);
const lockerHardwareRawDraftSyncSource = computed(() => {
  const payload = lockerHardwarePayloadBuild.value.payload ?? serializeHardwareFormConfig(lockerHardwareFormConfig.value);
  return prettyHardwareConfig(payload);
});
const lockerHardwareLocalIssues = computed(() => [
  ...validateHardwareForm(lockerHardwareFormConfig.value),
  ...lockerHardwarePayloadBuild.value.issues,
]);
const lockerHardwarePreviewOutgoingConfig = computed<Record<string, unknown>>(() =>
  lockerHardwarePreviewValidatedConfig.value ?? lockerHardwarePayloadBuild.value.payload ?? {},
);
const lockerHardwareDraftSerialized = computed(() =>
  lockerHardwarePayloadBuild.value.payload
    ? stableHardwareConfigString(lockerHardwarePayloadBuild.value.payload)
    : "__invalid_hardware_payload__",
);
const lockerHardwareDraftMatchesDesired = computed(() => {
  return lockerHardwareDraftSerialized.value === lockerHardwareSavedBaselineSerialized.value;
});
const lockerHardwareHasUnsavedDraft = computed(() => {
  return !lockerHardwareDraftMatchesDesired.value;
});
const lockerHardwareDraftStatus = computed(() =>
  resolveHardwareDraftStatus({
    hasUnsavedChanges: lockerHardwareHasUnsavedDraft.value,
    applyStatus: lockerHardware.value?.apply.status,
  }),
);
const lockerHardwareDraftStatusLabel = computed(() => hardwareDraftStatusLabel(lockerHardwareDraftStatus.value));
const lockerHardwareDraftStatusTone = computed<"neutral" | "warning" | "ok" | "critical">(() => {
  if (lockerHardwareDraftStatus.value === "dirty") {
    return "warning";
  }
  if (lockerHardwareDraftStatus.value === "applied") {
    return "ok";
  }
  if (lockerHardwareDraftStatus.value === "failed") {
    return "critical";
  }
  return "neutral";
});
const lockerHardwareRuntimeConfigAvailable = computed(() => Object.keys(lockerHardwareRuntimeDesiredConfig.value).length > 0);
const lockerHardwarePreviewDiffItems = computed(() =>
  diffHardwareConfigValues(lockerHardwarePreviewBaseConfig.value, lockerHardwarePreviewOutgoingConfig.value),
);
const lockerHardwarePreviewBasePretty = computed(() => prettyHardwareConfig(lockerHardwarePreviewBaseConfig.value));
const lockerHardwarePreviewOutgoingPretty = computed(() => prettyHardwareConfig(lockerHardwarePreviewOutgoingConfig.value));
const lockerHardwarePreviewIssuesText = computed(() => {
  if (lockerHardwareLocalIssues.value.length === 0) {
    return "Локальная проверка формы не нашла проблем.";
  }
  return `Локальная проверка нашла ${lockerHardwareLocalIssues.value.length} проблем(ы).`;
});
const lockerHardwarePreviewBackendText = computed(() => {
  switch (lockerHardwarePreviewValidationState.value) {
    case "checking":
      return "Backend-проверка выполняется.";
    case "valid":
      return "Backend подтвердил конфигурацию и вернул нормализованный payload.";
    case "invalid":
      if (lockerHardwarePreviewValidationMessages.value.length === 0) {
        return "Backend-проверка пропущена, пока форма локально не собирается в корректный JSON.";
      }
      return `Backend нашел ${lockerHardwarePreviewValidationMessages.value.length} проблем(ы).`;
    case "error":
      return "Backend-проверка не завершилась из-за ошибки сети или API.";
    case "idle":
    default:
      return "Backend-проверка еще не запускалась.";
  }
});
const lockerHardwarePreviewDiffSummary = computed(() => lockerHardwarePreviewDiffItems.value.map((item) => ({
  key: item.path,
  path: formatHardwarePathLabel(item.path),
  rawPath: item.path,
  before: formatHardwarePreviewValue(item.before),
  after: formatHardwarePreviewValue(item.after),
})));
const lockerHardwarePreviewToggleButtonText = computed(() => {
  if (isCompactJsonViewport.value) {
    return "Открыть сравнение";
  }
  return lockerHardwarePreviewMode.value === "compact" ? "Показать JSON" : "Скрыть JSON";
});
const lockerHardwarePreviewShowsInlineCompare = computed(() => lockerHardwarePreviewMode.value === "full" && !isCompactJsonViewport.value);
const lockerHardwareRawDraftHintText = computed(() => {
  if (lockerHardwareRawDraftParseError.value) {
    return lockerHardwareRawDraftParseError.value;
  }
  if (lockerHardwareRawDraftDirty.value) {
    return "Есть непримененные изменения черновика. Для сохранения и отправки сначала нажмите «Применить в форму» или «Отменить изменения».";
  }
  if (!lockerHardwareRawDraftEditingEnabled.value) {
    return "Сейчас открыт режим просмотра. Чтобы изменить JSON вручную, включите «Редактировать JSON».";
  }
  return "Черновик синхронизирован с текущей формой.";
});
const lockerHardwarePreviewBusy = computed(() => savingLockerHardware.value || applyingLockerHardware.value);
const lockerHardwareMainActionsBlockedByRawDraft = computed(() => lockerHardwareRawDraftDirty.value);
const lockerHardwarePreviewRequiresBackup = computed(() => lockerHardwarePreviewAction.value === "apply");
const lockerHardwareCanConfirmPreviewAction = computed(() => {
  return (
    !lockerHardwarePreviewBusy.value &&
    lockerHardwareLocalIssues.value.length === 0 &&
    lockerHardwarePreviewValidationState.value === "valid" &&
    Boolean(lockerHardwarePreviewValidatedConfig.value) &&
    (!lockerHardwarePreviewRequiresBackup.value || lockerHardwarePreviewBackupState.value === "ready")
  );
});
const lockerHardwarePreviewBackupSummary = computed(() => {
  switch (lockerHardwarePreviewBackupState.value) {
    case "downloading":
      return {
        tone: "slate",
        text: "Скачиваем текущую конфигурацию постамата перед отправкой.",
      };
    case "ready":
      return {
        tone: "emerald",
        text: "Резервная копия текущей конфигурации постамата скачана. Теперь можно подтвердить отправку.",
      };
    case "error":
      return {
        tone: "rose",
        text: lockerHardwarePreviewBackupError.value || "Не удалось скачать резервную копию текущей конфигурации постамата.",
      };
    case "idle":
    default:
      return {
        tone: "amber",
        text: "Перед отправкой сначала скачайте текущую конфигурацию постамата.",
      };
  }
});
const locksUsesCustomBaudRate = computed(() => !isStandardBaudRate(lockerHardwareFormConfig.value.locks.serial.baud_rate));
const scannerUsesCustomBaudRate = computed(() => !isStandardBaudRate(lockerHardwareFormConfig.value.scanner.serial.baud_rate));
const lockerHardwareSummary = computed(() => {
  if (!lockerHardware.value) {
    return {
      desiredRevision: "—",
      runtimeDesiredRevision: "—",
      appliedRevision: "—",
      runtimeAppliedRevision: "—",
      applyStatus: "pending",
      lastEdgeSyncAt: "—",
    };
  }

  return {
    desiredRevision: lockerHardware.value.desired.revision ?? "—",
    runtimeDesiredRevision: lockerHardwareRuntimeDesiredRevision.value,
    appliedRevision: lockerHardware.value.applied.revision ?? "—",
    runtimeAppliedRevision: lockerHardwareRuntimeAppliedRevision.value,
    applyStatus: lockerHardware.value.apply.status,
    lastEdgeSyncAt: lockerHardware.value.last_edge_sync_at ? formatDateTime(lockerHardware.value.last_edge_sync_at) : "—",
  };
});
const lockerKioskDisplaySummary = computed(() => {
  const display = lockerKioskDisplay.value;
  if (!display) {
    return {
      desiredLabel: "—",
      effectiveLabel: "—",
      statusTone: "neutral" as const,
      lastHeartbeatAt: "—",
      serviceModeUntil: "—",
      latestCommandLabel: "—",
    };
  }
  const latestCommand = display.latest_command;
  return {
    desiredLabel: display.desired_enabled ? "Включен" : "Отключен",
    effectiveLabel: kioskDisplayStatusLabel(display.effective_status),
    statusTone: kioskDisplayStatusTone(display.effective_status),
    lastHeartbeatAt: display.last_heartbeat_at ? formatDateTime(display.last_heartbeat_at) : "—",
    serviceModeUntil: display.service_mode_until ? formatDateTime(display.service_mode_until) : "—",
    latestCommandLabel: latestCommand
      ? `${latestCommand.action} · ${kioskDisplayCommandStatusLabel(latestCommand.status)}`
      : "—",
  };
});
const isLockerHardwareInitialLoading = computed(
  () => lockerHardwareState.loading.value && !lockerHardwareState.hasSettledOnce.value,
);
const isLockerKioskDisplayInitialLoading = computed(
  () => lockerKioskDisplayState.loading.value && !lockerKioskDisplayState.hasSettledOnce.value,
);
const isLockerHardwareRefreshing = computed(
  () => lockerHardwareState.loading.value && lockerHardwareState.hasSettledOnce.value,
);
const lockerHardwarePreviewDialogTitle = computed(() =>
  lockerHardwarePreviewAction.value === "save" ? "Сохранить конфигурацию" : "Отправить конфигурацию в постамат",
);
const lockerHardwarePreviewDialogIntro = computed(() =>
  lockerHardwarePreviewAction.value === "save"
    ? "Действие проверит локальные изменения, покажет diff, затем сохранит целевую конфигурацию без немедленного применения на устройстве."
    : "Действие сначала проверит форму, затем потребует резервную копию текущей конфигурации постамата, после чего сохранит конфигурацию и отправит ее на устройство через apply.",
);
const lockerHardwarePreviewConfirmButtonText = computed(() =>
  lockerHardwarePreviewAction.value === "save"
    ? (savingLockerHardware.value ? "Сохраняю..." : "Подтвердить сохранение")
    : (applyingLockerHardware.value ? "Отправляю..." : "Подтвердить отправку"),
);
const lockerHardwareFieldHelpMeta = computed(() => {
  return lockerHardwareFieldHelpPath.value ? hardwareFieldMeta(lockerHardwareFieldHelpPath.value) : null;
});
const lockerHardwareFieldHelpTitle = computed(() => {
  if (lockerHardwareFieldHelpMeta.value) {
    return lockerHardwareFieldHelpMeta.value.label;
  }
  if (lockerHardwareFieldHelpFallbackLabel.value) {
    return lockerHardwareFieldHelpFallbackLabel.value;
  }
  return "Подсказка по полю";
});
const lockerHardwareFieldHelpText = computed(() => {
  if (lockerHardwareFieldHelpMeta.value) {
    return lockerHardwareFieldHelpMeta.value.tooltip;
  }
  return lockerHardwareFieldHelpFallbackText.value;
});

function hardwareFieldMeta(path: string) {
  return hardwareConfigFieldMeta[path];
}

function hardwareFieldLabel(path: string): string {
  return hardwareFieldMeta(path)?.label ?? path;
}

function hardwareFieldTooltip(path: string): string {
  const meta = hardwareFieldMeta(path);
  if (!meta) {
    return path;
  }
  const parts = [meta.tooltip];
  if (meta.whenToChange) {
    parts.push(`Когда менять: ${meta.whenToChange}`);
  }
  return parts.join(" ");
}

function hardwareFieldPlaceholder(path: string): string {
  return hardwareFieldMeta(path)?.placeholder ?? "";
}

function hardwareFieldHelper(path: string): string {
  return hardwareFieldMeta(path)?.helperText ?? hardwareFieldMeta(path)?.whenToChange ?? "";
}

function openLockerHardwareFieldHelp(path: string): void {
  if (!hardwareFieldMeta(path)) {
    return;
  }
  lockerHardwareFieldHelpPath.value = path;
  lockerHardwareFieldHelpFallbackLabel.value = "";
  lockerHardwareFieldHelpFallbackText.value = "";
  isLockerHardwareFieldHelpDialogOpen.value = true;
}

function openLockerHardwareFieldHelpFromTooltip(tooltipText: string, fallbackLabel: string): void {
  const matchedPath = Object.keys(hardwareConfigFieldMeta).find((path) => hardwareFieldTooltip(path) === tooltipText);
  if (matchedPath) {
    openLockerHardwareFieldHelp(matchedPath);
    return;
  }
  lockerHardwareFieldHelpPath.value = "";
  lockerHardwareFieldHelpFallbackLabel.value = fallbackLabel || "Подсказка по полю";
  lockerHardwareFieldHelpFallbackText.value = tooltipText;
  isLockerHardwareFieldHelpDialogOpen.value = true;
}

function openLockerHardwareRawDraftHelp(): void {
  lockerHardwareFieldHelpPath.value = "";
  lockerHardwareFieldHelpFallbackLabel.value = "Конфигурация постамата (Черновик)";
  lockerHardwareFieldHelpFallbackText.value = [
    "Здесь редактируется локальный JSON-черновик. Он не меняет форму автоматически, пока вы не нажмете «Применить в форму».",
    "",
    "Что есть что:",
    "Центр (целевая) — сохраненная целевая конфигурация в центре.",
    "Постамат (ожидаемая) — desired, которое сам постамат сейчас считает целевым.",
    "Постамат (текущая) — applied, то, что реально работает на устройстве.",
    "Локальная форма — ваши несохраненные изменения в админке.",
    "",
    "Жизненный цикл:",
    "Локальная форма",
    "  -> Сохранить",
    "Центр (целевая)",
    "  -> Отправить в постамат",
    "Постамат (ожидаемая)",
    "  -> apply completed",
    "Постамат (текущая)",
    "",
    "Если постамат offline или apply завершился ошибкой, Центр (целевая) может быть уже новым, а Постамат (текущая) останется старой.",
  ].join("\n");
  isLockerHardwareFieldHelpDialogOpen.value = true;
}

function openLockerHardwareCellOverridesHelp(): void {
  lockerHardwareFieldHelpPath.value = "";
  lockerHardwareFieldHelpFallbackLabel.value = "Замки: исключения для отдельных ячеек";
  lockerHardwareFieldHelpFallbackText.value = [
    "Этот блок нужен только для редких исключений.",
    "",
    "Когда использовать:",
    "если для одной конкретной ячейки нужна особая команда открытия или особая команда статуса.",
    "",
    "Когда не использовать:",
    "если нужно только открыть другой физический канал. В таком случае достаточно изменить значение для команды в обычном блоке mappings.",
    "",
    "Что сюда вводить:",
    "ID ячейки — логическая ячейка, например C1 или C01.",
    "Значение для команды — только если для этой ячейки нужен другой канал, чем в mappings.",
    "Индивидуальный шаблон открытия — только если команда открытия для этой ячейки отличается от общей.",
    "Индивидуальный шаблон статуса — только если команда статуса для этой ячейки отличается от общей.",
  ].join("\n");
  isLockerHardwareFieldHelpDialogOpen.value = true;
}

function handleHardwareHintClick(event: MouseEvent): void {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }
  const button = target.closest("button");
  if (!button || button.textContent?.trim() !== "?") {
    return;
  }
  const tooltipText = button.getAttribute("aria-label") ?? button.getAttribute("title");
  if (!tooltipText) {
    return;
  }
  const parentText = button.parentElement?.textContent ?? "";
  const fallbackLabel = parentText.replace("?", "").trim();
  event.preventDefault();
  openLockerHardwareFieldHelpFromTooltip(tooltipText, fallbackLabel);
}

function unknownHardwareFieldIssue(path: string): string {
  return lockerHardwarePayloadBuild.value.issues.find((issue) => issue.field === path)?.message ?? "";
}

function formatHardwarePreviewValue(value: unknown): string {
  if (value === undefined) {
    return "не задано";
  }
  if (typeof value === "string") {
    return value.length > 0 ? value : '""';
  }
  return JSON.stringify(value);
}

function preferredJsonEditorMode(): JsonEditorMode {
  return isCompactJsonViewport.value ? "text" : "tree";
}

function syncLockerHardwareRawDraftEditorModeToViewport(force = false): void {
  if (!force && !lockerHardwareRawDraftEditorModeLockedToViewport.value) {
    return;
  }
  lockerHardwareRawDraftEditorMode.value = preferredJsonEditorMode();
}

function syncLockerHardwarePreviewViewerModeToViewport(force = false): void {
  if (!force && !lockerHardwarePreviewViewerModeLockedToViewport.value) {
    return;
  }
  lockerHardwarePreviewViewerMode.value = preferredJsonEditorMode();
}

function setLockerHardwareRawDraftEditorMode(mode: JsonEditorMode): void {
  lockerHardwareRawDraftEditorModeLockedToViewport.value = false;
  lockerHardwareRawDraftEditorMode.value = mode;
}

function setLockerHardwarePreviewViewerMode(mode: JsonEditorMode): void {
  lockerHardwarePreviewViewerModeLockedToViewport.value = false;
  lockerHardwarePreviewViewerMode.value = mode;
}

function handleLockerHardwareRawDraftEditorModeUpdate(mode: "tree" | "text" | "table"): void {
  lockerHardwareRawDraftEditorModeLockedToViewport.value = false;
  lockerHardwareRawDraftEditorMode.value = mode === "table" ? "tree" : mode;
}

function handleLockerHardwarePreviewViewerModeUpdate(mode: "tree" | "text" | "table"): void {
  lockerHardwarePreviewViewerModeLockedToViewport.value = false;
  lockerHardwarePreviewViewerMode.value = mode === "table" ? "tree" : mode;
}

function handleLockerHardwareRawDraftValidationChange(message: string): void {
  lockerHardwareRawDraftParseError.value = message;
}

function handleLockerHardwareRawDraftEditorTextUpdate(nextText: string): void {
  lockerHardwareRawDraftText.value = nextText;
  lockerHardwareRawDraftDirty.value = nextText !== lockerHardwareRawDraftLastSyncedText.value;
  lockerHardwareActionError.value = "";
}

function validateLockerHardwareRawDraft(): void {
  const result = lockerHardwareRawDraftEditorRef.value?.validateDocument();
  if (!result) {
    return;
  }
  if (!result.ok) {
    lockerHardwareActionError.value = "";
    lockerHardwareActionSuccess.value = "";
    lockerHardwareRawDraftParseError.value = result.message;
    return;
  }
  lockerHardwareRawDraftParseError.value = "";
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "JSON-черновик прошел локальную проверку.";
}

function formatLockerHardwareRawDraft(): void {
  const result = lockerHardwareRawDraftEditorRef.value?.formatDocument();
  if (!result) {
    return;
  }
  if (!result.ok) {
    lockerHardwareActionError.value = "";
    lockerHardwareActionSuccess.value = "";
    lockerHardwareRawDraftParseError.value = result.message;
    return;
  }
  lockerHardwareRawDraftParseError.value = "";
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "JSON-черновик отформатирован.";
}

function toggleLockerHardwarePreviewMode(): void {
  if (isCompactJsonViewport.value) {
    isLockerHardwareMobileCompareOpen.value = true;
    lockerHardwareMobileCompareSide.value = "next";
    return;
  }
  lockerHardwarePreviewMode.value = lockerHardwarePreviewMode.value === "compact" ? "full" : "compact";
}

function ensureLockerHardwareRawDraftReadyForMainAction(): boolean {
  if (!lockerHardwareMainActionsBlockedByRawDraft.value) {
    return true;
  }
  openLockerHardwareFailureDialog("В JSON-черновике есть непримененные изменения. Нажмите «Применить в форму» или «Отменить изменения».");
  return false;
}

function cancelLockerHardwareRawDraftChanges(): void {
  lockerHardwareRawDraftText.value = lockerHardwareRawDraftLastSyncedText.value;
  lockerHardwareRawDraftDirty.value = false;
  lockerHardwareRawDraftParseError.value = "";
}

function applyLockerHardwareRawDraft(): void {
  const parsed = safeParseHardwareJsonDraft(lockerHardwareRawDraftText.value);
  if (!parsed.ok) {
    lockerHardwareRawDraftParseError.value = parsed.error;
    openLockerHardwareFailureDialog(parsed.error);
    return;
  }

  applyLockerHardwareSnapshot(parsed.value);
  resetLockerHardwarePreviewState();
  lockerHardwareRawDraftParseError.value = "";
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "JSON-черновик применен к форме.";
}

function openLockerHardwareRawDraftImportDialog(): void {
  lockerHardwareRawDraftFileInputRef.value?.click();
}

async function importLockerHardwareRawDraft(event: Event): Promise<void> {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }
  const file = input.files?.[0];
  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    if (text.trim().length === 0) {
      throw new Error("Файл пустой. Выберите JSON с конфигурацией.");
    }
    lockerHardwareRawDraftText.value = text;
    lockerHardwareRawDraftDirty.value = text !== lockerHardwareRawDraftLastSyncedText.value;
    lockerHardwareRawDraftParseError.value = "";
    lockerHardwareActionError.value = "";
    lockerHardwareActionSuccess.value = "JSON загружен в локальный черновик. Нажмите «Применить в форму», чтобы обновить поля.";
  } catch (error) {
    const message = formatApiErrorMessage(error, "Не удалось прочитать JSON-файл.");
    lockerHardwareRawDraftParseError.value = message;
    openLockerHardwareFailureDialog(message);
  } finally {
    input.value = "";
  }
}

function resolveLockerHardwareRawDraftVersion(sourceText: string): number {
  const parsed = safeParseHardwareJsonDraft(sourceText);
  if (!parsed.ok) {
    return lockerHardwareFormConfig.value.version;
  }
  const version = parsed.value.version;
  if (typeof version === "number" && Number.isFinite(version) && version > 0) {
    return Math.trunc(version);
  }
  return lockerHardwareFormConfig.value.version;
}

function exportLockerHardwareRawDraft(): void {
  const sourceText = lockerHardwareRawDraftText.value.trim().length > 0
    ? lockerHardwareRawDraftText.value
    : lockerHardwareRawDraftLastSyncedText.value;
  if (sourceText.trim().length === 0) {
    openLockerHardwareFailureDialog("Нечего экспортировать: raw JSON черновик пуст.");
    return;
  }

  const filename = buildHardwareDraftExportFilename({
    lockerRef: selectedLocker.value?.locker_ref ?? "locker",
    version: resolveLockerHardwareRawDraftVersion(sourceText),
    date: new Date(),
  });

  const blob = new Blob([sourceText], { type: "application/json;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(downloadUrl);
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = `JSON-черновик экспортирован: ${filename}`;
}

function syncCustomBaudRateDrafts(): void {
  customLocksBaudRate.value = locksUsesCustomBaudRate.value ? String(lockerHardwareFormConfig.value.locks.serial.baud_rate) : "";
  customScannerBaudRate.value = scannerUsesCustomBaudRate.value ? String(lockerHardwareFormConfig.value.scanner.serial.baud_rate) : "";
}

watch(
  () => lockerHardwareFormConfig.value.locks.serial.baud_rate,
  () => {
    if (locksUsesCustomBaudRate.value) {
      customLocksBaudRate.value = String(lockerHardwareFormConfig.value.locks.serial.baud_rate);
    }
  },
);

watch(
  () => lockerHardwareFormConfig.value.scanner.serial.baud_rate,
  () => {
    if (scannerUsesCustomBaudRate.value) {
      customScannerBaudRate.value = String(lockerHardwareFormConfig.value.scanner.serial.baud_rate);
    }
  },
);

watch(
  () => lockerHardwareRawDraftSyncSource.value,
  (nextDraft) => {
    if (lockerHardwareRawDraftDirty.value) {
      return;
    }
    lockerHardwareRawDraftText.value = nextDraft;
    lockerHardwareRawDraftLastSyncedText.value = nextDraft;
    lockerHardwareRawDraftParseError.value = "";
  },
  { immediate: true },
);

watch(
  () => lockerHardwareMappingsCellCount.value,
  (nextCount, prevCount) => {
    if (nextCount === prevCount) {
      return;
    }
    rebuildLockerHardwareFixedMappings(true);
  },
);

watch(
  () => isLockerHardwareDialogOpen.value,
  (isOpen) => {
    if (!isOpen) {
      return;
    }
    rebuildLockerHardwareFixedMappings(true);
    syncLockerHardwareRawDraftFromForm(false);
    lockerHardwareRawDraftEditorModeLockedToViewport.value = true;
    syncLockerHardwareRawDraftEditorModeToViewport(true);
  },
);

watch(
  () => isCompactJsonViewport.value,
  () => {
    syncLockerHardwareRawDraftEditorModeToViewport(false);
    syncLockerHardwarePreviewViewerModeToViewport(false);
  },
);

function extractLockerHardwareValidationMessages(error: unknown): string[] {
  if (!(error instanceof HttpError)) {
    return [];
  }
  const payload = asRecord(error.payload);
  const envelopeError = asRecord(payload?.error);
  const details = asRecord(envelopeError?.details);
  const issues = Array.isArray(details?.issues) ? details.issues : [];
  return issues
    .map((issue) => {
      const issueRecord = asRecord(issue);
      const path = typeof issueRecord?.path === "string" ? issueRecord.path : "";
      const message = typeof issueRecord?.message === "string" ? issueRecord.message : "";
      if (!message) {
        return null;
      }
      return path ? formatHardwareValidationIssue(path, message) : message;
    })
    .filter((item): item is string => Boolean(item));
}

function openLockerHardwareFailureDialog(message: string): void {
  lockerHardwareValidationDialogTitle.value = "Ошибка hardware-config";
  lockerHardwareValidationDialogIntro.value = "Операция не завершилась. Проверьте детали ниже:";
  lockerHardwareValidationMessages.value = [message];
  isLockerHardwareValidationDialogOpen.value = true;
}

function closeLockerHardwareValidationDialog(): void {
  isLockerHardwareValidationDialogOpen.value = false;
}
watch(
  selectedLocker,
  (locker) => {
    selectedLockerAddressDraft.value = locker?.address ?? "";
    selectedLockerHardwareEdgeUrlDraft.value = locker?.hardware_edge_url ?? "";
  },
  { immediate: true },
);
const cellCard = computed(() => cellCardState.data.value?.card ?? null);
const cellCardFieldEntries = computed(() => {
  if (!cellCard.value) {
    return [];
  }

  return Object.entries(cellCard.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
const cellTimeline = computed(() => cellCard.value?.timeline ?? []);
const productCard = computed(() => productCardState.data.value?.card ?? null);
const selectedProduct = computed(() => productsById.value.get(selectedProductId.value) ?? null);
const productCardFieldEntries = computed(() => {
  if (!productCard.value) {
    return [];
  }

  return Object.entries(productCard.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
const productTimeline = computed(() => productCard.value?.timeline ?? []);
const productTimelineTotal = computed(() => productCard.value?.timeline_total ?? productTimeline.value.length);
const latestProductTimelineEvent = computed(() => productTimeline.value[0] ?? null);
const productJournalSummaryText = computed(() => {
  if (productTimelineTotal.value === 0) {
    return "История изменений пока не накоплена.";
  }
  if (productTimelineLoadingAll.value && isProductJournalDialogOpen.value) {
    return "Подготавливаем полную ленту журнала для покадрового просмотра.";
  }
  if (!latestProductTimelineEvent.value) {
    return `Всего записей: ${productTimelineTotal.value}.`;
  }
  return `Последняя запись: ${formatDateTime(latestProductTimelineEvent.value.created_at)}. Откройте журнал, чтобы листать события по одному.`;
});

async function saveLockerHardwareConfig(): Promise<void> {
  await openLockerHardwarePreview("save");
}

async function saveLockerHardwareWithValidatedPayload(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  if (!lockerHardwarePreviewValidatedConfig.value) {
    return;
  }

  savingLockerHardware.value = true;
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "";
  try {
    await lockerHardwareState.run(() =>
      adminApi.updateLockerHardwareConfig(selectedLocker.value!.locker_ref, {
        config: lockerHardwarePreviewValidatedConfig.value!,
        source: "admin_web",
      }),
    );
    const savedSnapshot = lockerHardwareState.data.value?.desired?.config ?? {};
    applyLockerHardwareSnapshot(savedSnapshot);
    captureLockerHardwareSavedBaseline(savedSnapshot);
    isLockerHardwareApplyConfirmOpen.value = false;
    resetLockerHardwarePreviewState();
    lockerHardwareActionSuccess.value = "Конфигурация сохранена в центре. На постамат она пока не отправлена.";
  } catch (error) {
    lockerHardwareActionError.value = formatApiErrorMessage(error, "Не удалось сохранить hardware-config в центре.");
    openLockerHardwareFailureDialog(lockerHardwareActionError.value);
  } finally {
    savingLockerHardware.value = false;
  }
}

async function runLockerHardwareBackendValidation(payload: Record<string, unknown>): Promise<{
  response: HardwareConfigValidationResponse | null;
  messages: string[];
  requestError: string;
  hasValidationIssues: boolean;
}> {
  if (!selectedLocker.value) {
    return {
      response: null,
      messages: ["Постамат не выбран."],
      requestError: "Постамат не выбран.",
      hasValidationIssues: false,
    };
  }

  try {
    const result = await adminApi.validateLockerHardwareConfig(selectedLocker.value.locker_ref, {
      config: payload,
      source: "admin_web",
    });
    return {
      response: result,
      messages: result.issues.map((issue) => formatHardwareValidationIssue(issue.path, issue.message)),
      requestError: "",
      hasValidationIssues: result.issues.length > 0,
    };
  } catch (error) {
    const validationMessages = extractLockerHardwareValidationMessages(error);
    const requestError = formatApiErrorMessage(error, "Не удалось проверить hardware-config.");
    return {
      response: null,
      messages: validationMessages.length > 0 ? validationMessages : [requestError],
      requestError,
      hasValidationIssues: validationMessages.length > 0,
    };
  }
}

async function openLockerHardwarePreview(action: HardwarePreviewAction): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }
  if (!ensureLockerHardwareRawDraftReadyForMainAction()) {
    return;
  }
  lockerHardwarePreviewAction.value = action;
  lockerHardwarePreviewCompareBase.value = lockerHardwarePreviewDefaultCompareBase.value;
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "";
  resetLockerHardwarePreviewState();
  isLockerHardwareApplyConfirmOpen.value = true;

  const payload = lockerHardwarePayloadBuild.value.payload;
  lockerHardwarePreviewValidatedConfig.value = payload;
  if (!payload) {
    lockerHardwarePreviewValidationState.value = "invalid";
    return;
  }

  const requestId = ++lockerHardwarePreviewRequestId;
  lockerHardwarePreviewValidationState.value = "checking";
  const validation = await runLockerHardwareBackendValidation(payload);
  if (requestId !== lockerHardwarePreviewRequestId || !isLockerHardwareApplyConfirmOpen.value) {
    return;
  }

  if (!validation.response) {
    lockerHardwarePreviewValidationState.value = validation.hasValidationIssues ? "invalid" : "error";
    lockerHardwarePreviewValidationMessages.value = validation.messages;
    return;
  }

  lockerHardwarePreviewValidatedConfig.value = validation.response.normalized_config;
  lockerHardwarePreviewValidationMessages.value = validation.messages;
  lockerHardwarePreviewValidationState.value = validation.messages.length > 0 ? "invalid" : "valid";
}

async function openLockerHardwareApplyConfirm(): Promise<void> {
  await openLockerHardwarePreview("apply");
}

function closeLockerHardwareApplyConfirm(): void {
  isLockerHardwareApplyConfirmOpen.value = false;
  resetLockerHardwarePreviewState();
}

function closeLockerHardwareMobileCompare(): void {
  isLockerHardwareMobileCompareOpen.value = false;
}

async function applyLockerHardwareWithValidatedPayload(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  if (!lockerHardwarePreviewValidatedConfig.value) {
    return;
  }

  applyingLockerHardware.value = true;
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "";
  try {
    await lockerHardwareState.run(() =>
      adminApi.updateLockerHardwareConfig(selectedLocker.value!.locker_ref, {
        config: lockerHardwarePreviewValidatedConfig.value!,
        source: "admin_web",
      }),
    );
    await lockerHardwareState.run(() => adminApi.applyLockerHardwareConfig(selectedLocker.value!.locker_ref));
    const savedSnapshot = lockerHardwareState.data.value?.desired?.config ?? {};
    applyLockerHardwareSnapshot(savedSnapshot);
    captureLockerHardwareSavedBaseline(savedSnapshot);
    lockerHardwareActionSuccess.value = "Конфигурация сохранена в центре и отправлена в постамат.";
    isLockerHardwareApplyConfirmOpen.value = false;
    resetLockerHardwarePreviewState();
  } catch (error) {
    lockerHardwareActionError.value = formatApiErrorMessage(error, "Не удалось отправить hardware-config в постамат.");
    openLockerHardwareFailureDialog(lockerHardwareActionError.value);
  } finally {
    applyingLockerHardware.value = false;
  }
}

async function confirmLockerHardwarePreviewAction(): Promise<void> {
  if (!lockerHardwareCanConfirmPreviewAction.value) {
    return;
  }
  if (lockerHardwarePreviewAction.value === "save") {
    await saveLockerHardwareWithValidatedPayload();
    return;
  }
  lockerHardwarePreviewBackupConfirmed.value = false;
  isLockerHardwareApplyBackupConfirmOpen.value = true;
}

function closeLockerHardwareApplyBackupConfirm(): void {
  isLockerHardwareApplyBackupConfirmOpen.value = false;
  lockerHardwarePreviewBackupConfirmed.value = false;
}

async function confirmLockerHardwareApplyWithBackup(): Promise<void> {
  if (!lockerHardwarePreviewBackupConfirmed.value) {
    return;
  }
  isLockerHardwareApplyBackupConfirmOpen.value = false;
  await applyLockerHardwareWithValidatedPayload();
}

async function downloadLockerHardwareAppliedBackup(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  lockerHardwarePreviewBackupState.value = "downloading";
  lockerHardwarePreviewBackupError.value = "";
  lockerHardwareState.loading.value = true;
  lockerHardwareState.error.value = null;

  try {
    const response = await adminApi.refreshLockerHardwareFromEdge(selectedLocker.value!.locker_ref);
    lockerHardwareState.data.value = response;
    const appliedSnapshot = getAppliedHardwareConfigSnapshot(response);
    if (Object.keys(appliedSnapshot).length === 0) {
      throw new Error("Постамат не вернул текущую примененную конфигурацию. Сначала восстановите связь и повторите попытку.");
    }

    const filename = buildHardwareAppliedBackupExportFilename({
      lockerRef: selectedLocker.value.locker_ref,
      revision: getAppliedHardwareConfigRevision(response),
      date: new Date(),
    });

    const blob = new Blob([prettyHardwareConfig(appliedSnapshot)], { type: "application/json;charset=utf-8" });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(downloadUrl);

    lockerHardwarePreviewBackupState.value = "ready";
  } catch (error) {
    const message = formatLockerHardwareAppliedBackupDownloadError(error);
    lockerHardwareState.error.value = message;
    lockerHardwarePreviewBackupState.value = "error";
    lockerHardwarePreviewBackupError.value = message;
    openLockerHardwareFailureDialog(message);
  } finally {
    lockerHardwareState.loading.value = false;
  }
}

async function refreshLockerHardwareFromEdge(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }
  lockerHardwareActionError.value = "";
  lockerHardwareActionSuccess.value = "";
  if (lockerHardwareRawDraftDirty.value && !window.confirm("Текущий JSON-черновик будет заменен данными из постамата. Продолжить?")) {
    return;
  }
  refreshingLockerHardwareFromEdge.value = true;
  try {
    await lockerHardwareState.run(() => adminApi.refreshLockerHardwareFromEdge(selectedLocker.value!.locker_ref));
    const edgeSnapshot = getPreferredHardwareConfigSnapshot(lockerHardwareState.data.value);
    lockerHardwareRawDraftText.value = prettyHardwareConfig(edgeSnapshot);
    lockerHardwareRawDraftDirty.value = lockerHardwareRawDraftText.value !== lockerHardwareRawDraftLastSyncedText.value;
    lockerHardwareRawDraftParseError.value = "";
    resetLockerHardwarePreviewState();
    lockerHardwareActionSuccess.value = "Текущая конфигурация постамата загружена в JSON-черновик. Нажмите «Применить в форму», чтобы обновить поля.";
  } catch (error) {
    lockerHardwareActionError.value = formatApiErrorMessage(error, "Не удалось загрузить runtime hardware-config из постамата.");
    openLockerHardwareFailureDialog(lockerHardwareActionError.value);
  } finally {
    refreshingLockerHardwareFromEdge.value = false;
  }
}

function serviceModeUntilToIso(rawValue: string): string | null {
  const normalized = rawValue.trim();
  if (!normalized) {
    return null;
  }
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toISOString();
}

async function runLockerKioskDisplayCommand(action: LockerKioskDisplayAction): Promise<void> {
  if (!selectedLocker.value || runningLockerKioskDisplayAction.value) {
    return;
  }

  const serviceModeUntil = action === "disable"
    ? serviceModeUntilToIso(lockerKioskServiceModeUntilDraft.value)
    : null;

  lockerKioskDisplayActionError.value = "";
  lockerKioskDisplayActionSuccess.value = "";
  runningLockerKioskDisplayAction.value = true;
  try {
    const response = await adminApi.createLockerKioskDisplayCommand(selectedLocker.value.locker_ref, {
      action,
      service_mode_until: serviceModeUntil,
    });
    lockerKioskDisplayActionSuccess.value = response.idempotent_replay
      ? "Команда уже была поставлена в очередь ранее."
      : "Команда поставлена в очередь. Постамат применит ее при следующем heartbeat.";
    await loadLockerKioskDisplay(selectedLocker.value.locker_ref);
  } catch (error) {
    lockerKioskDisplayActionError.value = formatApiErrorMessage(error, "Не удалось поставить команду дисплея киоска в очередь.");
  } finally {
    runningLockerKioskDisplayAction.value = false;
  }
}

function updateLockerHardwareMappingOutput(canonicalCellId: string, rawValue: string): void {
  const trimmed = rawValue.trim();
  lockerHardwareMappingOutputDrafts.value[canonicalCellId] = rawValue;
  if (!/^\d+$/.test(trimmed)) {
    return;
  }
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return;
  }
  const existingRow = lockerHardwareFormConfig.value.locks.cell_mappings.find((item) => item.cell_id === canonicalCellId);
  if (existingRow) {
    existingRow.physical_output = parsed;
    return;
  }
  lockerHardwareFormConfig.value.locks.cell_mappings.push({
    cell_id: canonicalCellId,
    physical_output: parsed,
  });
}

function addCellOverrideRow(): void {
  lockerHardwareFormConfig.value.locks.per_cell_overrides.push({
    cell_id: "",
    physical_output: null,
    open_command_template: "",
    state_command_template: "",
  });
}

function removeCellOverrideRow(index: number): void {
  lockerHardwareFormConfig.value.locks.per_cell_overrides.splice(index, 1);
}

function addButtonStateMapRow(): void {
  lockerHardwareFormConfig.value.locks.button_state_map.push({
    raw_value: "",
    mapped_state: "closed",
  });
}

function removeButtonStateMapRow(index: number): void {
  lockerHardwareFormConfig.value.locks.button_state_map.splice(index, 1);
}

function addOpenSuccessPatternRow(): void {
  lockerHardwareFormConfig.value.locks.open_success_patterns.push({ value: "" });
}

function removeOpenSuccessPatternRow(index: number): void {
  lockerHardwareFormConfig.value.locks.open_success_patterns.splice(index, 1);
}

function addOpenErrorPatternRow(): void {
  lockerHardwareFormConfig.value.locks.open_error_patterns.push({ value: "" });
}

function removeOpenErrorPatternRow(index: number): void {
  lockerHardwareFormConfig.value.locks.open_error_patterns.splice(index, 1);
}

function updateSerialBaudRate(serial: HardwareFormSerial, selectedValue: string, setCustomDraft: (value: string) => void): void {
  if (selectedValue === "custom") {
    setCustomDraft(String(serial.baud_rate));
    return;
  }
  serial.baud_rate = Number(selectedValue);
  setCustomDraft("");
}

function updateCustomBaudRate(serial: HardwareFormSerial, draftValue: string): void {
  const parsed = Number(draftValue);
  if (Number.isFinite(parsed) && parsed > 0) {
    serial.baud_rate = parsed;
  }
}

function setLocksBaudPreset(selectedValue: string): void {
  updateSerialBaudRate(lockerHardwareFormConfig.value.locks.serial, selectedValue, (value) => {
    customLocksBaudRate.value = value;
  });
}

function setScannerBaudPreset(selectedValue: string): void {
  updateSerialBaudRate(lockerHardwareFormConfig.value.scanner.serial, selectedValue, (value) => {
    customScannerBaudRate.value = value;
  });
}

async function updateLockerEngineerPassword(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  lockerEngineerPasswordError.value = "";
  lockerEngineerPasswordSuccess.value = "";

  const nextPassword = lockerEngineerPasswordDraft.value.trim();
  const confirmPassword = lockerEngineerPasswordConfirmDraft.value.trim();

  if (nextPassword.length < 8) {
    lockerEngineerPasswordError.value = "Новый пароль инженера должен содержать не менее 8 символов.";
    return;
  }
  if (nextPassword !== confirmPassword) {
    lockerEngineerPasswordError.value = "Подтверждение пароля не совпадает.";
    return;
  }

  savingLockerEngineerPassword.value = true;
  try {
    await adminApi.updateLockerEngineerPassword(selectedLocker.value.locker_ref, {
      new_password: nextPassword,
    });
    lockerEngineerPasswordDraft.value = "";
    lockerEngineerPasswordConfirmDraft.value = "";
    lockerEngineerPasswordSuccess.value = "Новый инженерный пароль отправлен на агент постамата.";
  } catch (error) {
    lockerEngineerPasswordError.value = String(error);
  } finally {
    savingLockerEngineerPassword.value = false;
  }
}
const productDialogTitle = computed(() => {
  const sourceLabel = productDialogSource.value === "expected" ? "Ожидаемый товар" : "Фактический товар";
  if (selectedProduct.value?.sku) {
    return `Карточка товара · ${selectedProduct.value.sku} · ${sourceLabel}`;
  }
  return `Карточка товара · ${sourceLabel}`;
});
const isRefreshing = computed(() => lockersState.loading.value || cellsState.loading.value);
const loadError = computed(() => lockersState.error.value || cellsState.error.value);
const helpDialogTitle = computed(() =>
  helpDialogScope.value === "page"
    ? "Справка по странице Постаматы"
    : helpDialogScope.value === "locker_dialog"
      ? "Справка по диалогу Карточка постамата"
      : helpDialogScope.value === "locker_hardware_dialog"
        ? "Справка по диалогу Конфигурация оборудования"
      : helpDialogScope.value === "cell_dialog"
        ? "Справка по диалогу Карточка ячейки"
        : helpDialogScope.value === "product_dialog"
          ? "Справка по диалогу Карточка товара"
          : "Справка по диалогу Журнал изменений товара",
);
const helpRaw = computed(() =>
  helpDialogScope.value === "page"
    ? lockersPageHelpRaw
    : helpDialogScope.value === "locker_dialog"
      ? lockerCardDialogHelpRaw
      : helpDialogScope.value === "locker_hardware_dialog"
        ? lockerHardwareDialogHelpRaw
      : helpDialogScope.value === "cell_dialog"
        ? cellCardDialogHelpRaw
        : helpDialogScope.value === "product_dialog"
          ? productCardDialogHelpRaw
          : productJournalDialogHelpRaw,
);
const helpSections = computed(() => parseHelpSections(helpRaw.value));
const showStatusLegend = computed(() => helpDialogScope.value === "page" || helpDialogScope.value === "cell_dialog");
const cellStatusLegend = computed<HelpCellStatusLegend[]>(() => [
  {
    key: "ready",
    label: "Готова",
    description: "Ячейка готова к штатной операции.",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    key: "dispensed",
    label: "Выдана",
    description: "Операция выдачи завершена.",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    key: "reserved",
    label: "Резерв",
    description: "Ячейка зарезервирована под операцию.",
    toneClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
  {
    key: "empty",
    label: "Пусто",
    description: "В ячейке нет товара.",
    toneClass: "border-slate-200 bg-slate-50 text-slate-700",
  },
  {
    key: "mismatch",
    label: "Сбой",
    description: "Обнаружено расхождение ожиданий и факта.",
    toneClass: "border-rose-200 bg-rose-50 text-rose-700",
  },
  {
    key: "blocked",
    label: "Блок",
    description: "Ячейка заблокирована и требует проверки.",
    toneClass: "border-rose-200 bg-rose-50 text-rose-700",
  },
]);
const doorStatusLegend = computed<HelpDoorStatusLegend[]>(() => [
  {
    key: "closed",
    label: "Закрыта",
    description: "Дверца закрыта, состояние штатное.",
    toneClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    key: "open",
    label: "Открыта",
    description: "Дверца открыта, нужен контроль закрытия.",
    toneClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
]);

watch(matrixCells, (nextCells) => {
  if (selectedCellId.value.length === 0) {
    return;
  }

  const hasSelectedCell = nextCells.some((cell) => cell.cell_id === selectedCellId.value);
  if (!hasSelectedCell) {
    closeCellCardDialog();
  }
});

watch(
  () => selectedCellId.value,
  () => {
    cellExpectedProductDraft.value = selectedCellExpectedProductId.value;
    cellActionSuccess.value = "";
  },
);

watch(
  () => selectedCellExpectedProductId.value,
  (nextProductId) => {
    if (!selectedCell.value || selectedCell.value.cell_id !== selectedCellId.value) {
      return;
    }
    if (!hasCellExpectedProductChanges.value || runningCellAssignmentUpdate.value) {
      cellExpectedProductDraft.value = nextProductId;
    }
  },
);

async function submitLockerComment(): Promise<void> {
  if (!selectedLocker.value) {
    return;
  }

  const commentText = lockerCommentText.value.trim();
  if (commentText.length === 0) {
    openDialogValidation(
      [{ field: "locker_comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }],
      {
        title: "Не удалось сохранить комментарий по постамату",
        intro: "Заполните обязательное поле перед сохранением комментария:",
      },
    );
    return;
  }

  savingLockerComment.value = true;
  lockerActionError.value = "";

  try {
    await adminApi.addComment({
      entity_type: "locker",
      entity_id: selectedLocker.value.locker_id,
      comment_text: commentText,
    });
    lockerCommentText.value = "";
    await loadLockerCard(selectedLocker.value.locker_id);
  } catch (error) {
    lockerActionError.value = error instanceof Error ? error.message : "Не удалось сохранить комментарий";
  } finally {
    savingLockerComment.value = false;
  }
}

async function submitCellComment(): Promise<void> {
  if (selectedCellId.value.length === 0) {
    return;
  }

  const commentText = cellCommentText.value.trim();
  if (commentText.length === 0) {
    openDialogValidation(
      [{ field: "cell_comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }],
      {
        title: "Не удалось сохранить комментарий по ячейке",
        intro: "Заполните обязательное поле перед сохранением комментария:",
      },
    );
    return;
  }

  savingCellComment.value = true;
  cellActionError.value = "";

  try {
    await adminApi.addComment({
      entity_type: "cell",
      entity_id: selectedCellId.value,
      comment_text: commentText,
    });
    cellCommentText.value = "";
    await loadCellCard(selectedCellId.value);
  } catch (error) {
    cellActionError.value = error instanceof Error ? error.message : "Не удалось сохранить комментарий";
  } finally {
    savingCellComment.value = false;
  }
}

async function manualOpenSelectedCell(): Promise<void> {
  if (!(state.role === "admin" && selectedCellId.value.length > 0)) {
    return;
  }

  const reason = window.prompt("Причина ручного открытия", "Сервисная проверка механики");
  if (!reason || reason.trim().length === 0) {
    return;
  }

  runningManualOpen.value = true;
  cellActionError.value = "";

  try {
    await adminApi.manualOpenCell(selectedCellId.value, reason.trim());
    await Promise.all([
      loadCellCard(selectedCellId.value),
      selectedLockerRef.value.length > 0 ? loadCellsByLocker(selectedLockerRef.value) : Promise.resolve(),
    ]);
  } catch (error) {
    cellActionError.value = error instanceof Error ? error.message : "Не удалось выполнить ручное открытие";
  } finally {
    runningManualOpen.value = false;
  }
}

async function saveExpectedProductForSelectedCell(): Promise<void> {
  if (!(state.role === "admin" && selectedCellId.value.length > 0)) {
    return;
  }

  if (!hasCellExpectedProductChanges.value) {
    return;
  }

  const cellNumber = selectedCell.value?.cell_number ?? null;
  const nextProductId = normalizedCellExpectedProductDraft.value;

  runningCellAssignmentUpdate.value = true;
  cellActionError.value = "";
  cellActionSuccess.value = "";

  try {
    await adminApi.updateCellExpectedProduct(selectedCellId.value, {
      product_id: nextProductId.length > 0 ? nextProductId : null,
    });

    await Promise.all([
      selectedLockerRef.value.length > 0 ? loadCellsByLocker(selectedLockerRef.value) : Promise.resolve(),
      loadCellCard(selectedCellId.value),
    ]);

    if (nextProductId.length > 0) {
      const productName = activeProducts.value.find((item) => item.product_id === nextProductId)?.name ?? nextProductId;
      cellActionSuccess.value = cellNumber
        ? `Ячейка #${cellNumber}: назначен ожидаемый товар «${productName}».`
        : `Назначен ожидаемый товар «${productName}».`;
      return;
    }

    cellActionSuccess.value = cellNumber
      ? `Ячейка #${cellNumber}: назначение ожидаемого товара очищено.`
      : "Назначение ожидаемого товара очищено.";
  } catch (error) {
    cellActionError.value =
      error instanceof Error ? error.message : "Не удалось сохранить назначение ожидаемого товара";
  } finally {
    runningCellAssignmentUpdate.value = false;
  }
}

const matrixSummary = computed(() => {
  let ready = 0;
  let reserved = 0;
  let mismatch = 0;
  let blocked = 0;
  let dispensed = 0;
  let empty = 0;
  let openDoors = 0;

  for (const cell of matrixCells.value) {
    if (cell.status === "ready") {
      ready += 1;
    } else if (cell.status === "reserved") {
      reserved += 1;
    } else if (cell.status === "mismatch") {
      mismatch += 1;
    } else if (cell.status === "blocked") {
      blocked += 1;
    } else if (cell.status === "dispensed") {
      dispensed += 1;
    } else {
      empty += 1;
    }

    if (cell.door_state === "open") {
      openDoors += 1;
    }
  }

  return {
    total: matrixCells.value.length,
    ready,
    reserved,
    mismatch,
    blocked,
    dispensed,
    empty,
    open_doors: openDoors,
  };
});
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader title="AD-09 · Постаматы" subtitle="Управление сетью постаматов и матрицей выбранной точки">
      <template #actions>
        <button
          type="button"
          class="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="openEdgeDeployDialog"
        >
          Установка / обновление Edge
        </button>
        <button
          type="button"
          class="rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-700 transition hover:border-teal-300 hover:bg-teal-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="openCreateLockerForm"
        >
          Добавить постамат
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="loadError" :message="loadError" />
    <LoadingBlock v-if="isRefreshing && !lockersState.data.value" />

    <template v-else>
      <section class="glass-panel p-4">
        <h2 class="text-lg font-bold text-slate-900">Список постаматов</h2>
        <p class="mt-1 text-sm text-slate-600">Выберите постамат, чтобы открыть его матрицу ячеек и сводку состояний.</p>

        <ErrorBanner v-if="lockerRegistryActionError" class="mt-3" :message="lockerRegistryActionError" />
        <div
          v-if="lockerRegistryActionSuccess"
          class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {{ lockerRegistryActionSuccess }}
        </div>

        <div v-if="showCreateLockerForm" class="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-slate-900">Новый постамат</h3>
              <p class="mt-1 text-xs text-slate-600">
                Добавьте отдельный `locker_ref` для нового симулятора, ARM-стенда или dev-контура.
              </p>
            </div>
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
                :disabled="creatingLocker"
                @click="cancelCreateLockerForm"
              >
                Отмена
              </button>
              <button
                type="button"
                class="rounded-xl border border-teal-200 bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:border-teal-500 hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 disabled:cursor-not-allowed disabled:border-teal-100 disabled:bg-teal-300 active:translate-y-px active:scale-[0.99]"
                :disabled="creatingLocker"
                @click="createLocker"
              >
                {{ creatingLocker ? "Добавляем..." : "Сохранить постамат" }}
              </button>
            </div>
          </div>

          <div class="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,1.2fr)_160px]">
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">locker_ref</span>
              <input
                v-model="newLockerRef"
                type="text"
                inputmode="text"
                autocomplete="off"
                placeholder="locker-dev-2"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Адрес / описание</span>
              <input
                v-model="newLockerAddress"
                type="text"
                inputmode="text"
                autocomplete="off"
                placeholder="Hardware Lab, Orange Pi"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">IP или URL hardware postamat</span>
              <input
                v-model="newLockerHardwareEdgeUrl"
                type="text"
                inputmode="url"
                autocomplete="off"
                placeholder="192.168.31.6"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
              <span class="mt-1 block text-[11px] text-slate-500">Можно указать просто IP. Система сохранит hardware target как `http://IP:8090`, а runtime-команды и статусы пойдут через outbound control plane.</span>
            </label>
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Число ячеек</span>
              <input
                v-model="newLockerCellCount"
                type="number"
                min="1"
                max="200"
                step="1"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
            </label>
          </div>
        </div>

        <div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <button
            v-for="locker in lockers"
            :key="locker.locker_id"
            type="button"
            class="rounded-xl border bg-white px-3 py-3 text-left transition hover:border-teal-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            :class="selectedLockerRef === locker.locker_ref ? 'border-teal-500 ring-2 ring-teal-200' : 'border-slate-200'"
            @click="selectLocker(locker.locker_ref)"
          >
            <div class="flex items-center justify-between gap-2">
              <p class="text-sm font-semibold text-slate-900">{{ locker.locker_ref }}</p>
              <div class="flex items-center gap-2">
                <StatusBadge
                  v-if="locker.loading_mode"
                  label="Пополнение активно"
                  tone="warning"
                />
                <StatusBadge :label="connectivityLabel(locker.connectivity_status)" :tone="connectivityTone(locker.connectivity_status)" />
              </div>
            </div>
            <p class="mt-1 text-sm text-slate-600">{{ locker.address }}</p>
            <p class="text-xs text-slate-500">hardware target: {{ locker.hardware_edge_url || "не назначен" }}</p>
            <p class="mt-2 text-xs text-slate-500">
              открытые ячейки: {{ locker.open_cells_count }} · в очереди синхронизации: {{ locker.pending_sync_count }}
            </p>
            <p class="text-xs text-slate-500">режим пополнения: {{ locker.loading_mode ? "активен" : "нет" }}</p>
            <p class="text-xs text-slate-500">активные инциденты: {{ locker.active_incidents_count }}</p>
            <p class="mt-1 text-xs text-slate-400">Обновлено: {{ formatDateTime(locker.updated_at) }}</p>
          </button>
        </div>

        <div v-if="lockers.length === 0" class="mt-3">
          <EmptyState
            title="Постаматы не найдены"
            description="В текущем контуре отсутствуют данные по постаматам."
          />
        </div>
      </section>

      <section v-if="selectedLocker" class="glass-panel mt-3 p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-lg font-bold text-slate-900">Матрица ячеек · {{ selectedLocker.locker_ref }}</h2>
            <p class="mt-1 text-sm text-slate-600">{{ selectedLocker.address }}</p>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 disabled:cursor-not-allowed disabled:opacity-40 active:translate-y-px active:scale-[0.99]"
              :disabled="printingLockerBuyerQrs || matrixCells.length === 0"
              @click="printSelectedLockerBuyerQrs"
            >
              {{ printingLockerBuyerQrs ? "Готовим QR-лист..." : "Печать QR ячеек" }}
            </button>
            <button
              type="button"
              class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:border-rose-300 hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 disabled:cursor-not-allowed disabled:border-rose-100 disabled:bg-rose-50 disabled:text-rose-300 active:translate-y-px active:scale-[0.99]"
              :disabled="deletingLocker"
              @click="removeSelectedLocker"
            >
              {{ deletingLocker ? "Удаляем..." : "Удалить постамат" }}
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
              @click="openLockerCardDialog"
            >
              Карточка постамата
            </button>
          </div>
        </div>

        <ErrorBanner v-if="buyerQrActionError" class="mt-3" :message="buyerQrActionError" />

        <div class="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 class="text-sm font-bold text-slate-900">Подключение постамата</h3>
              <p class="mt-1 text-xs text-slate-600">
                Инженер задает понятный адрес точки и реальный IP/URL hardware postamat. Для runtime-пути этого достаточно: постамат сам выйдет в `core` через outbound control plane, поэтому отдельный relay URL больше не нужен.
              </p>
            </div>
            <button
              type="button"
              class="rounded-xl border border-teal-200 bg-teal-600 px-3 py-2 text-xs font-semibold text-white transition hover:border-teal-500 hover:bg-teal-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 disabled:cursor-not-allowed disabled:border-teal-100 disabled:bg-teal-300 active:translate-y-px active:scale-[0.99]"
              :disabled="savingLockerRegistry || !hasSelectedLockerRegistryChanges"
              @click="saveSelectedLockerRegistry"
            >
              {{ savingLockerRegistry ? "Сохраняем..." : "Сохранить подключение" }}
            </button>
          </div>

          <div class="mt-3 grid gap-3 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)]">
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Адрес / описание</span>
              <input
                v-model="selectedLockerAddressDraft"
                type="text"
                inputmode="text"
                autocomplete="off"
                placeholder="Hardware Lab, Orange Pi"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
            </label>
            <label class="block">
              <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">IP или URL hardware postamat</span>
              <input
                v-model="selectedLockerHardwareEdgeUrlDraft"
                type="text"
                inputmode="url"
                autocomplete="off"
                placeholder="192.168.31.6"
                class="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-teal-300 focus:ring-2 focus:ring-teal-100"
              />
              <span class="mt-1 block text-[11px] text-slate-500">
                Можно очистить поле, если стенд временно снят. Для простого IP система сама добавит `http://` и порт `8090`, а после reboot `edge` сам восстановит outbound-подключение к `core`.
              </span>
            </label>
          </div>
        </div>

        <div class="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          <article class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-slate-500">Всего ячеек</p>
            <p class="text-lg font-bold text-slate-900">{{ matrixSummary.total }}</p>
          </article>
          <article class="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-emerald-700">готова / выдана</p>
            <p class="text-lg font-bold text-emerald-800">{{ matrixSummary.ready + matrixSummary.dispensed }}</p>
          </article>
          <article class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-amber-700">зарезервирована</p>
            <p class="text-lg font-bold text-amber-800">{{ matrixSummary.reserved }}</p>
          </article>
          <article class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-rose-700">несовпадение / блок</p>
            <p class="text-lg font-bold text-rose-800">{{ matrixSummary.mismatch + matrixSummary.blocked }}</p>
          </article>
          <article class="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-slate-500">пустая</p>
            <p class="text-lg font-bold text-slate-900">{{ matrixSummary.empty }}</p>
          </article>
          <article class="rounded-xl border border-amber-200 bg-white px-3 py-2">
            <p class="text-xs uppercase tracking-wide text-slate-500">открытые дверцы</p>
            <p class="text-lg font-bold text-amber-700">{{ matrixSummary.open_doors }}</p>
          </article>
        </div>

        <LoadingBlock v-if="cellsState.loading.value && !cellsState.data.value" />

        <div v-else class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <CellMatrixCard
            v-for="cell in matrixCells"
            :key="cell.cell_id"
            :cell="cell"
            interaction-mode="emit"
            @select="openCellCardDialog"
          />
        </div>

        <div v-if="matrixCells.length === 0 && !cellsState.loading.value" class="mt-3">
          <EmptyState
            title="Нет данных по ячейкам"
            description="Для выбранного постамата не найдены ячейки."
          />
        </div>
      </section>
    </template>

    <div
      v-if="isLockerCardDialogOpen && selectedLocker"
      class="ios-dialog-safe-bottom fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-card-dialog-title"
      @click.self="closeLockerCardDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="locker-card-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Карточка постамата · {{ selectedLocker.locker_ref }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">{{ selectedLocker.address }}</p>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              @click="openLockerDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Закрыть карточку постамата"
              @click="closeLockerCardDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="lockerCardState.error.value" class="mt-3" :message="lockerCardState.error.value" />
        <ErrorBanner v-if="lockerActionError" class="mt-3" :message="lockerActionError" />

        <LoadingBlock v-if="lockerCardState.loading.value && !lockerCard" class="mt-3" />

        <div v-else-if="lockerCard" class="mt-3 space-y-3">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Параметры постамата</h4>
            <dl class="mt-2 grid gap-2 sm:grid-cols-2">
              <div
                v-for="entry in lockerCardFieldEntries"
                :key="entry.key"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
              </div>
            </dl>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Экран постамата / сервисный режим</h4>
                <p class="mt-1 text-xs text-slate-600">
                  Команды идут через центр и применяются агентом постамата при следующем heartbeat.
                </p>
              </div>
              <div class="flex items-center gap-2">
                <SectionLoadState
                  v-if="lockerKioskDisplayState.loading.value && lockerKioskDisplayState.hasSettledOnce.value"
                  compact
                  label="Обновляем статус..."
                />
                <StatusBadge
                  :tone="lockerKioskDisplaySummary.statusTone"
                  :label="lockerKioskDisplaySummary.effectiveLabel"
                />
              </div>
            </div>

            <ErrorBanner v-if="lockerKioskDisplayState.error.value" class="mt-3" :message="lockerKioskDisplayState.error.value" />
            <ErrorBanner v-if="lockerKioskDisplayActionError" class="mt-3" :message="lockerKioskDisplayActionError" />
            <div
              v-if="lockerKioskDisplayActionSuccess"
              class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
            >
              {{ lockerKioskDisplayActionSuccess }}
            </div>

            <SectionLoadState
              v-if="isLockerKioskDisplayInitialLoading"
              class="mt-3"
              label="Загружаем статус дисплея киоска..."
              :rows="3"
            />

            <template v-else>
              <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Целевой режим</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerKioskDisplaySummary.desiredLabel }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Фактический статус</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerKioskDisplaySummary.effectiveLabel }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Сервисный режим до</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerKioskDisplaySummary.serviceModeUntil }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Последний heartbeat</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerKioskDisplaySummary.lastHeartbeatAt }}</p>
                </div>
              </div>

              <div class="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <p class="text-[11px] uppercase tracking-wide text-slate-500">Последняя команда</p>
                <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerKioskDisplaySummary.latestCommandLabel }}</p>
                <p v-if="lockerKioskDisplay?.last_error" class="mt-1 text-xs text-rose-700">
                  {{ lockerKioskDisplay.last_error }}
                </p>
              </div>

              <div v-if="state.role === 'admin'" class="mt-3 grid gap-2 lg:grid-cols-[1fr_auto]">
                <label class="block">
                  <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Отключить временно до</span>
                  <input
                    v-model="lockerKioskServiceModeUntilDraft"
                    type="datetime-local"
                    class="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                  />
                </label>

                <div class="flex flex-wrap items-end gap-2">
                  <button
                    type="button"
                    class="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40"
                    :disabled="lockerKioskDisplayBusy"
                    @click="runLockerKioskDisplayCommand('enable')"
                  >
                    Включить дисплей
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-40"
                    :disabled="lockerKioskDisplayBusy"
                    @click="runLockerKioskDisplayCommand('disable')"
                  >
                    Отключить
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                    :disabled="lockerKioskDisplayBusy"
                    @click="runLockerKioskDisplayCommand('restart')"
                  >
                    Перезапустить
                  </button>
                </div>
              </div>
            </template>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="rounded-lg border border-slate-200 bg-white p-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h5 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Инженерный пароль агента постамата</h5>
                  <p class="mt-1 text-xs text-slate-600">
                    Операция идет через центр. Текущий пароль не читается обратно, можно только задать новый.
                  </p>
                </div>
              </div>

              <ErrorBanner v-if="lockerEngineerPasswordError" class="mt-3" :message="lockerEngineerPasswordError" />
              <div
                v-if="lockerEngineerPasswordSuccess"
                class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
              >
                {{ lockerEngineerPasswordSuccess }}
              </div>

              <div class="mt-3 grid gap-3 sm:grid-cols-2">
                <label class="block">
                  <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Новый пароль</span>
                  <input
                    v-model="lockerEngineerPasswordDraft"
                    type="password"
                    autocomplete="new-password"
                    class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                    placeholder="Не менее 8 символов"
                  />
                </label>
                <label class="block">
                  <span class="text-xs font-semibold uppercase tracking-wide text-slate-500">Подтверждение пароля</span>
                  <input
                    v-model="lockerEngineerPasswordConfirmDraft"
                    type="password"
                    autocomplete="new-password"
                    class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                    placeholder="Повторите новый пароль"
                  />
                </label>
              </div>

              <div class="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  class="rounded-xl border border-slate-300 bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-40"
                  :disabled="savingLockerEngineerPassword"
                  @click="updateLockerEngineerPassword"
                >
                  {{ savingLockerEngineerPassword ? "Отправляю..." : "Обновить инженерный пароль" }}
                </button>
              </div>
            </div>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Оборудование SIR / scanner</h4>
                <p class="mt-1 text-xs text-slate-600">
                  Конфиг оборудования редактируется в отдельном диалоге с формой по разделам и безопасным применением.
                </p>
              </div>
              <div class="flex items-center gap-2">
                <SectionLoadState
                  v-if="isLockerHardwareRefreshing"
                  compact
                  label="Обновляем hardware-config..."
                />
                <StatusBadge
                  :tone="lockerHardwareDraftStatusTone"
                  :label="lockerHardwareDraftStatusLabel"
                />
              </div>
            </div>

            <ErrorBanner v-if="lockerHardwareState.error.value" class="mt-3" :message="lockerHardwareState.error.value" />
            <ErrorBanner v-if="lockerHardwareActionError" class="mt-3" :message="lockerHardwareActionError" />
            <div v-if="lockerHardwareActionSuccess" class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              {{ lockerHardwareActionSuccess }}
            </div>

            <SectionLoadState
              v-if="isLockerHardwareInitialLoading"
              class="mt-3"
              label="Загружаем hardware-config постамата..."
              :rows="4"
            />

            <template v-else>
              <div class="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Desired revision</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerHardwareSummary.desiredRevision }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Applied revision</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerHardwareSummary.appliedRevision }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Apply status</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerHardwareSummary.applyStatus }}</p>
                </div>
                <div class="rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <p class="text-[11px] uppercase tracking-wide text-slate-500">Последняя синхронизация с постаматом</p>
                  <p class="mt-1 text-sm font-semibold text-slate-900">{{ lockerHardwareSummary.lastEdgeSyncAt }}</p>
                </div>
              </div>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <p class="text-xs text-slate-600">Для редактирования используйте отдельный диалог с формой по разделам.</p>
                <button
                  type="button"
                  class="rounded-xl border border-teal-300 bg-teal-50 px-4 py-2 text-sm font-semibold text-teal-700 transition hover:bg-teal-100"
                  @click="openLockerHardwareDialog"
                >
                  Открыть конфигурацию оборудования
                </button>
              </div>
            </template>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <EntityTimeline
              title="Журнал событий"
              :events="lockerTimeline"
              :total="lockerCard?.timeline_total ?? lockerTimeline.length"
              :loading-more="lockerTimelineLoadingAll"
              @show-all="showAllLockerTimeline"
            />
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Комментарий оператора <span class="text-rose-600">*</span></h4>
            <p class="mt-1 text-xs text-slate-600">Для сохранения комментария поле обязательно.</p>
            <div class="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                ref="lockerCommentInputRef"
                v-model="lockerCommentText"
                rows="3"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                placeholder="Добавьте комментарий к постамату"
              />
              <button
                type="button"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="savingLockerComment"
                @click="submitLockerComment"
              >
                {{ savingLockerComment ? "Сохраняю..." : "Сохранить" }}
              </button>
            </div>
          </section>
        </div>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            @click="closeLockerCardDialog"
          >
            Закрыть
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isCellCardDialogOpen && selectedCell"
      class="ios-dialog-safe-bottom fixed inset-0 z-[70] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cell-card-dialog-title"
      @click.self="closeCellCardDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="cell-card-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Карточка ячейки · {{ selectedLocker?.locker_ref }} / #{{ selectedCell.cell_number }}
            </h3>
            <p class="mt-0.5 text-xs text-slate-600 sm:text-sm">
              Обновлено: {{ formatDateTime(selectedCell.updated_at) }}
            </p>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              v-if="state.role === 'admin'"
              type="button"
              class="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
              :disabled="runningManualOpen"
              @click="manualOpenSelectedCell"
            >
              {{ runningManualOpen ? "Выполняю..." : "Ручное открытие" }}
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              @click="openCellDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Закрыть карточку ячейки"
              @click="closeCellCardDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="cellCardState.error.value" class="mt-3" :message="cellCardState.error.value" />
        <ErrorBanner v-if="cellActionError" class="mt-3" :message="cellActionError" />
        <section
          v-if="cellActionSuccess"
          class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
          role="status"
          aria-live="polite"
        >
          {{ cellActionSuccess }}
        </section>

        <LoadingBlock v-if="cellCardState.loading.value && !cellCard" class="mt-3" />

        <div v-else-if="cellCard" class="mt-3 space-y-3">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Параметры ячейки</h4>
            <dl class="mt-2 grid gap-2 sm:grid-cols-2">
              <div
                v-for="entry in cellCardFieldEntries"
                :key="entry.key"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
              </div>
            </dl>
          </section>

          <BuyerCellQrPanel
            :locker-id="selectedCell.locker_id"
            :locker-ref="selectedLocker?.locker_ref ?? 'locker'"
            :cell-number="selectedCell.cell_number"
            :storefront-base-url="appConfig.storefrontBaseUrl"
            :core-api-base-url="appConfig.coreApiBaseUrl"
          />

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Назначение ожидаемого товара</h4>
            <p class="mt-1 text-xs text-slate-600">
              Выберите товар, который должен находиться в этой ячейке по матрице ожиданий.
            </p>

            <div v-if="state.role === 'admin'" class="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <select
                v-model="cellExpectedProductDraft"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                :disabled="runningCellAssignmentUpdate || productsState.loading.value"
              >
                <option value="">Не назначен</option>
                <option
                  v-for="product in activeProducts"
                  :key="`cell-dialog-${selectedCellId}-${product.product_id}`"
                  :value="product.product_id"
                >
                  {{ product.name }} · {{ product.sku }}
                </option>
              </select>
              <button
                type="button"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="runningCellAssignmentUpdate || !hasCellExpectedProductChanges"
                @click="saveExpectedProductForSelectedCell"
              >
                {{ runningCellAssignmentUpdate ? "Сохраняю..." : "Сохранить назначение" }}
              </button>
            </div>
            <p v-else class="mt-2 text-xs text-slate-500">Назначение товара доступно только роли admin.</p>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Ожидаемый и фактический товары</h4>
            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <article class="rounded-lg border border-slate-200 bg-white p-3">
                <p class="text-[11px] uppercase tracking-wide text-slate-500">Ожидаемый товар</p>
                <template v-if="expectedProductPreview">
                  <div class="mt-2 flex items-start gap-3">
                    <img
                      v-if="expectedProductPreview.image_url"
                      :src="resolveProductImageUrl(expectedProductPreview.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'thumb' })"
                      :alt="expectedProductPreview.name"
                      class="h-14 w-20 rounded-md border border-slate-200 object-cover"
                      loading="lazy"
                    />
                    <div
                      v-else
                      class="flex h-14 w-20 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400"
                    >
                      Нет фото
                    </div>
                    <div class="min-w-0">
                      <p class="truncate text-sm font-semibold text-slate-900">{{ expectedProductPreview.name }}</p>
                      <p class="mono mt-0.5 text-[11px] text-slate-500">{{ expectedProductPreview.sku }}</p>
                      <p
                        v-if="expectedProductPreview.price_minor !== undefined && expectedProductPreview.currency_code"
                        class="mt-1 text-xs text-slate-600"
                      >
                        {{ formatMoneyMinor(expectedProductPreview.price_minor, expectedProductPreview.currency_code) }}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="mt-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                    @click="openProductCardDialog(expectedProductPreview.product_id, 'expected')"
                  >
                    Карточка товара
                  </button>
                </template>
                <p v-else class="mt-2 text-xs text-slate-500">Не назначен.</p>
              </article>

              <article class="rounded-lg border border-slate-200 bg-white p-3">
                <p class="text-[11px] uppercase tracking-wide text-slate-500">Фактический товар</p>
                <template v-if="actualProductPreview">
                  <div class="mt-2 flex items-start gap-3">
                    <img
                      v-if="actualProductPreview.image_url"
                      :src="resolveProductImageUrl(actualProductPreview.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'thumb' })"
                      :alt="actualProductPreview.name"
                      class="h-14 w-20 rounded-md border border-slate-200 object-cover"
                      loading="lazy"
                    />
                    <div
                      v-else
                      class="flex h-14 w-20 shrink-0 items-center justify-center rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400"
                    >
                      Нет фото
                    </div>
                    <div class="min-w-0">
                      <p class="truncate text-sm font-semibold text-slate-900">{{ actualProductPreview.name }}</p>
                      <p class="mono mt-0.5 text-[11px] text-slate-500">{{ actualProductPreview.sku }}</p>
                      <p
                        v-if="actualProductPreview.price_minor !== undefined && actualProductPreview.currency_code"
                        class="mt-1 text-xs text-slate-600"
                      >
                        {{ formatMoneyMinor(actualProductPreview.price_minor, actualProductPreview.currency_code) }}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    class="mt-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                    @click="openProductCardDialog(actualProductPreview.product_id, 'actual')"
                  >
                    Карточка товара
                  </button>
                </template>
                <p v-else class="mt-2 text-xs text-slate-500">Товар не загружен в ячейку.</p>
              </article>
            </div>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <EntityTimeline
              title="Журнал событий"
              :events="cellTimeline"
              :total="cellCard?.timeline_total ?? cellTimeline.length"
              :loading-more="cellTimelineLoadingAll"
              @show-all="showAllCellTimeline"
            />
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Комментарий оператора <span class="text-rose-600">*</span></h4>
            <p class="mt-1 text-xs text-slate-600">Для сохранения комментария поле обязательно.</p>
            <div class="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                ref="cellCommentInputRef"
                v-model="cellCommentText"
                rows="3"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                placeholder="Добавьте комментарий к ячейке"
              />
              <button
                type="button"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="savingCellComment"
                @click="submitCellComment"
              >
                {{ savingCellComment ? "Сохраняю..." : "Сохранить" }}
              </button>
            </div>
          </section>
        </div>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            @click="closeCellCardDialog"
          >
            Закрыть
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isProductCardDialogOpen && selectedProductId.length > 0"
      class="ios-dialog-safe-bottom fixed inset-0 z-[70] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-card-dialog-title"
      @click.self="closeProductCardDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-2xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 id="product-card-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            {{ productDialogTitle }}
          </h3>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              @click="openProductDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Закрыть карточку товара"
              @click="closeProductCardDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="productCardState.error.value" class="mt-3" :message="productCardState.error.value" />
        <LoadingBlock v-if="productCardState.loading.value && !productCard" class="mt-3" />

        <div v-else-if="productCard" class="mt-3 space-y-3">
          <section class="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)]">
            <img
              v-if="selectedProduct?.image_url"
              :src="resolveProductImageUrl(selectedProduct.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'large' })"
              :alt="selectedProduct.name"
              class="h-28 w-full rounded-xl border border-slate-200 object-cover"
            />
            <div
              v-else
              class="flex h-28 w-full items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-400"
            >
              Нет фото
            </div>

            <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <p class="text-sm font-semibold text-slate-900">{{ selectedProduct?.name ?? productCard.title }}</p>
              <p class="mono mt-0.5 text-xs text-slate-500">{{ selectedProduct?.sku ?? productCard.subtitle }}</p>
              <p
                v-if="selectedProduct && selectedProduct.price_minor >= 0"
                class="mt-1 text-xs text-slate-600"
              >
                {{ formatMoneyMinor(selectedProduct.price_minor, selectedProduct.currency_code) }}
              </p>
              <p class="mt-1 text-xs text-slate-500">
                {{ productDialogSource === "expected" ? "Источник: ожидаемый товар в ячейке." : "Источник: фактический товар в ячейке." }}
              </p>
            </div>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Параметры товара</h4>
            <dl class="mt-2 grid gap-2 sm:grid-cols-2">
              <div
                v-for="entry in productCardFieldEntries"
                :key="entry.key"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
              </div>
            </dl>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Журнал изменений ({{ productTimelineTotal }})</h4>
                <p class="mt-1 text-xs text-slate-500">{{ productJournalSummaryText }}</p>
              </div>
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                :disabled="productTimelineTotal === 0"
                @click="openProductJournalDialog()"
              >
                Открыть журнал
              </button>
            </div>
          </section>
        </div>

        <div v-else class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Не удалось загрузить карточку товара.
        </div>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            @click="closeProductCardDialog"
          >
            Закрыть
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isLockerHardwareDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[70] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-hardware-dialog-title"
      @click.self="closeLockerHardwareDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-6xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5" @click.capture="handleHardwareHintClick">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="locker-hardware-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Конфигурация оборудования · {{ selectedLocker?.locker_ref ?? "—" }}
            </h3>
            <p class="mt-1 text-sm text-slate-600">
              По умолчанию здесь открывается последняя сохраненная конфигурация из центра. При необходимости замените форму данными из постамата, затем сохраните изменения или отправьте их в постамат.
            </p>
          </div>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              @click="openLockerHardwareDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
              aria-label="Закрыть диалог конфигурации оборудования"
              title="Закрыть"
              @click="closeLockerHardwareDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="lockerHardwareActionError" class="mt-3" :message="lockerHardwareActionError" />
        <div v-if="lockerHardwareActionSuccess" class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {{ lockerHardwareActionSuccess }}
        </div>

        <input
          ref="lockerHardwareRawDraftFileInputRef"
          type="file"
          class="hidden"
          accept=".json,application/json"
          @change="importLockerHardwareRawDraft"
        />

        <section class="mt-4 rounded-2xl border border-slate-300 bg-slate-100/90 p-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Конфигурация постамата</h3>
            <p class="mt-1 text-sm text-slate-600">
              Здесь находятся локальный черновик конфигурации и ключи JSON, которые не вынесены в отдельные поля формы.
            </p>
          </div>

          <div class="mt-4 space-y-3">
            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <div class="space-y-3">
                <div class="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                  <div class="min-w-0">
                    <h4 class="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-800">
                      <span>Конфигурация постамата (Черновик)</span>
                      <button
                        type="button"
                        class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600"
                        aria-label="Справка по жизненному циклу конфигурации постамата"
                        title="Справка по жизненному циклу конфигурации постамата"
                        @click.stop="openLockerHardwareRawDraftHelp"
                      >
                        ?
                      </button>
                      <StatusBadge :tone="lockerHardwareDraftStatusTone" :label="lockerHardwareDraftStatusLabel" />
                    </h4>
                    <p class="mt-1 max-w-3xl text-xs text-slate-500">
                      Этот черновик редактируется отдельно от формы. Пока не нажмете «Применить в форму», поля конфигурации не изменятся.
                    </p>
                  </div>
                  <div class="flex flex-wrap items-center gap-2 xl:max-w-[52rem] xl:justify-end">
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                      @click="openLockerHardwareRawDraftImportDialog"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M10 14V4m0 0 4 4m-4-4L6 8M4 15.5h12" />
                      </svg>
                      <span>Открыть файл JSON</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                      @click="exportLockerHardwareRawDraft"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M10 4v10m0 0 4-4m-4 4-4-4M4 15.5h12" />
                      </svg>
                      <span>Скачать черновик</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-100 disabled:opacity-40"
                      :disabled="refreshingLockerHardwareFromEdge || savingLockerHardware || applyingLockerHardware"
                      @click="refreshLockerHardwareFromEdge"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 10a6 6 0 0 1 10.4-4.1M16 10a6 6 0 0 1-10.4 4.1M14.5 3.5v3.7h-3.7M5.5 16.5v-3.7h3.7" />
                      </svg>
                      <span>{{ refreshingLockerHardwareFromEdge ? "Читаю постамат..." : "Взять текущую с постамата" }}</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                      :disabled="!lockerHardwareRawDraftDirty || savingLockerHardware || applyingLockerHardware || refreshingLockerHardwareFromEdge"
                      @click="cancelLockerHardwareRawDraftChanges"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M6 6l8 8M14 6l-8 8" />
                      </svg>
                      <span>Отменить изменения</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                      :disabled="!lockerHardwareRawDraftDirty"
                      @click="applyLockerHardwareRawDraft"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 10 3.2 3.2L15.5 5.5" />
                      </svg>
                      <span>Применить в форму</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                      :disabled="savingLockerHardware || applyingLockerHardware || refreshingLockerHardwareFromEdge || lockerHardwareMainActionsBlockedByRawDraft"
                      @click="saveLockerHardwareConfig"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M5 4.5h8l2 2v9H5zM7 4.5V8h6V4.5M8 13h4" />
                      </svg>
                      <span>{{ savingLockerHardware ? "Сохраняю..." : "Сохранить" }}</span>
                    </button>
                    <button
                      type="button"
                      class="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:opacity-40"
                      :disabled="applyingLockerHardware || savingLockerHardware || refreshingLockerHardwareFromEdge || lockerHardwareMainActionsBlockedByRawDraft"
                      @click="openLockerHardwareApplyConfirm"
                    >
                      <svg viewBox="0 0 20 20" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M4 10h10m0 0-3.5-3.5M14 10l-3.5 3.5M16 4.5v11" />
                      </svg>
                      <span>{{ applyingLockerHardware ? "Отправляю..." : "Отправить в постамат" }}</span>
                    </button>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
                  <label class="inline-flex items-center gap-2 text-xs text-slate-600">
                    <span class="flex items-center gap-2 font-semibold text-slate-700">
                      {{ hardwareFieldLabel("version") }}
                      <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('version')" :aria-label="hardwareFieldTooltip('version')">?</button>
                    </span>
                    <input
                      v-model.number="lockerHardwareFormConfig.version"
                      type="number"
                      min="1"
                      max="1000"
                      class="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                      :placeholder="hardwareFieldPlaceholder('version')"
                    />
                  </label>
                  <label class="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700">
                    <input
                      v-model="lockerHardwareRawDraftEditingEnabled"
                      type="checkbox"
                      class="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-300"
                    />
                    Редактировать JSON
                  </label>
                  <div class="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      class="rounded-md px-3 py-1 text-xs font-semibold transition"
                      :class="lockerHardwareRawDraftEditorMode === 'tree' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                      @click="setLockerHardwareRawDraftEditorMode('tree')"
                    >
                      Дерево
                    </button>
                    <button
                      type="button"
                      class="rounded-md px-3 py-1 text-xs font-semibold transition"
                      :class="lockerHardwareRawDraftEditorMode === 'text' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                      @click="setLockerHardwareRawDraftEditorMode('text')"
                    >
                      Текст
                    </button>
                  </div>
                  <button
                    type="button"
                    class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                    :disabled="!lockerHardwareRawDraftEditingEnabled"
                    @click="formatLockerHardwareRawDraft"
                  >
                    Форматировать
                  </button>
                  <button
                    type="button"
                    class="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                    @click="validateLockerHardwareRawDraft"
                  >
                    Проверить
                  </button>
                </div>

                <JsonEditorSurface
                  ref="lockerHardwareRawDraftEditorRef"
                  :text="lockerHardwareRawDraftText"
                  :mode="lockerHardwareRawDraftEditorMode"
                  :read-only="!lockerHardwareRawDraftEditingEnabled"
                  :main-menu-bar="false"
                  :navigation-bar="lockerHardwareRawDraftEditorMode === 'tree' && !isCompactJsonViewport"
                  :status-bar="lockerHardwareRawDraftEditorMode === 'text'"
                  :ask-to-format="lockerHardwareRawDraftEditorMode === 'text'"
                  min-height="22rem"
                  @update:text="handleLockerHardwareRawDraftEditorTextUpdate"
                  @update:mode="handleLockerHardwareRawDraftEditorModeUpdate"
                  @validation-change="handleLockerHardwareRawDraftValidationChange"
                />

                <p
                  class="text-xs"
                  :class="{
                    'text-rose-700': Boolean(lockerHardwareRawDraftParseError),
                    'text-amber-700': !lockerHardwareRawDraftParseError && lockerHardwareRawDraftDirty,
                    'text-slate-500': !lockerHardwareRawDraftParseError && !lockerHardwareRawDraftDirty,
                  }"
                >
                  {{ lockerHardwareRawDraftHintText }}
                </p>
              </div>
            </section>

            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Неподдержанные поля</h4>
                <p class="mt-1 text-xs text-slate-500">
                  Здесь показываются ключи из JSON, для которых в основной форме нет отдельного поля. Они попадут в preview, но backend принимает только ключи текущей схемы hardware-config.
                </p>
              </div>

              <div v-if="lockerHardwareUnknownFields.length === 0" class="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                Неподдержанных полей нет. Текущий JSON полностью покрывается основной формой.
              </div>

              <div v-else class="mt-3 space-y-3">
                <div
                  v-for="(entry, index) in lockerHardwareUnknownFields"
                  :key="`hardware-unknown-${entry.path}-${index}`"
                  class="rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">JSON path</p>
                      <p class="mt-1 font-mono text-xs text-slate-800">{{ entry.path }}</p>
                    </div>
                    <button
                      type="button"
                      class="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
                      @click="lockerHardwareUnknownFields.splice(index, 1)"
                    >
                      Удалить ключ
                    </button>
                  </div>
                  <textarea
                    v-model="entry.raw_json"
                    rows="5"
                    class="mt-3 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs leading-5 text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                    placeholder="{&quot;example&quot;: true}"
                  />
                  <p v-if="unknownHardwareFieldIssue(entry.path)" class="mt-2 text-xs text-rose-700">
                    {{ unknownHardwareFieldIssue(entry.path) }}
                  </p>
                  <p v-else class="mt-2 text-xs text-slate-500">
                    Используйте корректный JSON literal: строку в кавычках, число, `true` / `false`, `null`, массив или объект.
                  </p>
                </div>
              </div>
            </section>
          </div>
        </section>

        <section class="mt-4 rounded-2xl border border-slate-300 bg-slate-100/90 p-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Настройки аудио киоска</h3>
            <p class="mt-1 text-sm text-slate-600">
              Здесь выбирается, куда kiosk browser выводит голосовые подсказки: в HDMI, analog codec или custom Pulse sink.
            </p>
          </div>

          <div class="mt-4 grid gap-3 xl:grid-cols-2">
            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Аудиовыход</h4>
              <div class="mt-3 grid gap-3 md:grid-cols-2">
                <label class="block">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("audio.output_device") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('audio.output_device')" :aria-label="hardwareFieldTooltip('audio.output_device')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.audio.output_device" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in HARDWARE_AUDIO_OUTPUT_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("audio.output_device") }}</p>
                </label>

                <label v-if="lockerHardwareFormConfig.audio.output_device === 'custom_sink'" class="block">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("audio.custom_pulse_sink") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('audio.custom_pulse_sink')" :aria-label="hardwareFieldTooltip('audio.custom_pulse_sink')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.audio.custom_pulse_sink" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('audio.custom_pulse_sink')" />
                </label>
              </div>
            </section>
          </div>
        </section>

        <section class="mt-4 rounded-2xl border border-slate-300 bg-slate-100/90 p-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Оборудование</h3>
            <p class="mt-1 text-sm text-slate-600">
              Здесь показано, что постамат реально видит на своей стороне, и какие конфигурации он недавно синхронизировал.
            </p>
          </div>

          <div class="mt-4 grid gap-3 lg:grid-cols-2">
            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Обнаруженные порты</h4>
              <ul v-if="lockerHardwareDiscoveredPorts.length > 0" class="mt-3 space-y-2 text-xs text-slate-700">
                <li
                  v-for="(port, index) in lockerHardwareDiscoveredPorts"
                  :key="`hardware-dialog-port-${String(port.device_path ?? port.by_id_path ?? index)}`"
                  class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <p class="font-semibold text-slate-900">{{ String(port.device_path ?? "—") }}</p>
                  <p class="mt-1">{{ String(port.by_id_path ?? port.vid_pid ?? "без by-id / VID:PID") }}</p>
                </li>
              </ul>
              <p v-else class="mt-3 text-xs text-slate-500">Постамат еще не прислал список доступных serial-портов.</p>
              <p v-if="!lockerHardwareRuntimeConfigAvailable" class="mt-2 text-xs text-slate-500">Runtime-конфигурация с постамата еще не загружалась в этой сессии.</p>
            </section>

            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">История синхронизации</h4>
              <ul v-if="lockerHardwareHistory.length > 0" class="mt-3 space-y-2 text-xs text-slate-700">
                <li
                  v-for="item in lockerHardwareHistory.slice(0, 5)"
                  :key="`hardware-dialog-history-${item.history_id}`"
                  class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
                >
                  <p class="font-semibold text-slate-900">{{ item.entry_type }} · {{ item.source ?? "unknown" }}</p>
                  <p class="mt-1">{{ item.revision ?? "без revision" }}</p>
                  <p class="mt-1 text-slate-500">{{ item.created_at ? formatDateTime(item.created_at) : "время не указано" }}</p>
                </li>
              </ul>
              <p v-else class="mt-3 text-xs text-slate-500">История hardware-config пока не накоплена.</p>
            </section>
          </div>
        </section>

        <section class="mt-4 rounded-2xl border border-slate-300 bg-slate-100/90 p-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Настройки замков</h3>
            <p class="mt-1 text-sm text-slate-600">
              Сначала выберите профиль контроллера, затем проверьте подключение, протокол команд и связь логических ячеек с фактическими каналами.
            </p>
          </div>

          <div class="mt-4 grid gap-3 xl:grid-cols-2">
            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Замки: профиль</h4>
              <div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Базовый профиль</p>
                    <p class="mt-1 text-xs text-slate-500">Выберите шаблон контроллера, затем при необходимости скорректируйте поля ниже под конкретный постамат.</p>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="option in LOCKS_PROFILE_PRESET_OPTIONS"
                      :key="`locks-preset-${option.value}`"
                      type="button"
                      class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                      @click="applyLockerHardwarePreset(option.value)"
                    >
                      {{ option.label }}
                    </button>
                  </div>
                </div>
              </div>

              <div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-12">
                <label class="inline-flex items-center gap-2 text-sm text-slate-700 xl:col-span-3 xl:max-w-max" :title="hardwareFieldTooltip('locks.enabled')">
                  <input v-model="lockerHardwareFormConfig.locks.enabled" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-300" />
                  {{ hardwareFieldLabel("locks.enabled") }}
                </label>
                <label class="block xl:col-span-5">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.profile_name") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.profile_name')" :aria-label="hardwareFieldTooltip('locks.profile_name')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.profile_name" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.profile_name')" />
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("locks.profile_name") }}</p>
                </label>
                <label class="block md:max-w-sm xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.driver") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.driver')" :aria-label="hardwareFieldTooltip('locks.driver')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.locks.driver" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in LOCKS_DRIVER_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label class="block md:max-w-[12rem] xl:col-span-3">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.controller_address") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.controller_address')" :aria-label="hardwareFieldTooltip('locks.controller_address')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.locks.controller_address" type="number" min="1" max="255" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.controller_address')" />
                </label>
                <label class="block md:max-w-[12rem] xl:col-span-3">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.cell_count") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.cell_count')" :aria-label="hardwareFieldTooltip('locks.cell_count')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.locks.cell_count" type="number" min="1" max="512" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.cell_count')" />
                </label>
                <label v-if="locksUsesSirDriver" class="block md:max-w-[14rem] xl:col-span-3">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.command_encoding") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.command_encoding')" :aria-label="hardwareFieldTooltip('locks.command_encoding')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.locks.command_encoding" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in COMMAND_ENCODING_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label v-if="locksUsesSirDriver" class="block xl:col-span-6">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.open_command_template") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.open_command_template')" :aria-label="hardwareFieldTooltip('locks.open_command_template')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.open_command_template" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.open_command_template')" />
                </label>
              </div>

              <div v-if="!locksUsesSirDriver" class="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                Для `upus_skb_v3` команды и разбор ответов формируются встроенным драйвером edge. Ниже остаются только общие serial-настройки, адрес платы и mapping ячеек.
              </div>
            </section>

            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Замки: порт и serial</h4>
              <p class="mt-1 text-xs text-slate-500">Здесь собраны настройки выбора порта и параметры serial-подключения замков.</p>

              <div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-12">
                <label class="block xl:col-span-5 xl:max-w-[18rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.port_selection.mode") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.port_selection.mode')" :aria-label="hardwareFieldTooltip('locks.port_selection.mode')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.locks.port_selection.mode" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in PORT_SELECTION_MODE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("locks.port_selection.mode") }}</p>
                </label>
                <label v-if="lockerHardwareFormConfig.locks.port_selection.mode === 'explicit'" class="block md:col-span-1 xl:col-span-7">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.port_selection.device_path") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.port_selection.device_path')" :aria-label="hardwareFieldTooltip('locks.port_selection.device_path')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.port_selection.device_path" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.port_selection.device_path')" />
                </label>
                <label v-if="lockerHardwareFormConfig.locks.port_selection.mode === 'by_id'" class="block md:col-span-1 xl:col-span-7">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.port_selection.by_id_path") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.port_selection.by_id_path')" :aria-label="hardwareFieldTooltip('locks.port_selection.by_id_path')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.port_selection.by_id_path" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.port_selection.by_id_path')" />
                </label>
                <label v-if="lockerHardwareFormConfig.locks.port_selection.mode === 'by_vid_pid'" class="block md:max-w-[15rem] xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.port_selection.vid_pid") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.port_selection.vid_pid')" :aria-label="hardwareFieldTooltip('locks.port_selection.vid_pid')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.port_selection.vid_pid" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.port_selection.vid_pid')" />
                </label>
              </div>

              <div class="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <label class="block xl:max-w-[15rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.baud_rate") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.baud_rate')" :aria-label="hardwareFieldTooltip('locks.serial.baud_rate')">?</button>
                  </span>
                  <select :value="locksUsesCustomBaudRate ? 'custom' : String(lockerHardwareFormConfig.locks.serial.baud_rate)" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" @change="setLocksBaudPreset(String(($event.target as HTMLSelectElement).value))">
                    <option v-for="baudRate in STANDARD_BAUD_RATES" :key="`locks-baud-${baudRate}`" :value="String(baudRate)">{{ baudRate }}</option>
                    <option value="custom">Другое</option>
                  </select>
                  <input v-if="locksUsesCustomBaudRate" v-model="customLocksBaudRate" type="number" min="1" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.baud_rate')" @input="updateCustomBaudRate(lockerHardwareFormConfig.locks.serial, String(($event.target as HTMLInputElement).value))" />
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("locks.serial.baud_rate") }}</p>
                </label>
                <label class="block md:max-w-[10rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.data_bits") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.data_bits')" :aria-label="hardwareFieldTooltip('locks.serial.data_bits')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.locks.serial.data_bits" type="number" min="5" max="8" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.data_bits')" />
                </label>
                <label class="block xl:max-w-[13rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.parity") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.parity')" :aria-label="hardwareFieldTooltip('locks.serial.parity')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.locks.serial.parity" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in PARITY_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label class="block md:max-w-[10rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.stop_bits") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.stop_bits')" :aria-label="hardwareFieldTooltip('locks.serial.stop_bits')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.locks.serial.stop_bits" type="number" min="1" max="2" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.stop_bits')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.command_eol") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.command_eol')" :aria-label="hardwareFieldTooltip('locks.serial.command_eol')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.serial.command_eol" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.command_eol')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.frame_eol") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.frame_eol')" :aria-label="hardwareFieldTooltip('locks.serial.frame_eol')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.serial.frame_eol" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.frame_eol')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.serial.read_timeout_ms") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.serial.read_timeout_ms')" :aria-label="hardwareFieldTooltip('locks.serial.read_timeout_ms')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.locks.serial.read_timeout_ms" type="number" min="0" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.serial.read_timeout_ms')" />
                </label>
              </div>
            </section>
          </div>

          <section v-if="locksUsesSirDriver" class="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <h4 class="text-sm font-semibold text-slate-800">Замки: команды и состояния</h4>
            <div class="mt-3 space-y-3">
              <div class="grid gap-3 xl:grid-cols-3">
                <label class="block">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.state_command_template") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.state_command_template')" :aria-label="hardwareFieldTooltip('locks.state_command_template')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.state_command_template" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.state_command_template')" />
                </label>
                <label class="block">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.activated_pin_regex") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.activated_pin_regex')" :aria-label="hardwareFieldTooltip('locks.activated_pin_regex')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.activated_pin_regex" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.activated_pin_regex')" />
                </label>
                <label class="block">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("locks.button_state_regex") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('locks.button_state_regex')" :aria-label="hardwareFieldTooltip('locks.button_state_regex')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.locks.button_state_regex" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.button_state_regex')" />
                </label>
              </div>
              <div class="grid gap-3 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">button_state_map</p>
                      <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldTooltip("locks.button_state_map[].mapped_state") }}</p>
                    </div>
                    <button type="button" class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700" @click="addButtonStateMapRow">Добавить строку</button>
                  </div>
                  <div v-for="(item, index) in lockerHardwareFormConfig.locks.button_state_map" :key="`button-state-${index}`" class="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input v-model="item.raw_value" type="text" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.button_state_map[].raw_value')" />
                    <select v-model="item.mapped_state" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                      <option v-for="option in BUTTON_STATE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                    </select>
                    <button type="button" class="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" @click="removeButtonStateMapRow(index)">Удалить</button>
                  </div>
                </div>
                <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">open_success_patterns</p>
                      <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldTooltip("locks.open_success_patterns[]") }}</p>
                    </div>
                    <button type="button" class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700" @click="addOpenSuccessPatternRow">Добавить</button>
                  </div>
                  <div v-for="(item, index) in lockerHardwareFormConfig.locks.open_success_patterns" :key="`success-pattern-${index}`" class="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input v-model="item.value" type="text" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.open_success_patterns[]')" />
                    <button type="button" class="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" @click="removeOpenSuccessPatternRow(index)">Удалить</button>
                  </div>
                </div>
                <div class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">open_error_patterns</p>
                      <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldTooltip("locks.open_error_patterns[]") }}</p>
                    </div>
                    <button type="button" class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700" @click="addOpenErrorPatternRow">Добавить</button>
                  </div>
                  <div v-for="(item, index) in lockerHardwareFormConfig.locks.open_error_patterns" :key="`error-pattern-${index}`" class="mt-2 grid gap-2 sm:grid-cols-[1fr_auto]">
                    <input v-model="item.value" type="text" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.open_error_patterns[]')" />
                    <button type="button" class="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" @click="removeOpenErrorPatternRow(index)">Удалить</button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section class="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <span>Замки: mappings</span>
                <button
                  type="button"
                  class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600"
                  :title="`${hardwareFieldTooltip('locks.cell_mappings[].cell_id')} ${hardwareFieldTooltip('locks.cell_mappings[].physical_output')}`"
                  :aria-label="`${hardwareFieldTooltip('locks.cell_mappings[].cell_id')} ${hardwareFieldTooltip('locks.cell_mappings[].physical_output')}`"
                >
                  ?
                </button>
              </h4>
              <span class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                {{ lockerHardwareMappingsCellCount }} строк
              </span>
            </div>
            <div class="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div class="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <p>Ячейка: логический label в центре (`C1`, `C2`, ...).</p>
                <p class="mt-1">
                  Значение для команды открытия: то, что постамат подставляет в шаблон команды
                  (<code v-pre>{{cell.physical}}</code>) перед отправкой в serial.
                </p>
              </div>
              <div class="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                <label
                  v-for="item in lockerHardwareMappingsRows"
                  :key="`mapping-${item.canonicalCellId}`"
                  class="grid grid-cols-[3.5rem_1fr] items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                >
                  <span class="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-sm font-semibold text-slate-800">{{ item.displayCellId }}</span>
                  <input
                    :value="item.outputDraft"
                    type="text"
                    inputmode="numeric"
                    class="w-full rounded-md border border-slate-300 bg-white px-2 py-1 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
                    placeholder="1"
                    @input="updateLockerHardwareMappingOutput(item.canonicalCellId, String(($event.target as HTMLInputElement).value))"
                  />
                </label>
              </div>
              <p v-if="lockerHardwarePreservedCellMappings.length > 0" class="mt-3 text-xs text-amber-700">
                Найдены {{ lockerHardwarePreservedCellMappings.length }} mapping вне диапазона текущего количества ячеек. Они сохранятся в payload и доступны для детальной правки в блоке «Неподдержанные поля».
              </p>
            </div>
          </section>

          <section class="mt-3 rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <span>Замки: исключения для отдельных ячеек</span>
                <button
                  type="button"
                  class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600"
                  aria-label="Справка по исключениям для отдельных ячеек"
                  title="Справка по исключениям для отдельных ячеек"
                  @click.stop="openLockerHardwareCellOverridesHelp"
                >
                  ?
                </button>
              </h4>
              <button type="button" class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700" @click="addCellOverrideRow">Добавить исключение</button>
            </div>
            <div class="mt-3 grid gap-3 lg:grid-cols-2">
              <div v-if="lockerHardwareFormConfig.locks.per_cell_overrides.length === 0" class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-500">
                Пока нет исключений. Используйте этот блок только если одной ячейке нужна особая команда или особый канал.
              </div>
              <div v-for="(item, index) in lockerHardwareFormConfig.locks.per_cell_overrides" :key="`override-${index}`" class="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <div class="grid gap-2 md:grid-cols-[minmax(0,8rem)_minmax(0,10rem)_auto]">
                  <input v-model="item.cell_id" type="text" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.per_cell_overrides[].cell_id')" />
                  <input v-model.number="item.physical_output" type="number" min="1" max="4096" class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.per_cell_overrides[].physical_output')" />
                  <button type="button" class="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700" @click="removeCellOverrideRow(index)">Удалить</button>
                </div>
                <input v-model="item.open_command_template" type="text" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.per_cell_overrides[].open_command_template')" />
                <input v-model="item.state_command_template" type="text" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('locks.per_cell_overrides[].state_command_template')" />
              </div>
            </div>
          </section>
        </section>

        <section class="mt-4 rounded-2xl border border-slate-300 bg-slate-100/90 p-4">
          <div>
            <h3 class="text-base font-semibold text-slate-900">Настройки сканера</h3>
            <p class="mt-1 text-sm text-slate-600">
              Здесь задаются профиль обработки сканов и параметры подключения сканера к постамату.
            </p>
          </div>

          <div class="mt-4 grid gap-3 xl:grid-cols-2">
            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Сканер: профиль</h4>
              <div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-12">
                <label class="inline-flex items-center gap-2 text-sm text-slate-700 xl:col-span-3 xl:max-w-max" :title="hardwareFieldTooltip('scanner.enabled')">
                  <input v-model="lockerHardwareFormConfig.scanner.enabled" type="checkbox" class="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-300" />
                  {{ hardwareFieldLabel("scanner.enabled") }}
                </label>
                <label class="block xl:col-span-5">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.profile_name") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.profile_name')" :aria-label="hardwareFieldTooltip('scanner.profile_name')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.profile_name" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.profile_name')" />
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("scanner.profile_name") }}</p>
                </label>
                <label class="block md:max-w-[12rem] xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.parser_mode") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.parser_mode')" :aria-label="hardwareFieldTooltip('scanner.parser_mode')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.scanner.parser_mode" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in SCANNER_PARSER_MODE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label class="block md:max-w-[12rem] xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.default_role") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.default_role')" :aria-label="hardwareFieldTooltip('scanner.default_role')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.scanner.default_role" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in SCANNER_ROLE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label class="block md:max-w-[12rem] xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.default_type") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.default_type')" :aria-label="hardwareFieldTooltip('scanner.default_type')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.scanner.default_type" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in SCANNER_TYPE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
              </div>
            </section>

            <section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-4">
              <h4 class="text-sm font-semibold text-slate-800">Сканер: порт и serial</h4>
              <p class="mt-1 text-xs text-slate-500">Здесь собраны настройки выбора порта и параметры serial-подключения сканера.</p>

              <div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-12">
                <label class="block xl:col-span-5 xl:max-w-[18rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.port_selection.mode") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.port_selection.mode')" :aria-label="hardwareFieldTooltip('scanner.port_selection.mode')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.scanner.port_selection.mode" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in PORT_SELECTION_MODE_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                  <p class="mt-1 text-xs text-slate-500">{{ hardwareFieldHelper("scanner.port_selection.mode") }}</p>
                </label>
                <label v-if="lockerHardwareFormConfig.scanner.port_selection.mode === 'explicit'" class="block md:col-span-1 xl:col-span-7">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.port_selection.device_path") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.port_selection.device_path')" :aria-label="hardwareFieldTooltip('scanner.port_selection.device_path')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.port_selection.device_path" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.port_selection.device_path')" />
                </label>
                <label v-if="lockerHardwareFormConfig.scanner.port_selection.mode === 'by_id'" class="block md:col-span-1 xl:col-span-7">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.port_selection.by_id_path") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.port_selection.by_id_path')" :aria-label="hardwareFieldTooltip('scanner.port_selection.by_id_path')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.port_selection.by_id_path" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.port_selection.by_id_path')" />
                </label>
                <label v-if="lockerHardwareFormConfig.scanner.port_selection.mode === 'by_vid_pid'" class="block md:max-w-[15rem] xl:col-span-4">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.port_selection.vid_pid") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.port_selection.vid_pid')" :aria-label="hardwareFieldTooltip('scanner.port_selection.vid_pid')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.port_selection.vid_pid" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.port_selection.vid_pid')" />
                </label>
              </div>

              <div class="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <label class="block xl:max-w-[15rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.baud_rate") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.baud_rate')" :aria-label="hardwareFieldTooltip('scanner.serial.baud_rate')">?</button>
                  </span>
                  <select :value="scannerUsesCustomBaudRate ? 'custom' : String(lockerHardwareFormConfig.scanner.serial.baud_rate)" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" @change="setScannerBaudPreset(String(($event.target as HTMLSelectElement).value))">
                    <option v-for="baudRate in STANDARD_BAUD_RATES" :key="`scanner-baud-${baudRate}`" :value="String(baudRate)">{{ baudRate }}</option>
                    <option value="custom">Другое</option>
                  </select>
                  <input v-if="scannerUsesCustomBaudRate" v-model="customScannerBaudRate" type="number" min="1" class="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.baud_rate')" @input="updateCustomBaudRate(lockerHardwareFormConfig.scanner.serial, String(($event.target as HTMLInputElement).value))" />
                </label>
                <label class="block md:max-w-[10rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.data_bits") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.data_bits')" :aria-label="hardwareFieldTooltip('scanner.serial.data_bits')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.scanner.serial.data_bits" type="number" min="5" max="8" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.data_bits')" />
                </label>
                <label class="block xl:max-w-[13rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.parity") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.parity')" :aria-label="hardwareFieldTooltip('scanner.serial.parity')">?</button>
                  </span>
                  <select v-model="lockerHardwareFormConfig.scanner.serial.parity" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2">
                    <option v-for="option in PARITY_OPTIONS" :key="option.value" :value="option.value">{{ option.label }}</option>
                  </select>
                </label>
                <label class="block md:max-w-[10rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.stop_bits") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.stop_bits')" :aria-label="hardwareFieldTooltip('scanner.serial.stop_bits')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.scanner.serial.stop_bits" type="number" min="1" max="2" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.stop_bits')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.command_eol") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.command_eol')" :aria-label="hardwareFieldTooltip('scanner.serial.command_eol')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.serial.command_eol" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.command_eol')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.frame_eol") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.frame_eol')" :aria-label="hardwareFieldTooltip('scanner.serial.frame_eol')">?</button>
                  </span>
                  <input v-model="lockerHardwareFormConfig.scanner.serial.frame_eol" type="text" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.frame_eol')" />
                </label>
                <label class="block md:max-w-[12rem]">
                  <span class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {{ hardwareFieldLabel("scanner.serial.read_timeout_ms") }}
                    <button type="button" class="rounded-full border border-slate-300 px-1.5 py-0.5 text-[10px] text-slate-600" :title="hardwareFieldTooltip('scanner.serial.read_timeout_ms')" :aria-label="hardwareFieldTooltip('scanner.serial.read_timeout_ms')">?</button>
                  </span>
                  <input v-model.number="lockerHardwareFormConfig.scanner.serial.read_timeout_ms" type="number" min="0" class="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2" :placeholder="hardwareFieldPlaceholder('scanner.serial.read_timeout_ms')" />
                </label>
              </div>
            </section>
          </div>
        </section>
      </section>
    </div>

    <ValidationIssuesDialog
      :open="isDialogValidationOpen"
      :title="dialogValidationTitle"
      :intro="dialogValidationIntro"
      :issues="dialogValidationMessages"
      confirm-text="К полю"
      @close="closeDialogValidation"
    />

    <ValidationIssuesDialog
      :open="isLockerHardwareValidationDialogOpen"
      :title="lockerHardwareValidationDialogTitle"
      :intro="lockerHardwareValidationDialogIntro"
      :issues="lockerHardwareValidationMessages"
      confirm-text="Понятно"
      @close="closeLockerHardwareValidationDialog"
    />

    <div
      v-if="isLockerHardwareApplyConfirmOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[80] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-hardware-apply-title"
      @click.self="closeLockerHardwareApplyConfirm"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-4xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="locker-hardware-apply-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              {{ lockerHardwarePreviewDialogTitle }}
            </h3>
            <p class="mt-2 text-sm text-slate-700">
              {{ lockerHardwarePreviewDialogIntro }}
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeLockerHardwareApplyConfirm"
          >
            Закрыть
          </button>
        </div>

        <div class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Ошибочная конфигурация может нарушить связь со scanner или контроллером замков. Перед подтверждением сравните изменения с нужной версией постамата и убедитесь, что backend-валидация завершилась успешно.
        </div>

        <div
          v-if="lockerHardwarePreviewRequiresBackup"
          class="mt-3 rounded-xl border px-3 py-2 text-sm"
          :class="{
            'border-amber-200 bg-amber-50 text-amber-800': lockerHardwarePreviewBackupSummary.tone === 'amber',
            'border-slate-200 bg-slate-50 text-slate-700': lockerHardwarePreviewBackupSummary.tone === 'slate',
            'border-emerald-200 bg-emerald-50 text-emerald-800': lockerHardwarePreviewBackupSummary.tone === 'emerald',
            'border-rose-200 bg-rose-50 text-rose-800': lockerHardwarePreviewBackupSummary.tone === 'rose',
          }"
        >
          {{ lockerHardwarePreviewBackupSummary.text }}
        </div>

        <div v-if="lockerHardwarePreviewRequiresBackup" class="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700">
          <p class="font-semibold text-slate-900">Перед отправкой нужно:</p>
          <p class="mt-1">1. Скачать текущую конфигурацию постамата кнопкой `Скачать JSON постамата`.</p>
          <p class="mt-1">2. Убедиться, что файл сохранился и читается.</p>
          <p class="mt-1">3. Только после этого подтвердить отправку.</p>
        </div>

        <div class="mt-4 grid gap-3 lg:grid-cols-2">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex items-center justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Предварительная проверка</h4>
                <p class="mt-1 text-xs text-slate-500">{{ lockerHardwarePreviewIssuesText }}</p>
              </div>
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="toggleLockerHardwarePreviewMode"
              >
                {{ lockerHardwarePreviewToggleButtonText }}
              </button>
            </div>
            <ul v-if="lockerHardwareLocalIssues.length > 0" class="mt-3 space-y-2 text-sm text-rose-700">
              <li
                v-for="issue in lockerHardwareLocalIssues"
                :key="`preview-issue-${issue.field}-${issue.message}`"
                class="rounded-lg border border-rose-200 bg-white px-3 py-2"
              >
                <span class="font-semibold">{{ formatHardwarePathLabel(issue.field) }}:</span> {{ issue.message }}
              </li>
            </ul>
            <div v-else class="mt-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-700">
              Форма проходит локальную предварительную проверку.
            </div>

            <div class="mt-4 border-t border-slate-200 pt-4">
              <h4 class="text-sm font-semibold text-slate-800">Backend-валидация</h4>
              <p class="mt-1 text-xs text-slate-500">{{ lockerHardwarePreviewBackendText }}</p>
              <div
                v-if="lockerHardwarePreviewValidationState === 'checking'"
                class="mt-3 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
              >
                Проверяем JSON на backend и подготавливаем нормализованный payload.
              </div>
              <ul
                v-else-if="lockerHardwarePreviewValidationMessages.length > 0"
                class="mt-3 space-y-2 text-sm"
                :class="lockerHardwarePreviewValidationState === 'error' ? 'text-rose-700' : 'text-amber-700'"
              >
                <li
                  v-for="message in lockerHardwarePreviewValidationMessages"
                  :key="`preview-backend-${message}`"
                  class="rounded-lg border bg-white px-3 py-2"
                  :class="lockerHardwarePreviewValidationState === 'error' ? 'border-rose-200' : 'border-amber-200'"
                >
                  {{ message }}
                </li>
              </ul>
              <div
                v-else-if="lockerHardwarePreviewValidationState === 'invalid'"
                class="mt-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-amber-700"
              >
                Сначала исправьте локальные ошибки и некорректный JSON в неподдержанных полях, затем откройте preview еще раз.
              </div>
              <div
                v-else-if="lockerHardwarePreviewValidationState === 'valid'"
                class="mt-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-700"
              >
                Backend подтвердил конфигурацию. Именно этот нормализованный JSON будет сохранен и отправлен в постамат.
              </div>
            </div>
          </section>

          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Компактный diff</h4>
            <label class="mt-2 block text-xs font-semibold uppercase tracking-wide text-slate-500">
              База сравнения
              <select
                v-model="lockerHardwarePreviewCompareBase"
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm font-medium text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
              >
                <option v-for="option in HARDWARE_COMPARE_BASE_OPTIONS" :key="`compare-base-${option.value}`" :value="option.value">
                  {{ option.label }}
                </option>
              </select>
            </label>
            <p class="mt-2 text-xs text-slate-500">{{ lockerHardwarePreviewBaseLabel }} -> новая конфигурация формы</p>
            <div v-if="!lockerHardwarePreviewBaseHasData" class="mt-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-amber-700">
              Для выбранной базы сравнения пока нет данных. Загрузите конфигурацию с постамата или выберите другую базу.
            </div>
            <div v-else-if="lockerHardwarePreviewDiffSummary.length === 0" class="mt-3 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-700">
              Изменений между текущим snapshot и локальными изменениями нет.
            </div>
            <ul v-else class="mt-3 space-y-2 text-xs text-slate-700">
              <li
                v-for="item in lockerHardwarePreviewDiffSummary"
                :key="`preview-diff-${item.key}`"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <p class="font-semibold text-slate-900">{{ item.path }}</p>
                <p v-if="item.rawPath !== item.path" class="mt-1 font-mono text-[11px] text-slate-500">{{ item.rawPath }}</p>
                <p class="mt-1 text-slate-500">Было: {{ item.before }}</p>
                <p class="mt-1 text-slate-500">Станет: {{ item.after }}</p>
              </li>
            </ul>
          </section>
        </div>

        <div v-if="lockerHardwarePreviewShowsInlineCompare" class="mt-4 grid gap-3 lg:grid-cols-2">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex items-center justify-between gap-2">
              <h4 class="text-sm font-semibold text-slate-800">{{ lockerHardwarePreviewBaseLabel }}</h4>
              <div class="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition"
                  :class="lockerHardwarePreviewViewerMode === 'tree' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                  @click="setLockerHardwarePreviewViewerMode('tree')"
                >
                  Дерево
                </button>
                <button
                  type="button"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition"
                  :class="lockerHardwarePreviewViewerMode === 'text' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                  @click="setLockerHardwarePreviewViewerMode('text')"
                >
                  Текст
                </button>
              </div>
            </div>
            <JsonEditorSurface
              class="mt-2"
              :text="lockerHardwarePreviewBasePretty"
              :mode="lockerHardwarePreviewViewerMode"
              :read-only="true"
              menu-preset="viewer"
              :main-menu-bar="false"
              :navigation-bar="lockerHardwarePreviewViewerMode === 'tree'"
              :status-bar="lockerHardwarePreviewViewerMode === 'text'"
              min-height="20rem"
              @update:mode="handleLockerHardwarePreviewViewerModeUpdate"
            />
          </section>
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Новая конфигурация</h4>
            <JsonEditorSurface
              class="mt-2"
              :text="lockerHardwarePreviewOutgoingPretty"
              :mode="lockerHardwarePreviewViewerMode"
              :read-only="true"
              menu-preset="viewer"
              :main-menu-bar="false"
              :navigation-bar="lockerHardwarePreviewViewerMode === 'tree'"
              :status-bar="lockerHardwarePreviewViewerMode === 'text'"
              min-height="20rem"
              @update:mode="handleLockerHardwarePreviewViewerModeUpdate"
            />
          </section>
        </div>

        <div
          v-if="isLockerHardwareMobileCompareOpen"
          class="fixed inset-x-0 bottom-0 top-16 z-[81] rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl md:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="locker-hardware-mobile-compare-title"
        >
          <div class="mx-auto flex h-full max-w-3xl flex-col">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h4 id="locker-hardware-mobile-compare-title" class="text-sm font-semibold text-slate-900">
                  Сравнение JSON
                </h4>
                <p class="mt-1 text-xs text-slate-500">
                  На телефоне сравнение открывается отдельной панелью, чтобы JSON оставался читаемым.
                </p>
              </div>
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="closeLockerHardwareMobileCompare"
              >
                Закрыть
              </button>
            </div>

            <div class="mt-3 flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                class="rounded-md px-3 py-1 text-xs font-semibold transition"
                :class="lockerHardwareMobileCompareSide === 'base' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                @click="lockerHardwareMobileCompareSide = 'base'"
              >
                Было
              </button>
              <button
                type="button"
                class="rounded-md px-3 py-1 text-xs font-semibold transition"
                :class="lockerHardwareMobileCompareSide === 'next' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                @click="lockerHardwareMobileCompareSide = 'next'"
              >
                Станет
              </button>
              <div class="ml-auto flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
                <button
                  type="button"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition"
                  :class="lockerHardwarePreviewViewerMode === 'tree' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                  @click="setLockerHardwarePreviewViewerMode('tree')"
                >
                  Дерево
                </button>
                <button
                  type="button"
                  class="rounded-md px-3 py-1 text-xs font-semibold transition"
                  :class="lockerHardwarePreviewViewerMode === 'text' ? 'bg-teal-700 text-white' : 'text-slate-600 hover:bg-slate-100'"
                  @click="setLockerHardwarePreviewViewerMode('text')"
                >
                  Текст
                </button>
              </div>
            </div>

            <div class="mt-3 flex-1 min-h-0">
              <div v-if="lockerHardwareMobileCompareSide === 'base'" class="h-full">
                <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{{ lockerHardwarePreviewBaseLabel }}</p>
                <JsonEditorSurface
                  class="h-full"
                  :text="lockerHardwarePreviewBasePretty"
                  :mode="lockerHardwarePreviewViewerMode"
                  :read-only="true"
                  menu-preset="viewer"
                  :main-menu-bar="false"
                  :navigation-bar="lockerHardwarePreviewViewerMode === 'tree'"
                  :status-bar="lockerHardwarePreviewViewerMode === 'text'"
                  min-height="16rem"
                  @update:mode="handleLockerHardwarePreviewViewerModeUpdate"
                />
              </div>
              <div v-else class="h-full">
                <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Новая конфигурация</p>
                <JsonEditorSurface
                  class="h-full"
                  :text="lockerHardwarePreviewOutgoingPretty"
                  :mode="lockerHardwarePreviewViewerMode"
                  :read-only="true"
                  menu-preset="viewer"
                  :main-menu-bar="false"
                  :navigation-bar="lockerHardwarePreviewViewerMode === 'tree'"
                  :status-bar="lockerHardwarePreviewViewerMode === 'text'"
                  min-height="16rem"
                  @update:mode="handleLockerHardwarePreviewViewerModeUpdate"
                />
              </div>
            </div>
          </div>
        </div>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button
            v-if="lockerHardwarePreviewRequiresBackup"
            type="button"
            class="rounded-xl border border-indigo-300 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-40"
            :disabled="lockerHardwarePreviewBusy || lockerHardwarePreviewBackupState === 'downloading'"
            @click="downloadLockerHardwareAppliedBackup"
          >
            {{
              lockerHardwarePreviewBackupState === "downloading"
                ? "Скачиваю конфигурацию..."
                : "Скачать JSON постамата"
            }}
          </button>
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeLockerHardwareApplyConfirm"
          >
            Отмена
          </button>
          <button
            type="button"
            class="rounded-xl border border-amber-300 bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-40"
            :disabled="!lockerHardwareCanConfirmPreviewAction"
            @click="confirmLockerHardwarePreviewAction"
          >
            {{ lockerHardwarePreviewConfirmButtonText }}
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isLockerHardwareApplyBackupConfirmOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[82] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-hardware-backup-confirm-title"
      @click.self="closeLockerHardwareApplyBackupConfirm"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-lg rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="locker-hardware-backup-confirm-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Подтверждение резервной копии
            </h3>
            <p class="mt-1 text-sm text-slate-600">
              Перед отправкой конфигурации в постамат подтвердите, что резервная копия текущей конфигурации уже сохранена.
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeLockerHardwareApplyBackupConfirm"
          >
            Закрыть
          </button>
        </div>

        <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Отправка новой конфигурации может изменить рабочее состояние постамата. Перед продолжением убедитесь, что у вас есть резервная копия текущей конфигурации постамата.
        </div>

        <label class="mt-4 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-sm text-slate-700">
          <input
            v-model="lockerHardwarePreviewBackupConfirmed"
            type="checkbox"
            class="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-300"
          />
          <span>
            Я подтверждаю, что предварительно сделал резервную копию текущей конфигурации постамата и убедился, что файл сохранился и читается.
          </span>
        </label>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeLockerHardwareApplyBackupConfirm"
          >
            Отмена
          </button>
          <button
            type="button"
            class="rounded-xl border border-amber-300 bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-40"
            :disabled="!lockerHardwarePreviewBackupConfirmed || applyingLockerHardware"
            @click="confirmLockerHardwareApplyWithBackup"
          >
            {{ applyingLockerHardware ? "Отправляю..." : "Подтвердить отправку" }}
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isLockerHardwareFieldHelpDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[85] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-hardware-field-help-title"
      @click.self="closeLockerHardwareFieldHelpDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-lg rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="locker-hardware-field-help-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              {{ lockerHardwareFieldHelpTitle }}
            </h3>
            <p v-if="lockerHardwareFieldHelpPath" class="mt-1 font-mono text-xs text-slate-500">{{ lockerHardwareFieldHelpPath }}</p>
          </div>
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeLockerHardwareFieldHelpDialog"
          >
            Закрыть
          </button>
        </div>

        <div class="mt-3 space-y-3 text-sm text-slate-700">
          <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Что делает параметр</h4>
            <p class="mt-1 whitespace-pre-line leading-6 text-slate-800">{{ lockerHardwareFieldHelpText }}</p>
          </section>
          <section v-if="lockerHardwareFieldHelpMeta?.whenToChange" class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Когда менять</h4>
            <p class="mt-1 leading-6 text-slate-800">{{ lockerHardwareFieldHelpMeta?.whenToChange }}</p>
          </section>
          <section v-if="lockerHardwareFieldHelpMeta?.placeholder || lockerHardwareFieldHelpMeta?.helperText" class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Пример и подсказка</h4>
            <p v-if="lockerHardwareFieldHelpMeta?.placeholder" class="mt-1 font-mono text-xs text-slate-700">
              Пример: {{ lockerHardwareFieldHelpMeta?.placeholder }}
            </p>
            <p v-if="lockerHardwareFieldHelpMeta?.helperText" class="mt-1 leading-6 text-slate-800">
              {{ lockerHardwareFieldHelpMeta?.helperText }}
            </p>
          </section>
          <section v-if="lockerHardwareFieldHelpMeta?.options && lockerHardwareFieldHelpMeta.options.length > 0" class="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-xs font-semibold uppercase tracking-wide text-slate-500">Допустимые значения</h4>
            <ul class="mt-1 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-800">
              <li v-for="option in lockerHardwareFieldHelpMeta.options" :key="`field-help-option-${String(option.value)}`">
                {{ String(option.label) }} ({{ String(option.value) }})
              </li>
            </ul>
          </section>
        </div>
      </section>
    </div>

    <TimelineFilmDialog
      :open="isProductJournalDialogOpen"
      title="Журнал изменений товара"
      :events="productTimeline"
      :total="productTimelineTotal"
      :current-entry="productJournalEntryNumber"
      :loading="productTimelineLoadingAll"
      @close="closeProductJournalDialog"
      @previous="navigateProductJournal(1)"
      @next="navigateProductJournal(-1)"
      @open-help="openProductJournalHelpDialog"
    />

    <div
      v-if="isHelpDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[90] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-dialog-title"
      @click.self="closeHelpDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            {{ helpDialogTitle }}
          </h3>

          <button
            type="button"
            class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300"
            aria-label="Закрыть справку"
            @click="closeHelpDialog"
          >
            ×
          </button>
        </div>

        <div class="mt-3 space-y-3">
          <section
            v-if="showStatusLegend"
            class="rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <h4 class="text-sm font-bold text-slate-900">Легенда иконок и статусов</h4>
            <p class="mt-1 text-xs text-slate-600">Используется в карточках ячеек для быстрого распознавания состояния.</p>

            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <article
                v-for="item in cellStatusLegend"
                :key="`legend-cell-${item.key}`"
                class="rounded-lg border border-slate-200 bg-white p-2"
              >
                <span class="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-3" :class="item.toneClass">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.65"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-3 w-3"
                    aria-hidden="true"
                  >
                    <path v-for="path in helpCellStatusIconPaths(item.key)" :key="`legend-cell-${item.key}-${path}`" :d="path" />
                  </svg>
                  {{ item.label }}
                </span>
                <p class="mt-1 text-[11px] leading-4 text-slate-600">{{ item.description }}</p>
              </article>
            </div>

            <div class="mt-2 grid gap-2 sm:grid-cols-2">
              <article
                v-for="item in doorStatusLegend"
                :key="`legend-door-${item.key}`"
                class="rounded-lg border border-slate-200 bg-white p-2"
              >
                <span class="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold leading-3" :class="item.toneClass">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.65"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    class="h-3 w-3"
                    aria-hidden="true"
                  >
                    <path v-for="path in helpDoorStatusIconPaths(item.key)" :key="`legend-door-${item.key}-${path}`" :d="path" />
                  </svg>
                  {{ item.label }}
                </span>
                <p class="mt-1 text-[11px] leading-4 text-slate-600">{{ item.description }}</p>
              </article>
            </div>
          </section>

          <section
            v-for="(section, index) in helpSections"
            :key="`help-section-${helpDialogScope}-${index}`"
            class="rounded-xl border border-slate-200 bg-white p-3"
          >
            <h4 class="text-sm font-bold text-slate-900">{{ section.title }}</h4>

            <p
              v-for="(paragraph, paragraphIndex) in section.paragraphs"
              :key="`help-paragraph-${helpDialogScope}-${index}-${paragraphIndex}`"
              class="mt-1 text-xs leading-5 text-slate-700"
            >
              {{ paragraph }}
            </p>

            <ol
              v-if="section.steps.length > 0"
              class="mt-2 list-decimal space-y-1 pl-5 text-xs leading-5 text-slate-700"
            >
              <li v-for="(step, stepIndex) in section.steps" :key="`help-step-${helpDialogScope}-${index}-${stepIndex}`">
                {{ step }}
              </li>
            </ol>

            <ul
              v-if="section.bullets.length > 0"
              class="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-700"
            >
              <li v-for="(bullet, bulletIndex) in section.bullets" :key="`help-bullet-${helpDialogScope}-${index}-${bulletIndex}`">
                {{ bullet }}
              </li>
            </ul>
          </section>
        </div>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
            @click="closeHelpDialog"
          >
            Закрыть
          </button>
        </div>
      </section>
    </div>

    <EdgeDeployDialog
      :open="isEdgeDeployDialogOpen"
      :lockers="lockers"
      :preferred-locker-ref="selectedLockerRef"
      :initial-session-id="edgeDeploySessionId"
      :offline-dialog-open="isEdgeDeployOfflineDialogOpen"
      @close="closeEdgeDeployDialog"
      @session-id-change="updateEdgeDeploySessionId"
      @offline-dialog-open-change="updateEdgeDeployOfflineDialogOpen"
    />
  </AppShell>
</template>
