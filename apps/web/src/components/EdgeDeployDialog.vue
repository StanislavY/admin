<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from "vue";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import type {
  EdgeDeployPrecheckResponse,
  EdgeDeploySessionResponse,
  LockerListItem,
} from "@postamat/api-client";
import "@xterm/xterm/css/xterm.css";

import edgeDeployDialogHelpRaw from "../../../../docs/HELP/dialogs/EDGE_DEPLOY_DIALOG.md?raw";
import { adminApi } from "@/app/admin-api";
import { appConfig } from "@/app/config";
import ErrorBanner from "./ErrorBanner.vue";
import EdgeDeployOfflinePackageDialog from "./edge-deploy/EdgeDeployOfflinePackageDialog.vue";
import EdgeDeployTargetForm from "./edge-deploy/EdgeDeployTargetForm.vue";
import EdgeDeployTerminalPanel from "./edge-deploy/EdgeDeployTerminalPanel.vue";
import EdgeDeployUninstallConfirmDialog from "./edge-deploy/EdgeDeployUninstallConfirmDialog.vue";
import {
  buildEdgeDeployVerifiedBuildBadgeLabel,
  buildEdgeDeployLockerPickerData,
  buildEdgeDeployTerminalUrl,
  collectEdgeDeployScriptStages,
  clearEdgeDeploySessionId,
  defaultEdgeDeployDraft,
  edgeDeployLockerExclusionReasonLabel,
  edgeDeployOperationLabel,
  findExcludedEdgeDeployLocker,
  listEdgeDeployScriptStages,
  loadEdgeDeploySessionId,
  resolveDefaultDeployableLockerRef,
  resolveCurrentEdgeDeployScriptStage,
  resolveDefaultDraftForLocker,
  saveEdgeDeployDraft,
  saveEdgeDeploySessionId,
  searchEdgeDeployLockerCandidates,
  validateEdgeDeployDraft,
  type EdgeDeployDraft,
  type EdgeDeployDraftErrors,
  type EdgeDeployLockerCandidate,
  type EdgeDeployScriptStage,
} from "@/lib/edge-deploy";
import { formatApiErrorMessage } from "@/lib/api-error";

const props = defineProps<{
  open: boolean;
  lockers: LockerListItem[];
  preferredLockerRef?: string;
  initialSessionId?: string;
  offlineDialogOpen?: boolean;
}>();

const emit = defineEmits<{
  close: [];
  sessionIdChange: [sessionId: string | null];
  offlineDialogOpenChange: [open: boolean];
}>();

const draft = reactive<EdgeDeployDraft>(defaultEdgeDeployDraft());
const errors = reactive<EdgeDeployDraftErrors>({});
const isSubmitting = ref(false);
const isPrechecking = ref(false);
const isHydratingSession = ref(false);
const dialogError = ref("");
const lastPrecheck = ref<EdgeDeployPrecheckResponse | null>(null);
const lastPrecheckSignature = ref("");
const currentSession = ref<EdgeDeploySessionResponse | null>(null);
const isUninstallConfirmOpen = ref(false);
const targetFormRef = ref<InstanceType<typeof EdgeDeployTargetForm> | null>(null);
const terminalPanelComponentRef = ref<InstanceType<typeof EdgeDeployTerminalPanel> | null>(null);
const isHelpOpen = ref(false);
const isDownloadingOfflinePackage = ref(false);
const offlinePackageError = ref("");
const offlinePackageStatusMessage = ref("");
const websocketState = ref<"disconnected" | "connecting" | "connected">("disconnected");
const terminalOutputBuffer = ref("");
const terminalCopyFeedback = ref("");
const lockerSearchQuery = ref("");
const isLockerPickerOpen = ref(false);
const lockerPickerActiveIndex = ref(-1);

let terminal: Terminal | null = null;
let fitAddon: FitAddon | null = null;
let resizeObserver: ResizeObserver | null = null;
let socket: WebSocket | null = null;
let terminalCopyFeedbackTimer: ReturnType<typeof setTimeout> | null = null;
const effectiveOperation = computed(() => currentSession.value?.operation ?? draft.operation);
const deployScriptStages = computed(() => listEdgeDeployScriptStages(effectiveOperation.value));

type EdgeDeployStageProgressState = "pending" | "running" | "done" | "failed";

interface EdgeDeployStageProgressItem {
  index: number;
  key: EdgeDeployScriptStage;
  label: string;
  description: string;
  state: EdgeDeployStageProgressState;
  stateLabel: string;
  stripClass: string;
}

