<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import type { CourierListItem, CourierStatus, CouriersResponse, EntityCardResponse } from "@postamat/api-client";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { adminApi } from "@/app/admin-api";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import EmptyState from "@/components/EmptyState.vue";
import EntityTimeline from "@/components/EntityTimeline.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import StatusBadge from "@/components/StatusBadge.vue";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { useValidationDialog, type ValidationDialogIssue } from "@/composables/useValidationDialog";
import { formatApiErrorMessage } from "@/lib/api-error";
import {
  generateCourierAccessCode,
  isCompatibleCourierAccessCode,
  normalizeCourierAccessCode,
} from "@/lib/courier-access-code";
import { readRememberedCourierAccessCodeState, rememberCourierAccessCode } from "@/lib/courier-access-code-cache";
import { formatDateTime } from "@/lib/format";
import { courierStatusTone } from "@/lib/status";
import { courierStatusLabel, entityFieldLabel, localizedScalarLabel } from "@/lib/labels";
import { buildQrCodeSvg, buildSvgDataUrl } from "@/lib/qr-code";
import couriersPageHelpRaw from "../../../../docs/HELP/pages/COURIERS_PAGE.md?raw";
import courierCardDialogHelpRaw from "../../../../docs/HELP/dialogs/COURIER_CARD_DIALOG.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

type CourierDialogMode = "create" | "edit";
type CourierValidationField = "first_name" | "last_name" | "access_code" | "comment";
type CourierValidationIssue = ValidationDialogIssue<CourierValidationField>;

type CourierMutationPayload = {
  first_name: string;
  last_name: string;
  phone_e164?: string;
  email?: string;
  status: CourierStatus;
  access_code?: string;
};

const route = useRoute();
const router = useRouter();
const { state } = useSession();
const courierDialogModeQueryKey = "courier_dialog";
const courierDialogIdQueryKey = "courier_id";

const filters = reactive({
  search: "",
  status: "" as "" | CourierStatus,
});

const form = reactive({
  first_name: "",
  last_name: "",
  phone_e164: "",
  email: "",
  status: "inactive" as CourierStatus,
  access_code: "",
});

const couriersState = useAsyncState<CouriersResponse>();
const courierCardState = useAsyncState<EntityCardResponse>();
const actionError = ref("");
const actionSuccess = ref("");
const saving = ref(false);
const selectedCourierId = ref<string | null>(null);
const isCourierDialogOpen = ref(false);
const courierDialogMode = ref<CourierDialogMode>("create");
const syncingDialogFromRoute = ref(false);
const courierTimelineMode = ref<"preview" | "all">("preview");
const courierTimelineLoadingAll = ref(false);
const isHelpDialogOpen = ref(false);
const helpDialogScope = ref<"page" | "courier_dialog">("page");
const courierValidation = useValidationDialog<CourierValidationField>({
  defaultTitle: "Не удалось сохранить курьера",
  defaultIntro: "Заполните и исправьте поля перед сохранением:",
});
const isCourierValidationDialogOpen = courierValidation.isOpen;
const courierValidationDialogTitle = courierValidation.title;
const courierValidationDialogIntro = courierValidation.intro;
const courierValidationMessages = courierValidation.messages;
const courierCommentText = ref("");
const courierCommentError = ref("");
const savingCourierComment = ref(false);
const rememberedAccessCode = ref("");
const rememberedAccessCodeStale = ref(false);
const qrCodeGenerating = ref(false);
const qrCodeBuildToken = ref(0);
const qrCodeSvgMarkup = ref("");
const qrCodeSvgDataUrl = ref("");
const qrCodeError = ref("");
const isAccessCodeRotationConfirmOpen = ref(false);
const pendingAccessCodeRotationPayload = ref<CourierMutationPayload | null>(null);
const pendingAccessCodeRotationValue = ref("");
const firstNameInputRef = ref<HTMLInputElement | null>(null);
const lastNameInputRef = ref<HTMLInputElement | null>(null);
const accessCodeInputRef = ref<HTMLInputElement | null>(null);
const courierCommentInputRef = ref<HTMLTextAreaElement | null>(null);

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

function readDialogModeFromQuery(): CourierDialogMode | null {
  const mode = readQueryValue(courierDialogModeQueryKey);
  if (mode === "create" || mode === "edit") {
    return mode;
  }
  return null;
}

async function loadCouriers(): Promise<void> {
  await couriersState.run(() =>
    adminApi.listCouriers({
      search: filters.search || undefined,
      status: filters.status || undefined,
    }),
  );
}

function resetCourierTimelineState(): void {
  courierTimelineMode.value = "preview";
  courierTimelineLoadingAll.value = false;
}

async function loadCourierCard(courierId: string, timelineMode: "preview" | "all" = courierTimelineMode.value): Promise<void> {
  courierTimelineMode.value = timelineMode;
  await courierCardState.run(() => adminApi.getEntityCard("courier", courierId, { timeline_mode: timelineMode }));
}

