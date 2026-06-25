import type {
  EdgeDeploySessionPhase,
  EdgeDeploySessionResponse,
  EdgeDeployVerifiedBuild,
  LockerListItem,
  LockerEdgeDeployOperation,
} from "@postamat/api-client";

const STORAGE_KEY = "postamat.admin-web.edge-deploy.credentials.v1";
const SESSION_STORAGE_KEY = "postamat.admin-web.edge-deploy.session-id.v1";

export interface EdgeDeployDraft {
  locker_ref: string;
  operation: LockerEdgeDeployOperation;
  ssh_host: string;
  ssh_port: string;
  ssh_user: string;
  ssh_password: string;
}

export interface EdgeDeployDraftErrors {
  locker_ref?: string;
  ssh_host?: string;
  ssh_port?: string;
  ssh_user?: string;
  ssh_password?: string;
}

export type EdgeDeployLockerExclusionReason =
  | "missing_hardware_edge_url"
  | "invalid_hardware_host"
  | "local_host_alias"
  | "same_as_core_host"
  | "same_as_admin_host";

export interface EdgeDeployLockerCandidate {
  locker_ref: string;
  address: string;
  hardware_host: string;
  hardware_edge_url: string;
  display_label: string;
}

export interface EdgeDeployExcludedLocker {
  locker_ref: string;
  address: string;
  hardware_host: string;
  hardware_edge_url: string | null;
  reason: EdgeDeployLockerExclusionReason;
}

export interface EdgeDeployLockerPickerContext {
  coreApiBaseUrl: string;
  browserHostname?: string | null;
}

export interface EdgeDeployLockerPickerData {
  candidates: EdgeDeployLockerCandidate[];
  excluded: EdgeDeployExcludedLocker[];
}