const selectedLocker = computed(
  () => props.lockers.find((item) => item.locker_ref === draft.locker_ref) ?? null,
);
const lockerPickerData = computed(() =>
  buildEdgeDeployLockerPickerData(props.lockers, {
    coreApiBaseUrl: appConfig.coreApiBaseUrl,
    browserHostname: typeof window !== "undefined" ? window.location.hostname : null,
  }),
);
const deployableLockers = computed(() => lockerPickerData.value.candidates);
const hasDeployableLockers = computed(() => deployableLockers.value.length > 0);
const filteredDeployableLockers = computed(() =>
  searchEdgeDeployLockerCandidates(deployableLockers.value, lockerSearchQuery.value),
);
const preferredLockerExclusion = computed(() =>
  findExcludedEdgeDeployLocker(lockerPickerData.value.excluded, props.preferredLockerRef),
);
const preferredLockerExclusionMessage = computed(() => {
  if (!preferredLockerExclusion.value) {
    return "";
  }
  const reasonLabel = edgeDeployLockerExclusionReasonLabel(preferredLockerExclusion.value.reason);
  return `Постамат ${preferredLockerExclusion.value.locker_ref} не выбран автоматически: ${reasonLabel}. Выберите внешний hardware postamat.`;
});
const selectedDeployableLocker = computed<EdgeDeployLockerCandidate | null>(() =>
  deployableLockers.value.find((item) => item.locker_ref === draft.locker_ref) ?? null,
);
const activeError = computed(() => {
  if (dialogError.value.trim()) {
    return dialogError.value.trim();
  }
  if (currentSession.value?.error) {
    return `${currentSession.value.error.title}. ${currentSession.value.error.message}`;
  }
  return "";
});
const sessionBadgeTone = computed(() => {
  const status = currentSession.value?.status;
  if (status === "succeeded") {
    return "ok" as const;
  }
  if (status === "failed" || status === "cancelled") {
    return "critical" as const;
  }
  if (status === "running") {
    return "warning" as const;
  }
  return "neutral" as const;
});
const sessionBadgeLabel = computed(() => {
  switch (currentSession.value?.status) {
    case "running":
      return "Выполняется";
    case "succeeded":
      return "Успешно";
    case "failed":
      return "Ошибка";
    case "cancelled":
      return "Остановлено";
    default:
      return "Ожидание";
  }
});
const currentScriptStage = computed<EdgeDeployScriptStage | null>(() =>
  resolveCurrentEdgeDeployScriptStage(terminalOutputBuffer.value, currentSession.value?.phase),
);
const currentSessionWarning = computed(() => currentSession.value?.warning ?? null);
const currentVerifiedBuild = computed(() => currentSession.value?.verified_build ?? null);
const runtimeCleaned = computed(() => currentSession.value?.runtime_cleaned === true);
const sessionHasFailure = computed(
  () => currentSession.value?.status === "failed" || currentSession.value?.status === "cancelled",
);
const sessionIsFinal = computed(
  () =>
    currentSession.value?.status === "succeeded"
    || currentSession.value?.status === "failed"
    || currentSession.value?.status === "cancelled",
);
const stageProgressItems = computed<EdgeDeployStageProgressItem[]>(() => {
  const passedMarkers = collectEdgeDeployScriptStages(terminalOutputBuffer.value);
  const passedSet = new Set(passedMarkers);
  const currentStageKey = currentScriptStage.value;
  const currentStageIndex = deployScriptStages.value.findIndex((stage) => stage.key === currentStageKey);
  const hasFailure = sessionHasFailure.value;
  const isFinal = sessionIsFinal.value;

  return deployScriptStages.value.map((stage, index) => {
    let state: EdgeDeployStageProgressState = "pending";
    if (passedSet.has(stage.key)) {
      if (stage.key === currentStageKey && hasFailure) {
        state = "failed";
      } else if (stage.key === currentStageKey && !isFinal) {
        state = "running";
      } else {
        state = "done";
      }
    } else if (stage.key === currentStageKey) {
      state = hasFailure ? "failed" : isFinal ? "done" : "running";
    } else if (currentStageIndex >= 0 && index < currentStageIndex) {
      state = "done";
    }
    return {
      index: index + 1,
      ...stage,
      state,
      stateLabel: stageStateLabel(state),
      stripClass: stageStripClass(state, stage.key === currentStageKey),
    };
  });
});
const activeStageKey = computed<EdgeDeployScriptStage | null>(() => {
  const exactStage = stageProgressItems.value.find((item) => item.key === currentScriptStage.value);
  if (exactStage) {
    return exactStage.key;
  }
  const fallbackStage = stageProgressItems.value.find((item) => item.state === "running" || item.state === "failed");
  if (fallbackStage) {
    return fallbackStage.key;
  }
  return stageProgressItems.value[0]?.key ?? null;
});
const currentPrecheckSignature = computed(() =>
  [
    draft.locker_ref.trim(),
    draft.ssh_host.trim(),
    String(draft.ssh_port ?? "").trim(),
    draft.ssh_user.trim(),
    draft.ssh_password,
  ].join("|"),
);
const hasReusableSuccessfulPrecheck = computed(
  () =>
    lastPrecheck.value?.status === "ok"
    && lastPrecheckSignature.value === currentPrecheckSignature.value,
);
const hasSessionPassedSshPreflight = computed(() => {
  if (!currentSession.value) {
    return false;
  }
  if (["deploy", "enable_service", "health_check", "shell", "complete"].includes(currentSession.value.phase)) {
    return true;
  }
  const passedMarkers = collectEdgeDeployScriptStages(terminalOutputBuffer.value);
  const sshPreflightIndex = passedMarkers.indexOf("ssh_preflight");
  if (sshPreflightIndex < 0) {
    return false;
  }
  return sshPreflightIndex < passedMarkers.length - 1 || currentScriptStage.value !== "ssh_preflight";
});
const sshStatusBadgeTone = computed(() => {
  if (isPrechecking.value) {
    return "warning" as const;
  }
  if (hasSessionPassedSshPreflight.value) {
    return "ok" as const;
  }
  if (lastPrecheck.value?.status === "ok") {
    return "ok" as const;
  }
  if (lastPrecheck.value?.status === "failed") {
    return "critical" as const;
  }
  return "neutral" as const;
});
const sshStatusBadgeLabel = computed(() => {
  if (isPrechecking.value) {
    return "Проверяем SSH";
  }
  if (hasSessionPassedSshPreflight.value) {
    return "SSH пройден";
  }
  if (lastPrecheck.value?.status === "ok") {
    return "SSH доступен";
  }
  if (lastPrecheck.value?.status === "failed") {
    return "SSH недоступен";
  }
  return "SSH не проверен";
});
const canStart = computed(
  () => !isSubmitting.value && !isPrechecking.value && (!currentSession.value || currentSession.value.status !== "running"),
);
const canRunPrecheck = computed(
  () => !isSubmitting.value && !isPrechecking.value && !isHydratingSession.value && (!currentSession.value || currentSession.value.status !== "running"),
);
const canTerminate = computed(() => currentSession.value?.status === "running");
const canOpenShell = computed(() => currentSession.value?.status === "succeeded" && currentSession.value.can_open_shell);
const canOpenOfflinePackage = computed(
  () =>
    !isSubmitting.value
    && !isPrechecking.value
    && !isHydratingSession.value
    && !isDownloadingOfflinePackage.value
    && (!currentSession.value || currentSession.value.status !== "running"),
);
const canCopyTerminalBuffer = computed(() => terminalOutputBuffer.value.trim().length > 0);
const deployActionLabel = computed(() => (isSubmitting.value && draft.operation === "deploy" ? "Запускаю..." : "Установить / обновить"));
const uninstallActionLabel = computed(() => (isSubmitting.value && draft.operation === "uninstall" ? "Удаляю..." : "Удалить Edge"));
const compactVerifiedBuildLabel = computed(() =>
  buildEdgeDeployVerifiedBuildBadgeLabel(currentVerifiedBuild.value),
);
const terminalPanelMessage = computed(
  () => currentSession.value?.message || lastPrecheck.value?.message || "Терминал готов к запуску deploy.",
);
const uninstallLockerLabel = computed(
  () =>
    `${selectedLocker.value?.locker_ref || draft.locker_ref || "Постамат"} · ${selectedLocker.value?.address || "Orange Pi"}`,
);
const offlineLockerLabel = computed(
  () =>
    `${selectedLocker.value?.locker_ref || draft.locker_ref || "Постамат"} · ${selectedLocker.value?.address || "Orange Pi"}`,
);