async function showAllCourierTimeline(): Promise<void> {
  if (!selectedCourierId.value || courierTimelineMode.value === "all" || courierTimelineLoadingAll.value) {
    return;
  }

  courierTimelineLoadingAll.value = true;
  try {
    await loadCourierCard(selectedCourierId.value, "all");
  } finally {
    courierTimelineLoadingAll.value = false;
  }
}

function resetCourierCardContext(): void {
  courierCardState.data.value = null;
  courierCardState.error.value = null;
  courierCommentText.value = "";
  courierCommentError.value = "";
  savingCourierComment.value = false;
  resetCourierTimelineState();
}

function resetForm(): void {
  form.first_name = "";
  form.last_name = "";
  form.phone_e164 = "";
  form.email = "";
  form.status = "inactive";
  form.access_code = "";
  selectedCourierId.value = null;
  rememberedAccessCode.value = "";
  rememberedAccessCodeStale.value = false;
  actionError.value = "";
  actionSuccess.value = "";
  closeAccessCodeRotationConfirm();
  courierValidation.reset();
  resetCourierCardContext();
}

function resetCourierDialogForm(): void {
  if (courierDialogMode.value === "edit" && selectedCourier.value) {
    applyCourierToForm(selectedCourier.value);
    void loadCourierCard(selectedCourier.value.courier_id);
    return;
  }

  resetForm();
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildCourierQrFileName(): string {
  return selectedCourierId.value
    ? `courier-access-qr-${selectedCourierId.value}.svg`
    : "courier-access-qr-draft.svg";
}

function openPageHelpDialog(): void {
  helpDialogScope.value = "page";
  isHelpDialogOpen.value = true;
}

function openCourierDialogHelpDialog(): void {
  helpDialogScope.value = "courier_dialog";
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
}

function fillGeneratedAccessCode(): void {
  form.access_code = generateCourierAccessCode();
  actionError.value = "";
}

function collectCourierValidationIssues(
  firstName: string,
  lastName: string,
  accessCode: string,
  isCreating: boolean,
): CourierValidationIssue[] {
  const issues: CourierValidationIssue[] = [];

  if (!firstName) {
    issues.push({ field: "first_name", message: "Поле «Имя» обязательно для заполнения." });
  }

  if (!lastName) {
    issues.push({ field: "last_name", message: "Поле «Фамилия» обязательно для заполнения." });
  }

  if (isCreating && !accessCode) {
    issues.push({ field: "access_code", message: "Поле access_code обязательно при создании курьера." });
  }

  if (accessCode && !isCompatibleCourierAccessCode(accessCode)) {
    issues.push({
      field: "access_code",
      message: "Поле access_code должно начинаться с courier_code: и содержать только буквы, цифры, двоеточие, точку, дефис или _.",
    });
  }

  return issues;
}

function openCourierValidationDialog(
  issues: CourierValidationIssue[],
  options?: {
    title?: string;
    intro?: string;
  },
): void {
  courierValidation.open(issues, options);
}

async function closeCourierValidationDialog(): Promise<void> {
  const inputByField: Record<CourierValidationField, HTMLInputElement | HTMLTextAreaElement | null> = {
    first_name: firstNameInputRef.value,
    last_name: lastNameInputRef.value,
    access_code: accessCodeInputRef.value,
    comment: courierCommentInputRef.value,
  };
  await courierValidation.close((field) => inputByField[field]);
}

function applyCourierToForm(item: CourierListItem): void {
  form.first_name = item.first_name;
  form.last_name = item.last_name;
  form.phone_e164 = item.phone_e164 ?? "";
  form.email = item.email ?? "";
  form.status = item.status;
  form.access_code = "";
  selectedCourierId.value = item.courier_id;
  const rememberedState = readRememberedCourierAccessCodeState(item.courier_id, {
    expectedUpdatedAt: item.updated_at,
  });
  rememberedAccessCode.value = rememberedState.accessCode;
  rememberedAccessCodeStale.value = rememberedState.stale;
  actionError.value = "";
  actionSuccess.value = "";
  courierValidation.reset();
  resetCourierCardContext();
}

async function openCreateDialog(): Promise<void> {
  const activeMode = readDialogModeFromQuery();
  const activeCourierId = readQueryValue(courierDialogIdQueryKey);

  if (activeMode === "create" && activeCourierId.length === 0) {
    if (!isCourierDialogOpen.value) {
      await syncDialogFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [courierDialogModeQueryKey]: "create",
  };
  delete nextQuery[courierDialogIdQueryKey];
  await router.replace({ query: nextQuery });
}

async function openEditDialog(item: CourierListItem): Promise<void> {
  const activeMode = readDialogModeFromQuery();
  const activeCourierId = readQueryValue(courierDialogIdQueryKey);

  if (activeMode === "edit" && activeCourierId === item.courier_id) {
    if (!isCourierDialogOpen.value) {
      await syncDialogFromRoute();
    }
    return;
  }

  await router.replace({
    query: {
      ...route.query,
      [courierDialogModeQueryKey]: "edit",
      [courierDialogIdQueryKey]: item.courier_id,
    },
  });
}

function closeCourierDialog(): void {
  const activeMode = readDialogModeFromQuery();
  const activeCourierId = readQueryValue(courierDialogIdQueryKey);

  if (activeMode || activeCourierId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[courierDialogModeQueryKey];
    delete nextQuery[courierDialogIdQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }

  clearCourierDialogState();
}

function clearCourierDialogState(): void {
  isCourierDialogOpen.value = false;
  courierDialogMode.value = "create";
  closeAccessCodeRotationConfirm();
  resetForm();
  if (helpDialogScope.value === "courier_dialog") {
    isHelpDialogOpen.value = false;
    helpDialogScope.value = "page";
  }
}

function openAccessCodeRotationConfirm(payload: CourierMutationPayload, accessCode: string): void {
  pendingAccessCodeRotationPayload.value = payload;
  pendingAccessCodeRotationValue.value = accessCode;
  isAccessCodeRotationConfirmOpen.value = true;
}

function closeAccessCodeRotationConfirm(): void {
  isAccessCodeRotationConfirmOpen.value = false;
  pendingAccessCodeRotationPayload.value = null;
  pendingAccessCodeRotationValue.value = "";
}

async function syncDialogFromRoute(): Promise<void> {
  if (syncingDialogFromRoute.value) {
    return;
  }

  syncingDialogFromRoute.value = true;

  try {
    const routeMode = readDialogModeFromQuery();
    const routeCourierId = readQueryValue(courierDialogIdQueryKey);

    if (!routeMode) {
      if (routeCourierId.length > 0) {
        const nextQuery = { ...route.query };
        delete nextQuery[courierDialogIdQueryKey];
        await router.replace({ query: nextQuery });
        return;
      }

      clearCourierDialogState();
      return;
    }

    if (routeMode === "create") {
      if (!(isCourierDialogOpen.value && courierDialogMode.value === "create")) {
        resetForm();
        resetCourierTimelineState();
        courierDialogMode.value = "create";
        isCourierDialogOpen.value = true;
      }

      if (routeCourierId.length > 0) {
        const nextQuery = { ...route.query };
        delete nextQuery[courierDialogIdQueryKey];
        await router.replace({ query: nextQuery });
      }
      return;
    }

    if (routeCourierId.length === 0) {
      clearCourierDialogState();
      const nextQuery = { ...route.query };
      delete nextQuery[courierDialogModeQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    if (
      isCourierDialogOpen.value &&
      courierDialogMode.value === "edit" &&
      selectedCourierId.value === routeCourierId
    ) {
      if (!courierCardState.data.value && !courierCardState.loading.value) {
        await loadCourierCard(routeCourierId);
      }
      return;
    }

    const targetCourier = (couriersState.data.value?.items ?? []).find((item) => item.courier_id === routeCourierId);
    if (!targetCourier) {
      clearCourierDialogState();
      actionError.value = "Курьер не найден или недоступен для редактирования.";
      const nextQuery = { ...route.query };
      delete nextQuery[courierDialogModeQueryKey];
      delete nextQuery[courierDialogIdQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    applyCourierToForm(targetCourier);
    resetCourierTimelineState();
    courierDialogMode.value = "edit";
    isCourierDialogOpen.value = true;
    await loadCourierCard(routeCourierId);
  } finally {
    syncingDialogFromRoute.value = false;
  }
}

function shouldConfirmAccessCodeRotation(accessCode: string): boolean {
  if (courierDialogMode.value !== "edit" || accessCode.length === 0) {
    return false;
  }

  if (rememberedAccessCodeStale.value || rememberedAccessCode.value.length === 0) {
    return true;
  }

  return accessCode !== rememberedAccessCode.value;
}

async function persistCourier(payload: CourierMutationPayload, accessCode: string): Promise<void> {
  saving.value = true;

  try {
    if (courierDialogMode.value === "edit" && selectedCourierId.value) {
      const updated = await adminApi.updateCourier(selectedCourierId.value, payload);
      if (accessCode) {
        rememberCourierAccessCode(selectedCourierId.value, accessCode, {
          updatedAt: updated.updated_at,
        });
        rememberedAccessCode.value = accessCode;
        rememberedAccessCodeStale.value = false;
        form.access_code = "";
      }
      actionSuccess.value = accessCode
        ? "Курьер обновлен. Предыдущий код доступа стал недействительным, а новый QR-код сохранен в текущей admin-сессии и готов к печати."
        : "Курьер обновлен.";
      await loadCouriers();
      await loadCourierCard(selectedCourierId.value);
      return;
    }

    const created = await adminApi.createCourier({
      ...payload,
      access_code: accessCode,
    });
    selectedCourierId.value = created.courier_id;
    rememberCourierAccessCode(created.courier_id, accessCode, {
      updatedAt: created.updated_at,
    });
    rememberedAccessCode.value = accessCode;
    rememberedAccessCodeStale.value = false;
    form.access_code = "";
    courierDialogMode.value = "edit";
    actionSuccess.value = "Курьер создан. QR-код доступа сохранен в текущей admin-сессии и готов к печати или скачиванию.";

    await loadCouriers();
    await loadCourierCard(created.courier_id);
    await router.replace({
      query: {
        ...route.query,
        [courierDialogModeQueryKey]: "edit",
        [courierDialogIdQueryKey]: created.courier_id,
      },
    });
  } catch (error) {
    actionError.value = formatApiErrorMessage(error, "Не удалось сохранить курьера");
  } finally {
    saving.value = false;
  }
}

async function saveCourier(): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";

  const firstName = form.first_name.trim();
  const lastName = form.last_name.trim();
  const accessCode = normalizeCourierAccessCode(form.access_code);
  const issues = collectCourierValidationIssues(firstName, lastName, accessCode, courierDialogMode.value === "create");

  if (issues.length > 0) {
    openCourierValidationDialog(issues);
    return;
  }

  const payload: CourierMutationPayload = {
    first_name: firstName,
    last_name: lastName,
    phone_e164: form.phone_e164.trim() || undefined,
    email: form.email.trim() || undefined,
    status: form.status,
    access_code: accessCode || undefined,
  };

  if (shouldConfirmAccessCodeRotation(accessCode)) {
    openAccessCodeRotationConfirm(payload, accessCode);
    return;
  }

  await persistCourier(payload, accessCode);
}

async function confirmAccessCodeRotation(): Promise<void> {
  const payload = pendingAccessCodeRotationPayload.value;
  const accessCode = pendingAccessCodeRotationValue.value;
  if (!payload || !accessCode || saving.value) {
    return;
  }

  closeAccessCodeRotationConfirm();
  await persistCourier(payload, accessCode);
}

async function submitCourierComment(): Promise<void> {
  if (!selectedCourierId.value) {
    return;
  }

  const commentText = courierCommentText.value.trim();
  if (commentText.length === 0) {
    openCourierValidationDialog(
      [{ field: "comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }],
      {
        title: "Не удалось сохранить комментарий",
        intro: "Заполните обязательное поле перед сохранением комментария:",
      },
    );
    return;
  }

  savingCourierComment.value = true;
  courierCommentError.value = "";

  try {
    await adminApi.addComment({
      entity_type: "courier",
      entity_id: selectedCourierId.value,
      comment_text: commentText,
    });
    courierCommentText.value = "";
    await loadCourierCard(selectedCourierId.value);
  } catch (error) {
    courierCommentError.value = formatApiErrorMessage(error, "Не удалось сохранить комментарий");
  } finally {
    savingCourierComment.value = false;
  }
}

onMounted(async () => {
  await loadCouriers();
  await syncDialogFromRoute();
});

useGlobalRefresh(async () => {
  await loadCouriers();
  if (courierDialogMode.value === "edit" && selectedCourierId.value) {
    await loadCourierCard(selectedCourierId.value);
  }
});

watch(
  () => route.query,
  () => {
    void syncDialogFromRoute();
  },
);

watch(
  () => [filters.search, filters.status],
  () => {
    void loadCouriers();
  },
);

const hasItems = computed(() => (couriersState.data.value?.items.length ?? 0) > 0);
const selectedCourier = computed(() => {
  if (!selectedCourierId.value) {
    return null;
  }

  return (couriersState.data.value?.items ?? []).find((item) => item.courier_id === selectedCourierId.value) ?? null;
});
const courierCard = computed(() => courierCardState.data.value?.card ?? null);
const courierCardFieldEntries = computed(() =>
  Object.entries(courierCard.value?.fields ?? {}).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  })),
);
const courierTimeline = computed(() => courierCard.value?.timeline ?? []);
const normalizedAccessCode = computed(() => normalizeCourierAccessCode(form.access_code));
const hasUnsavedCompatibleAccessCode = computed(
  () => normalizedAccessCode.value.length > 0 && isCompatibleCourierAccessCode(normalizedAccessCode.value),
);
const qrPreviewAccessCode = computed(() => rememberedAccessCode.value);
const isShowingRememberedAccessCode = computed(
  () => normalizedAccessCode.value.length === 0 && rememberedAccessCode.value.length > 0,
);
const isAccessCodeRotationPending = computed(
  () => courierDialogMode.value === "edit" && normalizedAccessCode.value.length > 0 && normalizedAccessCode.value !== rememberedAccessCode.value,
);
const helpRaw = computed(() => (helpDialogScope.value === "page" ? couriersPageHelpRaw : courierCardDialogHelpRaw));
const helpSections = computed(() => parseHelpSections(helpRaw.value));
const helpDialogTitle = computed(() =>
  helpDialogScope.value === "page" ? "Справка по странице Курьеры" : "Справка по диалогу Карточка курьера",
);
const qrPreviewAlt = computed(() =>
  qrPreviewAccessCode.value ? `QR access code ${qrPreviewAccessCode.value}` : "QR access code preview",
);
const courierDisplayName = computed(() => {
  if (selectedCourier.value && rememberedAccessCode.value) {
    return selectedCourier.value.full_name;
  }

  const draftName = [form.first_name.trim(), form.last_name.trim()].filter(Boolean).join(" ").trim();
  return draftName || "Новый курьер";
});
const hasQrCodePreview = computed(() => Boolean(qrPreviewAccessCode.value && qrCodeSvgMarkup.value && qrCodeSvgDataUrl.value));
const hasCompatibleAccessCode = computed(() => isCompatibleCourierAccessCode(normalizedAccessCode.value));
const courierDialogTitle = computed(() => {
  if (courierDialogMode.value === "edit") {
    return selectedCourier.value ? `Редактирование · ${selectedCourier.value.full_name}` : "Редактирование курьера";
  }

  return "Создание курьера";
});
const courierDialogSubtitle = computed(() =>
  courierDialogMode.value === "edit"
    ? "Измените данные курьера, при необходимости ротируйте access_code и распечатайте новый QR."
    : "Заполните карточку нового курьера, сгенерируйте access_code и подготовьте QR к печати.",
);

function downloadCourierAccessQr(): void {
  if (!hasQrCodePreview.value) {
    actionError.value = "Сохраните или введите совместимый access_code, чтобы скачать QR-код.";
    return;
  }

  actionError.value = "";

  const link = document.createElement("a");
  link.href = qrCodeSvgDataUrl.value;
  link.download = buildCourierQrFileName();
  document.body.append(link);
  link.click();
  link.remove();
}

function printCourierAccessQr(): void {
  if (!hasQrCodePreview.value || !qrPreviewAccessCode.value) {
    actionError.value = "Сохраните или введите совместимый access_code, чтобы распечатать QR-код.";
    return;
  }

  actionError.value = "";

  const printWindow = window.open("about:blank", "_blank", "width=480,height=640");
  if (!printWindow) {
    actionError.value = "Браузер заблокировал окно печати. Разрешите всплывающие окна и повторите.";
    return;
  }

  const title = escapeHtml(courierDisplayName.value);
  const accessCode = escapeHtml(qrPreviewAccessCode.value);
  const printHtml = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Печать QR-кода курьера</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
      .wrap { max-width: 360px; margin: 0 auto; text-align: center; }
      .title { font-weight: 700; font-size: 18px; margin-bottom: 4px; }
      .meta { color: #475569; font-size: 12px; margin-bottom: 16px; }
      .code { border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; background: #ffffff; }
      .code svg { width: 100%; height: auto; display: block; }
      .access-code { margin-top: 12px; font-size: 18px; letter-spacing: 1px; font-family: monospace; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="title">${title}</div>
      <div class="meta">Код доступа курьера</div>
      <div class="code">${qrCodeSvgMarkup.value}</div>
      <div class="access-code">${accessCode}</div>
    </div>
  </body>
</html>`;

  try {
    printWindow.document.open();
    printWindow.document.write(printHtml);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => {
      try {
        printWindow.print();
      } catch {
        actionError.value = "Не удалось автоматически открыть печать. Используйте Ctrl/Cmd+P в окне QR-кода.";
      }
    }, 180);
  } catch {
    actionError.value = "Не удалось сформировать окно печати в текущем браузере.";
  }
}

watch(
  qrPreviewAccessCode,
  (accessCode) => {
    const requestToken = qrCodeBuildToken.value + 1;
    qrCodeBuildToken.value = requestToken;
    qrCodeError.value = "";

    if (!accessCode) {
      qrCodeGenerating.value = false;
      qrCodeSvgMarkup.value = "";
      qrCodeSvgDataUrl.value = "";
      return;
    }

    if (!isCompatibleCourierAccessCode(accessCode)) {
      qrCodeGenerating.value = false;
      qrCodeSvgMarkup.value = "";
      qrCodeSvgDataUrl.value = "";
      qrCodeError.value = "QR-код для курьера должен содержать access_code формата courier_code:... Тогда его распознает edge-agent и симулятор включит режим пополнения.";
      return;
    }

    qrCodeGenerating.value = true;

    void (async () => {
      try {
        const svgMarkup = await buildQrCodeSvg(accessCode);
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
        qrCodeError.value = "Не удалось сформировать QR-код для текущего access_code.";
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
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader
      title="AD-08 · Курьеры"
      subtitle="Управление доступом курьеров к сценариям загрузки"
    >
      <template #actions>
        <button
          v-if="state.role === 'admin'"
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="openCreateDialog"
        >
          Новый курьер
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="couriersState.error.value" :message="couriersState.error.value" />
    <ErrorBanner v-if="actionError && !isCourierDialogOpen" :message="actionError" />

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Поиск</span>
          <input
            v-model="filters.search"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="ФИО, e-mail, телефон"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус</span>
          <select
            v-model="filters.status"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="">Все</option>
            <option value="active">{{ courierStatusLabel("active") }}</option>
            <option value="inactive">{{ courierStatusLabel("inactive") }}</option>
            <option value="disabled">{{ courierStatusLabel("disabled") }}</option>
          </select>
        </label>
      </div>
    </section>

    <LoadingBlock v-if="couriersState.loading.value && !couriersState.data.value" />

    <section v-else class="glass-panel overflow-hidden">
      <div class="border-b border-slate-200 px-4 py-3">
        <p class="text-sm font-semibold text-slate-800">Найдено курьеров: {{ couriersState.data.value?.total ?? 0 }}</p>
      </div>

      <div class="hidden overflow-x-auto md:block">
        <table class="min-w-full border-collapse text-sm">
          <thead class="bg-slate-100/80 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th class="px-4 py-3">ФИО</th>
              <th class="px-4 py-3">Контакты</th>
              <th class="px-4 py-3">Статус</th>
              <th class="px-4 py-3">Обновлен</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="item in couriersState.data.value?.items ?? []"
              :key="item.courier_id"
              class="ui-clickable border-b border-slate-100 transition hover:bg-slate-50"
              :class="isCourierDialogOpen && selectedCourierId === item.courier_id ? 'bg-teal-50/60' : ''"
              @click="openEditDialog(item)"
            >
              <td class="px-4 py-3 text-slate-800">
                <p class="font-semibold">{{ item.full_name }}</p>
              </td>
              <td class="px-4 py-3 text-xs text-slate-600">
                <p>{{ item.phone_e164 ?? "—" }}</p>
                <p>{{ item.email ?? "—" }}</p>
              </td>
              <td class="px-4 py-3">
                <StatusBadge :label="courierStatusLabel(item.status)" :tone="courierStatusTone(item.status)" />
              </td>
              <td class="px-4 py-3 text-xs text-slate-500">{{ formatDateTime(item.updated_at) }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="space-y-3 p-3 md:hidden">
        <article
          v-for="item in couriersState.data.value?.items ?? []"
          :key="item.courier_id"
          class="rounded-xl border border-slate-200 bg-white p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-semibold text-slate-900">{{ item.full_name }}</p>
            <StatusBadge :label="courierStatusLabel(item.status)" :tone="courierStatusTone(item.status)" />
          </div>
          <p class="mt-1 text-xs text-slate-600">{{ item.phone_e164 ?? "—" }}</p>
          <p class="text-xs text-slate-600">{{ item.email ?? "—" }}</p>
          <p class="mt-1 text-xs text-slate-500">{{ formatDateTime(item.updated_at) }}</p>
          <button
            type="button"
            class="mt-2 rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700"
            @click="openEditDialog(item)"
          >
            Открыть карточку
          </button>
        </article>
      </div>

      <div v-if="!hasItems" class="p-4">
        <EmptyState title="Курьеры не найдены" description="Измените фильтры и повторите поиск." />
      </div>
    </section>

    <ValidationIssuesDialog
      :open="isCourierValidationDialogOpen"
      :title="courierValidationDialogTitle"
      :intro="courierValidationDialogIntro"
      :issues="courierValidationMessages"
      @close="closeCourierValidationDialog"
    />

    <div
      v-if="isCourierDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="courier-dialog-title"
      @click.self="closeCourierDialog"
    >
      <section class="glass-panel mx-auto w-full max-w-3xl p-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="courier-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              {{ courierDialogTitle }}
            </h3>
            <p class="mt-1 text-xs text-slate-600">{{ courierDialogSubtitle }}</p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="openCourierDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              aria-label="Закрыть карточку курьера"
              @click="closeCourierDialog"
            >
              ×
            </button>
          </div>
        </div>

        <ErrorBanner v-if="actionError" class="mt-3" :message="actionError" />
        <p v-if="actionSuccess" class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {{ actionSuccess }}
        </p>
        <ErrorBanner v-if="courierCardState.error.value" class="mt-3" :message="courierCardState.error.value" />

        <p v-if="state.role !== 'admin'" class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
          Изменение курьеров доступно только роли администратора.
        </p>

        <form class="mt-3 space-y-3" @submit.prevent="saveCourier">
          <div class="grid grid-cols-2 gap-2">
            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Имя</span>
              <input ref="firstNameInputRef" v-model="form.first_name" type="text" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'" />
            </label>
            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Фамилия</span>
              <input ref="lastNameInputRef" v-model="form.last_name" type="text" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'" />
            </label>
          </div>

          <label class="block">
            <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Телефон (E.164)</span>
            <input
              v-model="form.phone_e164"
              type="text"
              inputmode="tel"
              autocomplete="tel"
              class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              :disabled="state.role !== 'admin'"
              placeholder="+79991234567"
            />
            <p class="mt-1 text-[11px] text-slate-500">Формат: международный номер, начинается с `+` и кода страны.</p>
          </label>

          <label class="block">
            <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">E-mail</span>
            <input v-model="form.email" type="email" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'" />
          </label>

          <label class="block">
            <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Статус</span>
            <select v-model="form.status" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'">
              <option value="active">{{ courierStatusLabel("active") }}</option>
              <option value="inactive">{{ courierStatusLabel("inactive") }}</option>
              <option value="disabled">{{ courierStatusLabel("disabled") }}</option>
            </select>
          </label>

          <div class="block">
            <div class="mb-1 flex items-center justify-between gap-2">
              <span class="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                access_code {{ courierDialogMode === 'edit' ? '(опционально для ротации)' : '(обязательно)' }}
              </span>
              <button
                type="button"
                class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                :disabled="state.role !== 'admin'"
                @click="fillGeneratedAccessCode"
              >
                Сгенерировать код
              </button>
            </div>
            <input ref="accessCodeInputRef" v-model="form.access_code" type="text" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'" />
            <p class="mt-1 text-[11px] text-slate-500">
              Используйте формат `courier_code:...` или кнопку генерации. Такой код распознают `edge-agent` и симулятор для включения режима пополнения.
            </p>
            <p v-if="normalizedAccessCode && !hasCompatibleAccessCode" class="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
              Текущий access_code несовместим с edge/simulator. Сгенерируйте новый код в формате `courier_code:...`.
            </p>
            <p
              v-else-if="isAccessCodeRotationPending"
              class="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700"
            >
              После сохранения этот код заменит предыдущий. Старый QR-код сразу перестанет работать в `core`, `edge-agent` и симуляторе.
            </p>
          </div>

          <section class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p class="text-sm font-semibold text-slate-900">QR-код доступа</p>
                <p class="mt-1 text-xs text-slate-600">
                  Рабочий QR-код появляется только после успешного сохранения карточки. Это защищает от использования чернового `access_code`, которого еще нет в `core` и на `edge`.
                </p>
              </div>

              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="!hasQrCodePreview || qrCodeGenerating"
                  @click="printCourierAccessQr"
                >
                  Печать QR-кода
                </button>
                <button
                  type="button"
                  class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-50"
                  :disabled="!hasQrCodePreview || qrCodeGenerating"
                  @click="downloadCourierAccessQr"
                >
                  Скачать QR-код
                </button>
              </div>
            </div>

            <div class="mt-3 flex min-h-[228px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 py-4">
              <div v-if="hasQrCodePreview" class="w-full text-center">
                <img :src="qrCodeSvgDataUrl" :alt="qrPreviewAlt" class="mx-auto h-48 w-48 object-contain" />
                <p class="mt-3 text-sm font-semibold text-slate-900">{{ courierDisplayName }}</p>
                <p class="mt-1 text-xs text-slate-500">access_code: <span class="mono">{{ qrPreviewAccessCode }}</span></p>
              </div>
              <p v-else-if="qrCodeGenerating" class="text-sm text-slate-500">Формируем QR-код...</p>
              <p v-else class="max-w-xs text-center text-sm text-slate-500">
                Сначала сохраните карточку курьера. После этого здесь появится рабочий QR-код, который можно печатать, скачивать и сканировать в `edge`.
              </p>
            </div>

            <p v-if="qrCodeError" class="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {{ qrCodeError }}
            </p>
            <p
              v-else-if="isShowingRememberedAccessCode"
              class="mt-3 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-700"
            >
              Показан последний код, который был сохранен в текущей admin-сессии этого браузера. `core` хранит только хэш, поэтому после очистки сессии восстановить код из backend нельзя.
            </p>
            <p
              v-else-if="hasUnsavedCompatibleAccessCode"
              class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
            >
              Новый `access_code` пока не сохранен. Пока вы не нажали «{{ courierDialogMode === 'edit' ? 'Сохранить' : 'Создать' }}», этот код не пройдет проверку в `core`, не попадет в sync `edge` и не должен использоваться для входа курьера.
            </p>
            <p
              v-else-if="rememberedAccessCodeStale"
              class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
            >
              Ранее сохраненный в этом браузере QR-код скрыт, потому что карточка курьера обновлялась после его выпуска. Чтобы не использовать устаревший код, задайте новый `access_code` и сохраните карточку.
            </p>
            <p
              v-else-if="courierDialogMode === 'edit' && !normalizedAccessCode && !rememberedAccessCode"
              class="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"
            >
              Текущий действующий код сервер повторно не показывает: в `core` хранится только его хэш. Чтобы выдать новый QR-код, задайте новый `access_code` и сохраните карточку.
            </p>
          </section>

          <LoadingBlock v-if="courierCardState.loading.value && !courierCard" class="mt-1" />

          <section v-if="courierCard" class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Параметры курьера</h4>
            <dl class="mt-2 grid gap-2 sm:grid-cols-2">
              <div
                v-for="entry in courierCardFieldEntries"
                :key="entry.key"
                class="rounded-lg border border-slate-200 bg-white px-3 py-2"
              >
                <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
              </div>
            </dl>
          </section>

          <section v-if="courierCard" class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <EntityTimeline
              title="Журнал изменений"
              :events="courierTimeline"
              :total="courierCard.timeline_total"
              :loading-more="courierTimelineLoadingAll"
              @show-all="showAllCourierTimeline"
            />
          </section>

          <section v-if="courierCard" class="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <h4 class="text-sm font-semibold text-slate-800">Комментарий оператора <span class="text-rose-600">*</span></h4>
            <p class="mt-1 text-xs text-slate-600">Для сохранения комментария поле обязательно.</p>
            <ErrorBanner v-if="courierCommentError" class="mt-2" :message="courierCommentError" />
            <div class="mt-2 flex flex-col gap-2 sm:flex-row">
              <textarea
                ref="courierCommentInputRef"
                v-model="courierCommentText"
                rows="3"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                :disabled="state.role !== 'admin'"
                placeholder="Добавьте комментарий к карточке курьера"
              />
              <button
                type="button"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="state.role !== 'admin' || savingCourierComment"
                @click="submitCourierComment"
              >
                {{ savingCourierComment ? "Сохраняю..." : "Сохранить" }}
              </button>
            </div>
          </section>

          <div class="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
              @click="closeCourierDialog"
            >
              Закрыть
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
              @click="resetCourierDialogForm"
            >
              Сбросить
            </button>
            <button
              type="submit"
              class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
              :disabled="state.role !== 'admin' || saving"
            >
              {{ saving ? "Сохраняю..." : (courierDialogMode === "edit" ? "Сохранить" : "Создать") }}
            </button>
          </div>
        </form>
      </section>
    </div>

    <div
      v-if="isAccessCodeRotationConfirmOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[70] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="courier-access-code-rotation-title"
      @click.self="closeAccessCodeRotationConfirm"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-lg rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="courier-access-code-rotation-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Подтверждение ротации кода
            </h3>
            <p class="mt-1 text-sm text-slate-600">
              Новый `access_code` заменит предыдущий код доступа курьера сразу после сохранения.
            </p>
          </div>
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeAccessCodeRotationConfirm"
          >
            Закрыть
          </button>
        </div>

        <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Предыдущий QR-код сразу станет недействительным. `core` хранит только актуальный хэш `access_code`, а `edge-agent` и симулятор распознают только текущий `courier_code`.
        </div>

        <p class="mt-4 text-sm text-slate-700">
          Новый код:
          <span class="mono break-all text-slate-900">{{ pendingAccessCodeRotationValue }}</span>
        </p>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeAccessCodeRotationConfirm"
          >
            Отмена
          </button>
          <button
            type="button"
            class="rounded-xl border border-amber-300 bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-40"
            :disabled="saving"
            @click="confirmAccessCodeRotation"
          >
            {{ saving ? "Сохраняю..." : "Подтвердить и сохранить" }}
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isHelpDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[90] overflow-y-auto bg-slate-950/55 px-4 py-6"
      role="presentation"
      @click.self="closeHelpDialog"
    >
      <section
        class="mx-auto my-0 w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:my-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-dialog-title"
      >
        <header class="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">{{ helpDialogTitle }}</h3>
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-lg text-slate-700 transition hover:bg-slate-100"
            aria-label="Закрыть"
            @click="closeHelpDialog"
          >
            ×
          </button>
        </header>

        <div class="space-y-5 px-4 py-4 sm:px-5">
          <article
            v-for="(section, index) in helpSections"
            :key="`help-section-${helpDialogScope}-${index}`"
            class="rounded-xl border border-slate-200 bg-white p-4"
          >
            <h4 class="text-sm font-bold text-slate-900">{{ section.title }}</h4>

            <p
              v-for="(paragraph, paragraphIndex) in section.paragraphs"
              :key="`help-paragraph-${helpDialogScope}-${index}-${paragraphIndex}`"
              class="mt-2 text-sm leading-relaxed text-slate-700"
            >
              {{ paragraph }}
            </p>

            <ol v-if="section.steps.length > 0" class="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(step, stepIndex) in section.steps" :key="`help-step-${helpDialogScope}-${index}-${stepIndex}`">
                {{ step }}
              </li>
            </ol>

            <ul v-if="section.bullets.length > 0" class="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
              <li v-for="(bullet, bulletIndex) in section.bullets" :key="`help-bullet-${helpDialogScope}-${index}-${bulletIndex}`">
                {{ bullet }}
              </li>
            </ul>
          </article>
        </div>

        <footer class="flex justify-end border-t border-slate-200 bg-slate-50 px-4 py-3">
          <button
            type="button"
            class="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            @click="closeHelpDialog"
          >
            Закрыть
          </button>
        </footer>
      </section>
    </div>
  </AppShell>
</template>