const HOSTNAME_PATTERN = /^(?=.{1,253}$)(?!-)(?:[a-zA-Z0-9-]{1,63}\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const EDGE_STAGE_MARKER_PATTERN = /\[\[EDGE_STAGE:([a-z_]+)\]\]/g;
const EDGE_DEPLOY_LOCAL_HOST_ALIASES = new Set(["localhost", "127.0.0.1", "::1", "host.docker.internal"]);

export type EdgeDeployScriptStage =
  | "prepare"
  | "ssh_preflight"
  | "build"
  | "upload"
  | "remote_install"
  | "health_check"
  | "smoke_check"
  | "complete";

export interface EdgeDeployScriptStageMeta {
  key: EdgeDeployScriptStage;
  label: string;
  description: string;
}

const EDGE_DEPLOY_SCRIPT_STAGE_CATALOG: Record<EdgeDeployScriptStage, EdgeDeployScriptStageMeta> = {
  prepare: {
    key: "prepare",
    label: "Подготовка",
    description: "Проверяем входные параметры и подготавливаем окружение деплоя.",
  },
  ssh_preflight: {
    key: "ssh_preflight",
    label: "SSH preflight",
    description: "Быстро проверяем SSH-доступ до Orange Pi до тяжёлой сборки.",
  },
  build: {
    key: "build",
    label: "Сборка",
    description: "Собираем single-binary Edge Agent и встроенный UI bundle.",
  },
  upload: {
    key: "upload",
    label: "Загрузка",
    description: "Передаём артефакты на устройство и распаковываем релиз.",
  },
  remote_install: {
    key: "remote_install",
    label: "Установка",
    description: "Применяем установку или обновление на устройстве и настраиваем systemd.",
  },
  health_check: {
    key: "health_check",
    label: "Health-check",
    description: "Проверяем, что сервис Edge отвечает на /health.",
  },
  smoke_check: {
    key: "smoke_check",
    label: "Smoke-check",
    description: "Делаем финальную базовую проверку ключевых команд после установки.",
  },
  complete: {
    key: "complete",
    label: "Завершено",
    description: "Процесс deploy завершён, можно переходить к дальнейшей диагностике.",
  },
};

const EDGE_DEPLOY_SCRIPT_FLOWS: Record<LockerEdgeDeployOperation, readonly EdgeDeployScriptStage[]> = {
  deploy: ["prepare", "ssh_preflight", "build", "upload", "remote_install", "health_check", "smoke_check", "complete"],
  uninstall: ["prepare", "ssh_preflight", "remote_install", "health_check", "complete"],
};

const EDGE_DEPLOY_SCRIPT_STAGE_MAP = new Map(
  Object.values(EDGE_DEPLOY_SCRIPT_STAGE_CATALOG).map((stage) => [stage.key, stage] as const),
);

export function edgeDeployOperationLabel(operation: LockerEdgeDeployOperation): string {
  switch (operation) {
    case "uninstall":
      return "Удаление";
    default:
      return "Deploy";
  }
}

export function listEdgeDeployScriptStages(
  operation: LockerEdgeDeployOperation = "deploy",
): readonly EdgeDeployScriptStageMeta[] {
  return EDGE_DEPLOY_SCRIPT_FLOWS[operation].map((key) => getEdgeDeployScriptStageMetaForOperation(operation, key));
}

export function getEdgeDeployScriptStageMetaForOperation(
  operation: LockerEdgeDeployOperation,
  stage: EdgeDeployScriptStage,
): EdgeDeployScriptStageMeta {
  const stageMeta = EDGE_DEPLOY_SCRIPT_STAGE_CATALOG[stage];
  if (operation === "uninstall" && stage === "remote_install") {
    return {
      ...stageMeta,
      label: "Удаление",
      description: "Удаляем Edge service, release-файлы и runtime-данные на Orange Pi.",
    };
  }
  if (operation === "deploy" && stage === "remote_install") {
    return {
      ...stageMeta,
      label: "Установка / обновление",
      description: "Устанавливаем или обновляем Edge service на Orange Pi.",
    };
  }
  return stageMeta;
}

export function defaultEdgeDeployDraft(lockerRef = ""): EdgeDeployDraft {
  return {
    locker_ref: lockerRef,
    operation: "deploy",
    ssh_host: "",
    ssh_port: "22",
    ssh_user: "root",
    ssh_password: "",
  };
}

export function extractHardwareHost(value: string | null | undefined): string {
  const normalized = (value ?? "").trim();
  if (!normalized) {
    return "";
  }
  if (!normalized.includes("://")) {
    return normalized.replace(/:\d+$/, "");
  }
  try {
    return new URL(normalized).hostname;
  } catch {
    return "";
  }
}

export function validateEdgeDeployDraft(draft: EdgeDeployDraft): EdgeDeployDraftErrors {
  const issues: EdgeDeployDraftErrors = {};
  if (!draft.locker_ref.trim()) {
    issues.locker_ref = "Выберите постамат для deploy.";
  }

  const sshHost = draft.ssh_host.trim();
  if (!sshHost) {
    issues.ssh_host = "Укажите SSH host.";
  } else if (
    sshHost.includes("://")
    || sshHost.includes("/")
    || sshHost.includes("?")
    || sshHost.includes("#")
    || sshHost.includes("@")
    || sshHost.includes(":")
    || /\s/.test(sshHost)
  ) {
    issues.ssh_host = "Введите только IP или DNS-имя без схемы, пути и порта.";
  } else if (!isValidIpOrHostname(sshHost)) {
    issues.ssh_host = "Не удалось распознать host как IPv4-адрес или DNS-имя.";
  }

  const sshPort = Number.parseInt(normalizeEdgeDeployPortValue(draft.ssh_port), 10);
  if (!Number.isInteger(sshPort) || sshPort < 1 || sshPort > 65535) {
    issues.ssh_port = "SSH-порт должен быть в диапазоне от 1 до 65535.";
  }

  if (!draft.ssh_user.trim()) {
    issues.ssh_user = "Укажите SSH-логин.";
  }

  if (!draft.ssh_password) {
    issues.ssh_password = "Укажите SSH-пароль.";
  }

  return issues;
}

export function isValidIpOrHostname(value: string): boolean {
  if (/^\d+\.\d+\.\d+\.\d+$/.test(value)) {
    const parts = value.split(".");
    return parts.every((part) => {
      const parsed = Number.parseInt(part, 10);
      return parsed >= 0 && parsed <= 255 && String(parsed) === String(Number(part));
    });
  }
  return HOSTNAME_PATTERN.test(value);
}

export function phaseLabel(phase: EdgeDeploySessionPhase): string {
  switch (phase) {
    case "validate":
      return "Проверка";
    case "connect":
      return "Подключение";
    case "deploy":
      return "Deploy";
    case "enable_service":
      return "Systemd";
    case "health_check":
      return "Health-check";
    case "shell":
      return "SSH shell";
    case "complete":
      return "Готово";
    default:
      return phase;
  }
}

export function collectEdgeDeployScriptStages(terminalBuffer: string): EdgeDeployScriptStage[] {
  const markers = parseEdgeDeployScriptStageMarkers(terminalBuffer);
  if (markers.length === 0) {
    return [];
  }
  const uniqueStages: EdgeDeployScriptStage[] = [];
  const seen = new Set<EdgeDeployScriptStage>();
  for (const marker of markers) {
    if (seen.has(marker)) {
      continue;
    }
    seen.add(marker);
    uniqueStages.push(marker);
  }
  return uniqueStages;
}

export function latestEdgeDeployScriptStage(terminalBuffer: string): EdgeDeployScriptStage | null {
  const markers = parseEdgeDeployScriptStageMarkers(terminalBuffer);
  return markers.at(-1) ?? null;
}

export function getEdgeDeployScriptStageMeta(
  stage: EdgeDeployScriptStage | null | undefined,
): EdgeDeployScriptStageMeta | null {
  if (!stage) {
    return null;
  }
  return EDGE_DEPLOY_SCRIPT_STAGE_MAP.get(stage) ?? null;
}

export function resolveCurrentEdgeDeployScriptStage(
  terminalBuffer: string,
  phase: EdgeDeploySessionPhase | null | undefined,
): EdgeDeployScriptStage | null {
  const fromMarker = latestEdgeDeployScriptStage(terminalBuffer);
  if (fromMarker) {
    return fromMarker;
  }
  return inferScriptStageFromPhase(phase);
}

function parseEdgeDeployScriptStageMarkers(terminalBuffer: string): EdgeDeployScriptStage[] {
  if (!terminalBuffer.includes("[[EDGE_STAGE:")) {
    return [];
  }
  const parsed: EdgeDeployScriptStage[] = [];
  for (const match of terminalBuffer.matchAll(EDGE_STAGE_MARKER_PATTERN)) {
    const marker = match[1];
    if (typeof marker !== "string") {
      continue;
    }
    if (isEdgeDeployScriptStage(marker)) {
      parsed.push(marker);
    }
  }
  return parsed;
}

function isEdgeDeployScriptStage(value: string): value is EdgeDeployScriptStage {
  return EDGE_DEPLOY_SCRIPT_STAGE_MAP.has(value as EdgeDeployScriptStage);
}

function inferScriptStageFromPhase(
  phase: EdgeDeploySessionPhase | null | undefined,
): EdgeDeployScriptStage | null {
  if (!phase) {
    return null;
  }
  switch (phase) {
    case "validate":
    case "connect":
      return "prepare";
    case "deploy":
      return "build";
    case "enable_service":
      return "remote_install";
    case "health_check":
      return "health_check";
    case "shell":
    case "complete":
      return "complete";
    default:
      return null;
  }
}

export function buildEdgeDeployTerminalUrl(
  coreApiBaseUrl: string,
  sessionId: string,
  terminalToken: string,
): string {
  const baseUrl = new URL(coreApiBaseUrl);
  baseUrl.protocol = baseUrl.protocol === "https:" ? "wss:" : "ws:";
  baseUrl.pathname = `/api/v2/admin/edge-deploy/sessions/${encodeURIComponent(sessionId)}/terminal`;
  baseUrl.search = `token=${encodeURIComponent(terminalToken)}`;
  return baseUrl.toString();
}

export function saveEdgeDeployDraft(draft: EdgeDeployDraft): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

export function loadEdgeDeployDraft(): EdgeDeployDraft | null {
  if (typeof window === "undefined") {
    return null;
  }
  const rawValue = window.sessionStorage.getItem(STORAGE_KEY);
  if (!rawValue) {
    return null;
  }
  try {
    const parsed = JSON.parse(rawValue) as Partial<EdgeDeployDraft>;
    return {
      locker_ref: typeof parsed.locker_ref === "string" ? parsed.locker_ref : "",
      operation: "deploy",
      ssh_host: typeof parsed.ssh_host === "string" ? parsed.ssh_host : "",
      ssh_port: normalizeEdgeDeployPortValue(parsed.ssh_port),
      ssh_user: typeof parsed.ssh_user === "string" ? parsed.ssh_user : "root",
      ssh_password: typeof parsed.ssh_password === "string" ? parsed.ssh_password : "",
    };
  } catch {
    window.sessionStorage.removeItem(STORAGE_KEY);
    return null;
  }
}

export function clearEdgeDeployDraft(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(STORAGE_KEY);
}

export function saveEdgeDeploySessionId(sessionId: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const normalizedSessionId = sessionId.trim();
  if (!normalizedSessionId) {
    window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
    return;
  }
  window.sessionStorage.setItem(SESSION_STORAGE_KEY, normalizedSessionId);
}

export function loadEdgeDeploySessionId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  const normalizedSessionId = (window.sessionStorage.getItem(SESSION_STORAGE_KEY) ?? "").trim();
  return normalizedSessionId || null;
}