function stageStateLabel(state: EdgeDeployStageProgressState): string {
  switch (state) {
    case "running":
      return "В работе";
    case "done":
      return "Готово";
    case "failed":
      return "Ошибка";
    default:
      return "Ожидание";
  }
}

function stageStripClass(state: EdgeDeployStageProgressState, isCurrent: boolean): string {
  if (state === "failed") {
    return "border-rose-500/60 bg-rose-400/10 text-rose-200";
  }
  if (state === "done") {
    return "border-emerald-500/60 bg-emerald-400/10 text-emerald-200";
  }
  if (state === "running" || isCurrent) {
    return "border-teal-500/60 bg-teal-400/10 text-teal-100";
  }
  return "border-slate-700 bg-slate-950 text-slate-400";
}

function scrollTerminalPanelIntoView(): void {
  window.requestAnimationFrame(() => {
    terminalPanelComponentRef.value?.scrollIntoView();
  });
}

function ensureTerminal(): void {
  const terminalContainer = terminalPanelComponentRef.value?.getTerminalContainer();
  if (!terminalContainer || terminal) {
    return;
  }
  terminal = new Terminal({
    convertEol: true,
    cursorBlink: true,
    disableStdin: true,
    fontSize: 12,
    rightClickSelectsWord: true,
    theme: {
      background: "#020617",
      foreground: "#e2e8f0",
      cursor: "#f8fafc",
      selectionBackground: "#1e293b",
    },
  });
  fitAddon = new FitAddon();
  terminal.loadAddon(fitAddon);
  terminal.open(terminalContainer);
  if (terminal.element) {
    terminal.element.style.height = "100%";
    terminal.element.style.width = "100%";
  }
  fitAddon.fit();
  syncTerminalInteractionMode();
  terminal.writeln("Окно deploy-terminal готово.");
  terminalOutputBuffer.value = "Окно deploy-terminal готово.\n";
  terminal.onData((value: string) => {
    if (currentSession.value?.shell_active && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "input", data: value }));
    }
  });
  terminal.attachCustomKeyEventHandler((event: KeyboardEvent) => {
    const normalizedKey = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && normalizedKey === "c") {
      void copyTerminalSelection();
      return false;
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && normalizedKey === "a") {
      terminal?.selectAll();
      return false;
    }
    return true;
  });
  resizeObserver = new ResizeObserver(() => {
    fitAddon?.fit();
    sendResize();
  });
  resizeObserver.observe(terminalContainer);
}

function syncTerminalInteractionMode(): void {
  if (!terminal) {
    return;
  }
  const shellActive = currentSession.value?.shell_active === true;
  terminal.options.disableStdin = !shellActive;
  if (shellActive) {
    terminal.focus();
    return;
  }
  terminal.blur();
}

function disposeTerminalConnection(): void {
  if (socket) {
    socket.close();
    socket = null;
  }
  websocketState.value = "disconnected";
}

function disposeTerminal(): void {
  disposeTerminalConnection();
  resizeObserver?.disconnect();
  resizeObserver = null;
  terminal?.dispose();
  terminal = null;
  fitAddon = null;
}

function clearTerminal(): void {
  terminal?.clear();
  terminalOutputBuffer.value = "";
}

function writeTerminal(text: string, mode: "append" | "replace" = "append"): void {
  if (mode === "replace") {
    terminalOutputBuffer.value = text;
  } else if (text) {
    terminalOutputBuffer.value += text;
  }
  if (!text || !terminal) {
    return;
  }
  terminal.write(text);
}