export function clearEdgeDeploySessionId(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(SESSION_STORAGE_KEY);
}

export function buildEdgeDeployLockerPickerData(
  lockers: LockerListItem[],
  context: EdgeDeployLockerPickerContext,
): EdgeDeployLockerPickerData {
  const candidates: EdgeDeployLockerCandidate[] = [];
  const excluded: EdgeDeployExcludedLocker[] = [];
  const normalizedCoreHost = normalizeHostForComparison(extractHostnameFromBaseUrl(context.coreApiBaseUrl));
  const normalizedBrowserHost = normalizeHostForComparison(context.browserHostname ?? "");

  for (const locker of lockers) {
    const hardwareEdgeUrl = normalizeOptionalText(locker.hardware_edge_url);
    if (!hardwareEdgeUrl) {
      excluded.push({
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_host: "",
        hardware_edge_url: null,
        reason: "missing_hardware_edge_url",
      });
      continue;
    }

    const hardwareHost = extractHardwareHost(hardwareEdgeUrl);
    const normalizedHardwareHost = normalizeHostForComparison(hardwareHost);
    if (!normalizedHardwareHost) {
      excluded.push({
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_host: hardwareHost,
        hardware_edge_url: hardwareEdgeUrl,
        reason: "invalid_hardware_host",
      });
      continue;
    }
    if (EDGE_DEPLOY_LOCAL_HOST_ALIASES.has(normalizedHardwareHost)) {
      excluded.push({
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_host: hardwareHost,
        hardware_edge_url: hardwareEdgeUrl,
        reason: "local_host_alias",
      });
      continue;
    }
    if (normalizedCoreHost && normalizedHardwareHost === normalizedCoreHost) {
      excluded.push({
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_host: hardwareHost,
        hardware_edge_url: hardwareEdgeUrl,
        reason: "same_as_core_host",
      });
      continue;
    }
    if (normalizedBrowserHost && normalizedHardwareHost === normalizedBrowserHost) {
      excluded.push({
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_host: hardwareHost,
        hardware_edge_url: hardwareEdgeUrl,
        reason: "same_as_admin_host",
      });
      continue;
    }

    candidates.push({
      locker_ref: locker.locker_ref,
      address: locker.address,
      hardware_host: hardwareHost,
      hardware_edge_url: hardwareEdgeUrl,
      display_label: `${locker.locker_ref} · ${locker.address} · ${hardwareHost}`,
    });
  }

  return { candidates, excluded };
}