function appendSystemMessage(title: string, details: string): void {
  const normalizedTitle = title.trim();
  const normalizedDetails = details.trim();
  const lines = ["", `[admin-web] ${normalizedTitle}`];
  if (normalizedDetails) {
    lines.push(`[admin-web] ${normalizedDetails}`);
  }
  writeTerminal(`${lines.join("\n")}\n`);
}

function appendPrecheckTranscript(result: EdgeDeployPrecheckResponse): void {
  appendSystemMessage("SSH precheck завершён.", result.message);
  const logTail = result.log_tail.trim();
  if (!logTail) {
    return;
  }
  writeTerminal(`\n[precheck] log\n${logTail.endsWith("\n") ? logTail : `${logTail}\n`}`);
}

function setTerminalCopyFeedback(message: string): void {
  terminalCopyFeedback.value = message;
  if (terminalCopyFeedbackTimer != null) {
    clearTimeout(terminalCopyFeedbackTimer);
  }
  terminalCopyFeedbackTimer = setTimeout(() => {
    terminalCopyFeedback.value = "";
    terminalCopyFeedbackTimer = null;
  }, 2200);
}

async function copyTextToClipboard(text: string): Promise<void> {
  const normalized = text.replace(/\r/g, "");
  if (!normalized) {
    throw new Error("copy-empty");
  }
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText && window.isSecureContext) {
    await navigator.clipboard.writeText(normalized);
    return;
  }

  if (typeof document === "undefined") {
    throw new Error("copy-unavailable");
  }

  const textarea = document.createElement("textarea");
  textarea.value = normalized;
  textarea.setAttribute("readonly", "true");
  textarea.style.position = "fixed";
  textarea.style.top = "-9999px";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.focus();
  textarea.select();
  textarea.setSelectionRange(0, normalized.length);
  const copied = document.execCommand("copy");
  document.body.removeChild(textarea);
  if (!copied) {
    throw new Error("copy-denied");
  }
}

async function copyTerminalSelection(): Promise<void> {
  const selection = terminal?.hasSelection() ? terminal.getSelection() : "";
  const fallbackText = selection.trim() ? selection : terminalOutputBuffer.value;
  if (!fallbackText.trim()) {
    setTerminalCopyFeedback("В терминале пока нечего копировать.");
    return;
  }
  try {
    await copyTextToClipboard(fallbackText);
    setTerminalCopyFeedback(selection.trim() ? "Выделение скопировано." : "Скопирован весь лог.");
  } catch {
    setTerminalCopyFeedback("Не удалось скопировать текст терминала.");
  }
}

async function copyTerminalBuffer(): Promise<void> {
  if (!terminalOutputBuffer.value.trim()) {
    setTerminalCopyFeedback("В терминале пока нечего копировать.");
    return;
  }
  try {
    await copyTextToClipboard(terminalOutputBuffer.value);
    setTerminalCopyFeedback("Весь лог скопирован.");
  } catch {
    setTerminalCopyFeedback("Не удалось скопировать весь лог.");
  }
}

function sendResize(): void {
  if (!terminal || !socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }
  socket.send(
    JSON.stringify({
      type: "resize",
      cols: terminal.cols,
      rows: terminal.rows,
    }),
  );
}

function resetErrors(): void {
  errors.locker_ref = "";
  errors.ssh_host = "";
  errors.ssh_port = "";
  errors.ssh_user = "";
  errors.ssh_password = "";
}

function validateOfflinePackageDraft(): boolean {
  errors.locker_ref = "";
  if (!draft.locker_ref.trim()) {
    errors.locker_ref = "Выберите постамат для offline-архива.";
    return false;
  }
  return true;
}

function applyValidation(): boolean {
  resetErrors();
  const validationIssues = validateEdgeDeployDraft(draft);
  Object.assign(errors, validationIssues);
  return Object.keys(validationIssues).length === 0;
}

function syncLockerSearchQueryFromDraft(): void {
  lockerSearchQuery.value = selectedDeployableLocker.value?.display_label ?? "";
}

function applyLockerCandidate(candidate: EdgeDeployLockerCandidate): void {
  draft.locker_ref = candidate.locker_ref;
  draft.ssh_host = candidate.hardware_host;
  lockerSearchQuery.value = candidate.display_label;
  isLockerPickerOpen.value = false;
  lockerPickerActiveIndex.value = -1;
  targetFormRef.value?.blurLockerSearchInput();
  saveEdgeDeployDraft({ ...draft });
}

function updateDraftField(
  field: "ssh_host" | "ssh_port" | "ssh_user" | "ssh_password",
  value: string,
): void {
  draft[field] = value;
}

function restoreDraft(): void {
  const resolvedLockerRef = resolveDefaultDeployableLockerRef(
    deployableLockers.value,
    props.preferredLockerRef?.trim(),
    draft.locker_ref,
  );
  Object.assign(draft, resolveDefaultDraftForLocker(props.lockers, resolvedLockerRef));
  if (!resolvedLockerRef) {
    draft.locker_ref = "";
  }
  syncLockerSearchQueryFromDraft();
}

function updateDraftLocker(lockerRef: string): void {
  if (!deployableLockers.value.some((item) => item.locker_ref === lockerRef)) {
    draft.locker_ref = "";
    syncLockerSearchQueryFromDraft();
    saveEdgeDeployDraft({ ...draft });
    return;
  }
  Object.assign(draft, resolveDefaultDraftForLocker(props.lockers, lockerRef, draft));
  syncLockerSearchQueryFromDraft();
  saveEdgeDeployDraft({ ...draft });
}