export function searchEdgeDeployLockerCandidates(
  candidates: readonly EdgeDeployLockerCandidate[],
  query: string,
): EdgeDeployLockerCandidate[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return [...candidates];
  }
  return candidates.filter((candidate) =>
    [
      candidate.locker_ref,
      candidate.address,
      candidate.hardware_edge_url,
      candidate.hardware_host,
      candidate.display_label,
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalizedQuery),
  );
}

export function resolveDefaultDeployableLockerRef(
  candidates: readonly EdgeDeployLockerCandidate[],
  preferredLockerRef: string | null | undefined,
  fallbackLockerRef: string | null | undefined = null,
): string {
  const normalizedPreferred = normalizeOptionalText(preferredLockerRef);
  if (normalizedPreferred && candidates.some((item) => item.locker_ref === normalizedPreferred)) {
    return normalizedPreferred;
  }
  const normalizedFallback = normalizeOptionalText(fallbackLockerRef);
  if (normalizedFallback && candidates.some((item) => item.locker_ref === normalizedFallback)) {
    return normalizedFallback;
  }
  return candidates[0]?.locker_ref ?? "";
}

export function findExcludedEdgeDeployLocker(
  excluded: readonly EdgeDeployExcludedLocker[],
  lockerRef: string | null | undefined,
): EdgeDeployExcludedLocker | null {
  const normalizedLockerRef = normalizeOptionalText(lockerRef);
  if (!normalizedLockerRef) {
    return null;
  }
  return excluded.find((item) => item.locker_ref === normalizedLockerRef) ?? null;
}