function openLockerPicker(): void {
  if (!hasDeployableLockers.value) {
    isLockerPickerOpen.value = false;
    return;
  }
  isLockerPickerOpen.value = true;
  const selectedIndex = filteredDeployableLockers.value.findIndex((item) => item.locker_ref === draft.locker_ref);
  lockerPickerActiveIndex.value = selectedIndex >= 0 ? selectedIndex : filteredDeployableLockers.value.length > 0 ? 0 : -1;
}

function closeLockerPicker(): void {
  window.setTimeout(() => {
    isLockerPickerOpen.value = false;
    lockerPickerActiveIndex.value = -1;
    if (!lockerSearchQuery.value.trim()) {
      syncLockerSearchQueryFromDraft();
    }
  }, 120);
}

function activateLockerPickerStep(step: 1 | -1): void {
  if (!filteredDeployableLockers.value.length) {
    lockerPickerActiveIndex.value = -1;
    return;
  }
  if (lockerPickerActiveIndex.value < 0) {
    lockerPickerActiveIndex.value = step > 0 ? 0 : filteredDeployableLockers.value.length - 1;
    return;
  }
  const nextIndex =
    (lockerPickerActiveIndex.value + step + filteredDeployableLockers.value.length) % filteredDeployableLockers.value.length;
  lockerPickerActiveIndex.value = nextIndex;
}

function commitActiveLockerCandidate(): void {
  if (!filteredDeployableLockers.value.length) {
    return;
  }
  const nextCandidate =
    filteredDeployableLockers.value[lockerPickerActiveIndex.value]
    ?? filteredDeployableLockers.value[0];
  if (!nextCandidate) {
    return;
  }
  applyLockerCandidate(nextCandidate);
}

function onLockerSearchInput(): void {
  openLockerPicker();
}

function onLockerSearchKeydown(event: KeyboardEvent): void {
  if (!hasDeployableLockers.value) {
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    openLockerPicker();
    activateLockerPickerStep(1);
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    openLockerPicker();
    activateLockerPickerStep(-1);
    return;
  }
  if (event.key === "Enter") {
    if (!isLockerPickerOpen.value) {
      return;
    }
    event.preventDefault();
    commitActiveLockerCandidate();
    return;
  }
  if (event.key === "Escape") {
    event.preventDefault();
    isLockerPickerOpen.value = false;
    lockerPickerActiveIndex.value = -1;
    syncLockerSearchQueryFromDraft();
  }
}

async function hydrateSession(sessionId: string): Promise<void> {
  isHydratingSession.value = true;
  dialogError.value = "";
  try {
    const session = await adminApi.getEdgeDeploySession(sessionId);
    currentSession.value = session;
    saveEdgeDeploySessionId(session.session_id);
    emit("sessionIdChange", session.session_id);
    syncTerminalInteractionMode();
    draft.locker_ref = session.locker_ref;
    draft.operation = session.operation;
    draft.ssh_host = session.ssh_host;
    draft.ssh_port = String(session.ssh_port);
    draft.ssh_user = session.ssh_user;
    await connectTerminalSafely(session, true, "Сессия восстановлена, live-терминал временно недоступен.");
  } catch (error) {
    currentSession.value = null;
    clearEdgeDeploySessionId();
    dialogError.value = formatApiErrorMessage(error, "Не удалось восстановить сессию deploy.");
    appendSystemMessage("Не удалось восстановить сессию deploy.", dialogError.value);
    emit("sessionIdChange", null);
  } finally {
    isHydratingSession.value = false;
  }
}

async function connectTerminalSafely(
  session: EdgeDeploySessionResponse,
  rewriteBuffer: boolean,
  failureTitle: string,
): Promise<void> {
  try {
    await connectTerminal(session, rewriteBuffer);
  } catch {
    websocketState.value = "disconnected";
    appendSystemMessage(
      failureTitle,
      "История терминала сохранена из snapshot сессии. Закройте и откройте диалог ещё раз, если live-log нужен прямо сейчас.",
    );
  }
}