export function edgeDeployLockerExclusionReasonLabel(reason: EdgeDeployLockerExclusionReason): string {
  switch (reason) {
    case "missing_hardware_edge_url":
      return "у postamat не задан hardware_edge_url";
    case "invalid_hardware_host":
      return "из hardware_edge_url не удалось извлечь корректный host";
    case "local_host_alias":
      return "hardware host является локальным alias (localhost/127.0.0.1/host.docker.internal)";
    case "same_as_core_host":
      return "hardware host совпадает с host core-api";
    case "same_as_admin_host":
      return "hardware host совпадает с host admin-web";
    default:
      return "postamat исключен из deploy-списка";
  }
}

export function buildEdgeDeployVerifiedBuildBadgeLabel(
  verifiedBuild: EdgeDeployVerifiedBuild | null | undefined,
): string {
  if (!verifiedBuild) {
    return "Edge не подтвержден";
  }
  const versionLabel = normalizeOptionalText(verifiedBuild.version_label);
  if (versionLabel) {
    return `Edge · ${versionLabel}`;
  }
  const commit = normalizeOptionalText(verifiedBuild.git_commit);
  if (!commit) {
    return "Edge подтвержден";
  }
  return `Edge · ${commit.length > 12 ? commit.slice(0, 12) : commit}`;
}

export function resolveDefaultDraftForLocker(
  lockers: LockerListItem[],
  lockerRef: string,
  currentDraft: EdgeDeployDraft | null = null,
): EdgeDeployDraft {
  const savedDraft = currentDraft ?? loadEdgeDeployDraft() ?? defaultEdgeDeployDraft(lockerRef);
  const locker = lockers.find((item) => item.locker_ref === lockerRef) ?? null;
  const hardwareHost = extractHardwareHost(locker?.hardware_edge_url);
  return {
    ...savedDraft,
    locker_ref: lockerRef,
    ssh_host: savedDraft.ssh_host.trim() || hardwareHost,
  };
}

export function mergeSessionSnapshot(
  currentSession: EdgeDeploySessionResponse | null,
  patch: Partial<EdgeDeploySessionResponse>,
): EdgeDeploySessionResponse | null {
  if (currentSession == null) {
    return null;
  }
  return {
    ...currentSession,
    ...patch,
  };
}

function normalizeEdgeDeployPortValue(value: unknown): string {
  if (typeof value === "number" && Number.isFinite(value)) {
    return String(value);
  }
  if (typeof value === "string") {
    const normalized = value.trim();
    return normalized || "22";
  }
  return "22";
}

function normalizeOptionalText(value: string | null | undefined): string {
  return (value ?? "").trim();
}

function extractHostnameFromBaseUrl(baseUrl: string): string {
  const normalized = baseUrl.trim();
  if (!normalized) {
    return "";
  }
  try {
    return new URL(normalized).hostname;
  } catch {
    return "";
  }
}

function normalizeHostForComparison(value: string | null | undefined): string {
  const normalized = (value ?? "").trim().toLowerCase();
  if (!normalized) {
    return "";
  }
  return normalized.endsWith(".") ? normalized.slice(0, -1) : normalized;
}