async function connectTerminal(session: EdgeDeploySessionResponse, rewriteBuffer: boolean): Promise<void> {
  await nextTick();
  ensureTerminal();
  disposeTerminalConnection();
  if (!terminal) {
    return;
  }
  websocketState.value = "connecting";
  if (rewriteBuffer) {
    clearTerminal();
    if (session.terminal_buffer.trim()) {
      writeTerminal(session.terminal_buffer, "replace");
    }
  }
  socket = new WebSocket(
    buildEdgeDeployTerminalUrl(appConfig.coreApiBaseUrl, session.session_id, session.terminal_token),
  );
  socket.onopen = () => {
    websocketState.value = "connected";
    sendResize();
  };
  socket.onclose = () => {
    websocketState.value = "disconnected";
    if (currentSession.value?.status === "running") {
      appendSystemMessage(
        "WebSocket терминала отключился.",
        "Текущая сессия deploy продолжает выполняться. Обновите окно или откройте диалог заново, если live-log не восстановился.",
      );
    }
  };
  socket.onerror = () => {
    websocketState.value = "disconnected";
    appendSystemMessage(
      "Ошибка канала терминала.",
      "Не удалось поддерживать live-подключение к terminal stream.",
    );
  };
  socket.onmessage = (event) => {
    const payload = JSON.parse(String(event.data ?? "{}")) as Record<string, unknown>;
    const payloadType = String(payload.type ?? "");
    if (payloadType === "snapshot") {
      const sessionPayload = payload.session as EdgeDeploySessionResponse;
      currentSession.value = sessionPayload;
      syncTerminalInteractionMode();
      clearTerminal();
      writeTerminal(sessionPayload.terminal_buffer, "replace");
      return;
    }
    if (payloadType === "output") {
      writeTerminal(String(payload.data ?? ""));
      return;
    }
    if (payloadType === "status" && currentSession.value) {
      currentSession.value = {
        ...currentSession.value,
        status: String(payload.status ?? currentSession.value.status) as EdgeDeploySessionResponse["status"],
        phase: String(payload.phase ?? currentSession.value.phase) as EdgeDeploySessionResponse["phase"],
        message: String(payload.message ?? currentSession.value.message),
        exit_code:
          typeof payload.exit_code === "number" || payload.exit_code === null
            ? (payload.exit_code as number | null)
            : currentSession.value.exit_code,
        can_open_shell:
          typeof payload.can_open_shell === "boolean"
            ? payload.can_open_shell
            : currentSession.value.can_open_shell,
        shell_active:
          typeof payload.shell_active === "boolean"
            ? payload.shell_active
            : currentSession.value.shell_active,
        error:
          payload.error && typeof payload.error === "object"
            ? (payload.error as EdgeDeploySessionResponse["error"])
            : currentSession.value.error,
        warning:
          payload.warning && typeof payload.warning === "object"
            ? (payload.warning as EdgeDeploySessionResponse["warning"])
            : currentSession.value.warning,
        verified_build:
          payload.verified_build && typeof payload.verified_build === "object"
            ? (payload.verified_build as EdgeDeploySessionResponse["verified_build"])
            : currentSession.value.verified_build,
        verified_at:
          typeof payload.verified_at === "string" || payload.verified_at === null
            ? (payload.verified_at as string | null)
            : currentSession.value.verified_at,
        runtime_cleaned:
          typeof payload.runtime_cleaned === "boolean"
            ? payload.runtime_cleaned
            : currentSession.value.runtime_cleaned,
      };
      syncTerminalInteractionMode();
    }
  };
}

async function runPrecheck({ beforeDeploy }: { beforeDeploy: boolean }): Promise<boolean> {
  if (!applyValidation()) {
    return false;
  }
  if (beforeDeploy && hasReusableSuccessfulPrecheck.value) {
    return true;
  }
  isPrechecking.value = true;
  dialogError.value = "";
  if (!beforeDeploy) {
    await nextTick();
    ensureTerminal();
    clearTerminal();
    appendSystemMessage(
      "Запускаю SSH precheck.",
      `${draft.ssh_user.trim()}@${draft.ssh_host.trim()}:${String(draft.ssh_port ?? "").trim() || "22"}`,
    );
  }
  try {
    const result = await adminApi.precheckEdgeDeploy({
      locker_ref: draft.locker_ref.trim(),
      ssh_host: draft.ssh_host.trim(),
      ssh_port: Number.parseInt(String(draft.ssh_port ?? "").trim(), 10),
      ssh_user: draft.ssh_user.trim(),
      ssh_password: draft.ssh_password,
    });
    lastPrecheck.value = result;
    lastPrecheckSignature.value = currentPrecheckSignature.value;
    saveEdgeDeployDraft({ ...draft });
    appendPrecheckTranscript(result);
    if (result.status === "failed") {
      dialogError.value = result.error
        ? `${result.error.title}. ${result.error.message}`
        : result.message;
      return false;
    }
    return true;
  } catch (error) {
    lastPrecheck.value = null;
    lastPrecheckSignature.value = "";
    dialogError.value = formatApiErrorMessage(error, "Не удалось выполнить SSH precheck.");
    appendSystemMessage("Не удалось выполнить SSH precheck.", dialogError.value);
    return false;
  } finally {
    isPrechecking.value = false;
  }
}

async function startDeploy(): Promise<void> {
  const precheckPassed = await runPrecheck({ beforeDeploy: true });
  if (!precheckPassed) {
    return;
  }
  isSubmitting.value = true;
  dialogError.value = "";
  scrollTerminalPanelIntoView();
  try {
    const session = await adminApi.createEdgeDeploySession({
      locker_ref: draft.locker_ref.trim(),
      operation: draft.operation,
      ssh_host: draft.ssh_host.trim(),
      ssh_port: Number.parseInt(String(draft.ssh_port ?? "").trim(), 10),
      ssh_user: draft.ssh_user.trim(),
      ssh_password: draft.ssh_password,
    });
    currentSession.value = session;
    saveEdgeDeploySessionId(session.session_id);
    syncTerminalInteractionMode();
    saveEdgeDeployDraft({ ...draft });
    emit("sessionIdChange", session.session_id);
    await connectTerminalSafely(session, true, "Deploy запущен, но live-терминал временно недоступен.");
    scrollTerminalPanelIntoView();
  } catch (error) {
    dialogError.value = formatApiErrorMessage(error, "Не удалось запустить deploy Edge.");
    appendSystemMessage("Не удалось запустить deploy Edge.", dialogError.value);
    scrollTerminalPanelIntoView();
  } finally {
    isSubmitting.value = false;
  }
}

function requestStartDeploy(): void {
  draft.operation = "deploy";
  void startDeploy();
}

function requestUninstallDeploy(): void {
  isUninstallConfirmOpen.value = true;
}

function openOfflinePackageDialog(): void {
  offlinePackageError.value = "";
  offlinePackageStatusMessage.value = "";
  emit("offlineDialogOpenChange", true);
}

function closeOfflinePackageDialog(): void {
  if (isDownloadingOfflinePackage.value) {
    return;
  }
  emit("offlineDialogOpenChange", false);
}

function downloadBlobFile(blob: Blob, fileName: string): void {
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(downloadUrl);
}

async function downloadOfflinePackage(): Promise<void> {
  if (!validateOfflinePackageDraft()) {
    return;
  }

  isDownloadingOfflinePackage.value = true;
  offlinePackageError.value = "";
  offlinePackageStatusMessage.value = "";

  try {
    const response = await adminApi.downloadEdgeOfflinePackage({
      locker_ref: draft.locker_ref.trim(),
    });
    const fileName = response.file_name?.trim() || `postamat-edge-offline-${draft.locker_ref.trim() || "locker"}.zip`;
    downloadBlobFile(response.blob, fileName);
    offlinePackageStatusMessage.value = `Архив скачан: ${fileName}.`;
    appendSystemMessage("Offline-архив подготовлен.", `Файл ${fileName} скачан для ${draft.locker_ref.trim()}.`);
  } catch (error) {
    offlinePackageError.value = formatApiErrorMessage(error, "Не удалось подготовить offline-архив для USB-флешки.");
    appendSystemMessage("Не удалось подготовить offline-архив.", offlinePackageError.value);
  } finally {
    isDownloadingOfflinePackage.value = false;
  }
}

function confirmUninstallStart(): void {
  isUninstallConfirmOpen.value = false;
  draft.operation = "uninstall";
  void startDeploy();
}

async function terminateSession(): Promise<void> {
  if (!currentSession.value) {
    return;
  }
  isSubmitting.value = true;
  dialogError.value = "";
  try {
    currentSession.value = await adminApi.terminateEdgeDeploySession(currentSession.value.session_id);
    saveEdgeDeploySessionId(currentSession.value.session_id);
    syncTerminalInteractionMode();
  } catch (error) {
    dialogError.value = formatApiErrorMessage(error, "Не удалось остановить текущую сессию.");
    appendSystemMessage("Не удалось остановить текущую сессию.", dialogError.value);
  } finally {
    isSubmitting.value = false;
  }
}

async function openShell(): Promise<void> {
  if (!currentSession.value) {
    return;
  }
  isSubmitting.value = true;
  dialogError.value = "";
  try {
    currentSession.value = await adminApi.openEdgeDeployShell(currentSession.value.session_id);
    syncTerminalInteractionMode();
  } catch (error) {
    dialogError.value = formatApiErrorMessage(error, "Не удалось открыть временный SSH shell.");
    appendSystemMessage("Не удалось открыть временный SSH shell.", dialogError.value);
  } finally {
    isSubmitting.value = false;
  }
}

function closeDialog(): void {
  emit("close");
}

watch(
  () => props.open,
  async (isOpen) => {
    if (!isOpen) {
      isHelpOpen.value = false;
      isUninstallConfirmOpen.value = false;
      isLockerPickerOpen.value = false;
      offlinePackageError.value = "";
      offlinePackageStatusMessage.value = "";
      lockerPickerActiveIndex.value = -1;
      disposeTerminalConnection();
      return;
    }
    await nextTick();
    ensureTerminal();
    restoreDraft();
    const sessionIdToHydrate = props.initialSessionId?.trim() || loadEdgeDeploySessionId();
    if (sessionIdToHydrate) {
      await hydrateSession(sessionIdToHydrate);
      return;
    }
    currentSession.value = null;
    lastPrecheck.value = null;
    lastPrecheckSignature.value = "";
    syncTerminalInteractionMode();
    emit("sessionIdChange", null);
    clearTerminal();
  },
  { immediate: true },
);

watch(
  () => props.preferredLockerRef,
  (nextLockerRef) => {
    if (!props.open || currentSession.value) {
      return;
    }
    const resolvedLockerRef = resolveDefaultDeployableLockerRef(
      deployableLockers.value,
      nextLockerRef,
      draft.locker_ref,
    );
    updateDraftLocker(resolvedLockerRef);
  },
);

watch(
  () => draft.locker_ref,
  (nextLockerRef) => {
    if (!nextLockerRef) {
      syncLockerSearchQueryFromDraft();
      return;
    }
    updateDraftLocker(nextLockerRef);
  },
);

watch(
  filteredDeployableLockers,
  (items) => {
    if (!items.length) {
      lockerPickerActiveIndex.value = -1;
      return;
    }
    if (lockerPickerActiveIndex.value < 0 || lockerPickerActiveIndex.value >= items.length) {
      lockerPickerActiveIndex.value = 0;
    }
  },
);

watch(
  selectedDeployableLocker,
  () => {
    if (isLockerPickerOpen.value) {
      return;
    }
    syncLockerSearchQueryFromDraft();
  },
);

watch(
  () => [draft.operation, draft.ssh_host, draft.ssh_port, draft.ssh_user, draft.ssh_password, draft.locker_ref],
  () => {
    saveEdgeDeployDraft({ ...draft });
    if (lastPrecheckSignature.value && lastPrecheckSignature.value !== currentPrecheckSignature.value) {
      lastPrecheck.value = null;
      lastPrecheckSignature.value = "";
    }
  },
);

watch(
  () => currentSession.value?.status,
  (status, previousStatus) => {
    if (!status || status === previousStatus) {
      return;
    }
    if (status === "failed" || status === "cancelled" || status === "succeeded") {
      scrollTerminalPanelIntoView();
    }
  },
);

onBeforeUnmount(() => {
  disposeTerminal();
});
</script>

<template>
  <div
    v-if="open"
    class="ios-dialog-safe-bottom fixed inset-0 z-[95] overflow-y-auto bg-slate-950/55 px-2 py-3 sm:px-4 sm:py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="edge-deploy-dialog-title"
    @click.self="closeDialog"
  >
    <section class="glass-panel mx-auto max-h-[calc(100vh-1.5rem)] w-full max-w-6xl overflow-x-hidden overflow-y-auto rounded-3xl border-slate-200 bg-white p-4 shadow-2xl sm:max-h-[calc(100vh-3rem)] sm:p-5">
      <div class="relative min-h-11 pr-32 sm:pr-36">
        <div>
          <h3 id="edge-deploy-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Edge: установить, обновить, удалить
          </h3>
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
            aria-label="Закрыть deploy-диалог"
            @click="closeDialog"
          >
            ×
          </button>
        </div>
      </div>

      <ErrorBanner v-if="activeError" class="mt-4" :message="activeError" />

      <div class="mt-4 grid gap-4 lg:grid-cols-[minmax(320px,360px)_minmax(0,1fr)]">
        <EdgeDeployTargetForm
          ref="targetFormRef"
          :draft="draft"
          :errors="errors"
          :locker-search-query="lockerSearchQuery"
          :has-deployable-lockers="hasDeployableLockers"
          :is-locker-picker-open="isLockerPickerOpen"
          :filtered-deployable-lockers="filteredDeployableLockers"
          :locker-picker-active-index="lockerPickerActiveIndex"
          :selected-deployable-locker="selectedDeployableLocker"
          :selected-locker="selectedLocker"
          :preferred-locker-exclusion-message="preferredLockerExclusionMessage"
          :can-start="canStart"
          :is-hydrating-session="isHydratingSession"
          :deploy-action-label="deployActionLabel"
          :uninstall-action-label="uninstallActionLabel"
          :can-run-precheck="canRunPrecheck"
          :is-prechecking="isPrechecking"
          :can-terminate="canTerminate"
          :is-submitting="isSubmitting"
          :can-open-shell="canOpenShell"
          :can-open-offline-package="canOpenOfflinePackage"
          :is-downloading-offline-package="isDownloadingOfflinePackage"
          @update-locker-search-query="lockerSearchQuery = $event"
          @locker-search-focus="openLockerPicker"
          @locker-search-blur="closeLockerPicker"
          @locker-search-input="onLockerSearchInput"
          @locker-search-keydown="onLockerSearchKeydown"
          @apply-locker-candidate="applyLockerCandidate"
          @update-draft-field="updateDraftField"
          @request-start-deploy="requestStartDeploy"
          @request-uninstall-deploy="requestUninstallDeploy"
          @request-open-offline-package-dialog="openOfflinePackageDialog"
          @run-precheck="runPrecheck({ beforeDeploy: false })"
          @terminate-session="terminateSession"
          @open-shell="openShell"
        />

        <EdgeDeployTerminalPanel
          ref="terminalPanelComponentRef"
          :session-badge-label="sessionBadgeLabel"
          :session-badge-tone="sessionBadgeTone"
          :operation-label="edgeDeployOperationLabel(effectiveOperation)"
          :has-verified-build="Boolean(currentVerifiedBuild)"
          :compact-verified-build-label="compactVerifiedBuildLabel"
          :ssh-status-badge-label="sshStatusBadgeLabel"
          :ssh-status-badge-tone="sshStatusBadgeTone"
          :websocket-state="websocketState"
          :runtime-cleaned="runtimeCleaned"
          :can-copy-terminal-buffer="canCopyTerminalBuffer"
          :message="terminalPanelMessage"
          :stage-progress-items="stageProgressItems"
          :active-stage-key="activeStageKey"
          :warning="currentSessionWarning"
          :terminal-copy-feedback="terminalCopyFeedback"
          @copy-selection="copyTerminalSelection"
          @copy-buffer="copyTerminalBuffer"
        />
      </div>
    </section>
  </div>

  <EdgeDeployUninstallConfirmDialog
    :open="isUninstallConfirmOpen"
    :locker-label="uninstallLockerLabel"
    @close="isUninstallConfirmOpen = false"
    @confirm="confirmUninstallStart"
  />

  <EdgeDeployOfflinePackageDialog
    :open="offlineDialogOpen === true"
    :locker-label="offlineLockerLabel"
    :locker-ref="draft.locker_ref"
    :is-downloading="isDownloadingOfflinePackage"
    :download-status-message="offlinePackageStatusMessage"
    :error-message="offlinePackageError"
    @close="closeOfflinePackageDialog"
    @download="downloadOfflinePackage"
  />

  <div
    v-if="isHelpOpen"
    class="ios-dialog-safe-bottom fixed inset-0 z-[96] overflow-y-auto bg-slate-950/55 px-4 py-6"
    role="dialog"
    aria-modal="true"
    aria-labelledby="edge-deploy-help-title"
    @click.self="isHelpOpen = false"
  >
    <section class="glass-panel mx-auto w-full max-w-3xl rounded-3xl border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h3 id="edge-deploy-help-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Справка по deploy Edge
          </h3>
          <p class="mt-1 text-sm text-slate-600">
            Как пользоваться установкой, обновлением и временным SSH shell для Orange Pi.
          </p>
        </div>
        <button
          type="button"
          class="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-lg font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
          aria-label="Закрыть справку deploy"
          @click="isHelpOpen = false"
        >
          ×
        </button>
      </div>
      <div class="mt-4 whitespace-pre-line text-sm leading-6 text-slate-800">{{ edgeDeployDialogHelpRaw }}</div>
    </section>
  </div>
</template>
