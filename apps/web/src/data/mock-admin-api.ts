import type {
  AckIncidentResponse,
  AdminApi,
  CellListItem,
  CellLoadingAcceptanceMutateResponse,
  CellsQuery,
  CellsResponse,
  CellExpectedProductMutateResponse,
  CommentCreateResponse,
  ConnectivityStatus,
  CourierListItem,
  CourierMutateResponse,
  CouriersQuery,
  CouriersResponse,
  CourierStatus,
  CreateCourierPayload,
  CreateCommentPayload,
  CreateLockerPayload,
  CreateLockerResponse,
  CreateLockerKioskDisplayCommandPayload,
  CreateEdgeDeploySessionPayload,
  DownloadedAdminFile,
  EdgeDeployPrecheckPayload,
  EdgeDeployPrecheckResponse,
  EdgeOfflinePackagePayload,
  CreateProductPayload,
  DashboardSummary,
  DashboardSummaryResponse,
  DeleteLockerResponse,
  EdgeDeploySessionResponse,
  EntityCard,
  EntityCardResponse,
  HardwareConfigValidationResponse,
  IncidentListItem,
  IncidentsQuery,
  IncidentsResponse,
  IncidentStatus,
  LoadingAcceptanceStatus,
  LockerListItem,
  LockerEdgeDeployPayload,
  LockerEdgeDeployResponse,
  LockerHardwareConfigResponse,
  LockerKioskDisplayResponse,
  LockerKioskDisplayCommandResponse,
  HardwareHistoryItem,
  LockersQuery,
  LockersResponse,
  LockerEngineerPasswordUpdateResponse,
  ManualOpenCellResponse,
  OperationListItem,
  OperationsQuery,
  OperationsResponse,
  PurchaseListItem,
  PurchasesQuery,
  PurchasesResponse,
  ProductListItem,
  ProductImageUploadResponse,
  ProductMutateResponse,
  ProductsQuery,
  ProductsResponse,
  ServiceHealthItem,
  ServiceHealthQuery,
  ServiceHealthResponse,
  ServiceHealthStatus,
  SyncQueueItem,
  SyncQueuesQuery,
  SyncQueuesResponse,
  TimelineEvent,
  ResolveLockerHardwareConflictPayload,
  UpdateLockerEngineerPasswordPayload,
  UpdateCourierPayload,
  UpdateCellExpectedProductPayload,
  UpdateCellLoadingAcceptancePayload,
  UpdateLockerHardwareConfigPayload,
  UpdateLockerPayload,
  UpdateLockerResponse,
  UpdateProductPayload,
} from "@postamat/api-client";
import { normalizeEan13OrNull } from "@/lib/ean13";

const fixedNow = new Date("2026-02-22T10:00:00Z");
const edgeDeploySessions = new Map<string, EdgeDeploySessionResponse>();

const lockers: LockerListItem[] = [
  {
    locker_id: "locker-001",
    locker_ref: "LKR-001",
    address: "Москва, ул. Тверская, 7",
    hardware_edge_url: "http://192.168.31.6:8090",
    connectivity_status: "online",
    loading_mode: false,
    open_cells_count: 1,
    pending_sync_count: 0,
    active_incidents_count: 0,
    updated_at: "2026-02-22T09:58:00Z",
  },
  {
    locker_id: "locker-002",
    locker_ref: "LKR-002",
    address: "Москва, Ленинградский пр-т, 25",
    hardware_edge_url: null,
    connectivity_status: "offline",
    loading_mode: false,
    open_cells_count: 0,
    pending_sync_count: 14,
    active_incidents_count: 2,
    updated_at: "2026-02-22T09:34:00Z",
  },
  {
    locker_id: "locker-003",
    locker_ref: "LKR-003",
    address: "Санкт-Петербург, Невский пр-т, 101",
    hardware_edge_url: "http://192.168.31.7:8090",
    connectivity_status: "online",
    loading_mode: true,
    open_cells_count: 3,
    pending_sync_count: 4,
    active_incidents_count: 1,
    updated_at: "2026-02-22T09:56:00Z",
  },
  {
    locker_id: "locker-004",
    locker_ref: "LKR-004",
    address: "Казань, ул. Баумана, 14",
    hardware_edge_url: null,
    connectivity_status: "online",
    loading_mode: false,
    open_cells_count: 0,
    pending_sync_count: 0,
    active_incidents_count: 0,
    updated_at: "2026-02-22T09:57:00Z",
  },
];

const lockerHardwareByRef = new Map<string, LockerHardwareConfigResponse>(
  lockers.map((locker) => [
    locker.locker_ref,
    {
      locker_ref: locker.locker_ref,
      desired: {
        revision: "mock-admin-web-1",
        source: "admin_web",
        updated_at: fixedNow.toISOString(),
        config: {
          version: 1,
          audio: {
            output_device: "hdmi",
          },
          locks: {
            enabled: true,
            profile_name: "mock-locks",
            cell_count: 24,
            port_selection: {
              mode: "by_id",
              by_id_path: "/dev/serial/by-id/mock-locks",
            },
            serial: {
              baud_rate: 9600,
              data_bits: 8,
              parity: "none",
              stop_bits: 1,
              command_eol: "\\r\\n",
              frame_eol: "\\r\\n",
              read_timeout_ms: 1000,
            },
            command_encoding: "ascii_template",
            open_command_template: "OPEN {{cell.physical}}",
            state_command_template: "STATE {{cell.physical}}",
            activated_pin_regex: "PIN\\[(\\d+)\\]",
            button_state_regex: "STATE:(OPEN|CLOSED|OPENING)",
            button_state_map: {
              OPEN: "opened",
              CLOSED: "closed",
              OPENING: "opening",
            },
            open_success_patterns: ["OK", "OPENED"],
            open_error_patterns: ["ERROR", "FAIL"],
            cell_mappings: [{ cell_id: "C01", physical_output: 1 }],
            per_cell_overrides: [{ cell_id: "C02", physical_output: 2, open_command_template: "OPEN 2" }],
          },
          scanner: {
            enabled: true,
            profile_name: "mock-scanner",
            parser_mode: "line",
            default_role: "auto",
            default_type: "raw",
            port_selection: {
              mode: "explicit",
              device_path: "/dev/ttyUSB1",
            },
            serial: {
              baud_rate: 115200,
              data_bits: 8,
              parity: "none",
              stop_bits: 1,
              frame_eol: "\\r\\n",
              read_timeout_ms: 500,
            },
          },
        },
      },
      applied: {
        revision: "mock-edge-1",
        source: "core",
        updated_at: fixedNow.toISOString(),
        config: {
          version: 1,
          audio: {
            output_device: "hdmi",
          },
          locks: {
            enabled: true,
            profile_name: "mock-locks",
            cell_count: 24,
            port_selection: {
              mode: "by_id",
              by_id_path: "/dev/serial/by-id/mock-locks",
            },
            serial: {
              baud_rate: 9600,
              data_bits: 8,
              parity: "none",
              stop_bits: 1,
              command_eol: "\\r\\n",
              frame_eol: "\\r\\n",
              read_timeout_ms: 1000,
            },
            command_encoding: "ascii_template",
            open_command_template: "OPEN {{cell.physical}}",
            state_command_template: "STATE {{cell.physical}}",
            cell_mappings: [{ cell_id: "C01", physical_output: 1 }],
            per_cell_overrides: [],
          },
          scanner: {
            profile_name: "mock-scanner",
            parser_mode: "line",
            default_role: "auto",
            default_type: "raw",
            port_selection: {
              mode: "explicit",
              device_path: "/dev/ttyUSB1",
            },
            serial: {
              baud_rate: 115200,
              data_bits: 8,
              parity: "none",
              stop_bits: 1,
              frame_eol: "\\r\\n",
              read_timeout_ms: 500,
            },
          },
        },
      },
      apply: {
        status: "applied",
        message: "Mock hardware config applied.",
        discovered_ports: [
          {
            device_path: "/dev/ttyUSB0",
            by_id_path: "/dev/serial/by-id/mock-locks",
          },
        ],
      },
      conflict: {
        state: "none",
        payload: {},
      },
      runtime: {
        audio: {
          configured_output_device: "hdmi",
          resolved_pulse_sink: "HDMI-Playback",
          available_pulse_sinks: ["HDMI-Playback", "AudioCodec-Playback"],
          status: "ok",
          last_apply_error: "",
          updated_at: fixedNow.toISOString(),
        },
      },
      last_edge_sync_at: fixedNow.toISOString(),
      history: [],
    },
  ]),
);

const lockerKioskDisplayByRef = new Map<string, LockerKioskDisplayResponse>(
  lockers.map((locker) => [
    locker.locker_ref,
    {
      locker_ref: locker.locker_ref,
      desired_enabled: true,
      service_mode_until: null,
      effective_status: locker.connectivity_status === "online" ? "running" : "unknown",
      effective_enabled: locker.connectivity_status === "online",
      last_command_id: null,
      last_error: null,
      last_heartbeat_at: locker.connectivity_status === "online" ? locker.updated_at : null,
      updated_at: locker.updated_at,
      latest_command: null,
    },
  ]),
);

function normalizeMockHardwareEdgeUrl(value?: string | null): string | null {
  const normalized = value?.trim() ?? "";
  if (!normalized) {
    return null;
  }
  if (normalized.includes("://")) {
    return normalized.replace(/\/+$/, "");
  }
  if (normalized.includes("/")) {
    return `http://${normalized.split("/")[0]}`;
  }
  return normalized.includes(":") ? `http://${normalized}` : `http://${normalized}:8090`;
}

function validateMockHardwareConfig(config: Record<string, unknown>): HardwareConfigValidationResponse {
  const issues: HardwareConfigValidationResponse["issues"] = [];
  if ("port" in config) {
    issues.push({
      path: "$.port",
      code: "key.unknown",
      message: "Используйте вложенный блок port_selection, а не устаревший ключ port.",
    });
  }
  const scanner = config.scanner;
  const audio = config.audio;
  if (scanner && typeof scanner === "object" && !Array.isArray(scanner) && "port" in scanner) {
    issues.push({
      path: "$.scanner.port",
      code: "key.unknown",
      message: "Для scanner используйте scanner.port_selection.device_path.",
    });
  }
  const audioRecord = audio && typeof audio === "object" && !Array.isArray(audio) ? (audio as Record<string, unknown>) : null;
  const locks = config.locks;
  if (locks && typeof locks === "object" && !Array.isArray(locks) && "port" in locks) {
    issues.push({
      path: "$.locks.port",
      code: "key.unknown",
      message: "Для locks используйте locks.port_selection.device_path.",
    });
  }
  const locksRecord = locks && typeof locks === "object" && !Array.isArray(locks) ? (locks as Record<string, unknown>) : null;
  const scannerRecord = scanner && typeof scanner === "object" && !Array.isArray(scanner) ? (scanner as Record<string, unknown>) : null;
  const locksPortSelection = locksRecord?.port_selection && typeof locksRecord.port_selection === "object" && !Array.isArray(locksRecord.port_selection)
    ? (locksRecord.port_selection as Record<string, unknown>)
    : null;
  const scannerPortSelection = scannerRecord?.port_selection && typeof scannerRecord.port_selection === "object" && !Array.isArray(scannerRecord.port_selection)
    ? (scannerRecord.port_selection as Record<string, unknown>)
    : null;
  if (locksPortSelection?.mode === "explicit" && typeof locksPortSelection.device_path !== "string") {
    issues.push({
      path: "$.locks.port_selection.device_path",
      code: "required",
      message: "Для режима explicit нужен device_path.",
    });
  }
  if (scannerPortSelection?.mode === "explicit" && typeof scannerPortSelection.device_path !== "string") {
    issues.push({
      path: "$.scanner.port_selection.device_path",
      code: "required",
      message: "Для режима explicit нужен device_path.",
    });
  }
  if (
    audioRecord?.output_device === "custom_sink" &&
    typeof audioRecord.custom_pulse_sink !== "string"
  ) {
    issues.push({
      path: "$.audio.custom_pulse_sink",
      code: "required",
      message: "Для режима custom_sink нужен custom_pulse_sink.",
    });
  }
  if (
    audioRecord?.output_device === "custom_sink" &&
    typeof audioRecord.custom_pulse_sink === "string" &&
    audioRecord.custom_pulse_sink.trim() === ""
  ) {
    issues.push({
      path: "$.audio.custom_pulse_sink",
      code: "required",
      message: "Для режима custom_sink нужен custom_pulse_sink.",
    });
  }
  return {
    valid: issues.length === 0,
    normalized_config: structuredClone({
      version: typeof config.version === "number" ? config.version : 1,
      ...config,
      audio: {
        output_device:
          audioRecord && typeof audioRecord.output_device === "string" && audioRecord.output_device.trim() !== ""
            ? audioRecord.output_device
            : "hdmi",
        ...(audioRecord?.output_device === "custom_sink" && typeof audioRecord.custom_pulse_sink === "string"
          ? { custom_pulse_sink: audioRecord.custom_pulse_sink.trim() }
          : {}),
      },
    }),
    issues,
  };
}

const cells: CellListItem[] = [
  {
    cell_id: "cell-001",
    locker_id: "locker-001",
    locker_ref: "LKR-001",
    cell_number: 1,
    status: "ready",
    door_state: "closed",
    loading_acceptance_status: "yes",
    expected_product: { product_id: "product-001", sku: "SKU-1001", name: "Смарт-чайник" },
    actual_product: { product_id: "product-001", sku: "SKU-1001", name: "Смарт-чайник" },
    updated_at: "2026-02-22T09:56:00Z",
  },
  {
    cell_id: "cell-002",
    locker_id: "locker-001",
    locker_ref: "LKR-001",
    cell_number: 2,
    status: "reserved",
    door_state: "open",
    loading_acceptance_status: "on_check",
    expected_product: { product_id: "product-002", sku: "SKU-1002", name: "Пылесос" },
    actual_product: { product_id: "product-002", sku: "SKU-1002", name: "Пылесос" },
    updated_at: "2026-02-22T09:55:00Z",
  },
  {
    cell_id: "cell-003",
    locker_id: "locker-002",
    locker_ref: "LKR-002",
    cell_number: 6,
    status: "mismatch",
    door_state: "closed",
    loading_acceptance_status: "no",
    expected_product: { product_id: "product-005", sku: "SKU-1005", name: "Фен" },
    actual_product: { product_id: "product-020", sku: "SKU-1020", name: "Тример" },
    updated_at: "2026-02-22T09:14:00Z",
  },
  {
    cell_id: "cell-004",
    locker_id: "locker-002",
    locker_ref: "LKR-002",
    cell_number: 9,
    status: "blocked",
    door_state: "closed",
    loading_acceptance_status: "no",
    updated_at: "2026-02-22T09:18:00Z",
  },
  {
    cell_id: "cell-005",
    locker_id: "locker-003",
    locker_ref: "LKR-003",
    cell_number: 3,
    status: "ready",
    door_state: "closed",
    loading_acceptance_status: "yes",
    expected_product: { product_id: "product-003", sku: "SKU-1003", name: "Блендер" },
    actual_product: { product_id: "product-003", sku: "SKU-1003", name: "Блендер" },
    updated_at: "2026-02-22T09:54:00Z",
  },
  {
    cell_id: "cell-006",
    locker_id: "locker-003",
    locker_ref: "LKR-003",
    cell_number: 7,
    status: "dispensed",
    door_state: "closed",
    loading_acceptance_status: "no",
    updated_at: "2026-02-22T09:47:00Z",
  },
  {
    cell_id: "cell-007",
    locker_id: "locker-004",
    locker_ref: "LKR-004",
    cell_number: 1,
    status: "empty",
    door_state: "closed",
    loading_acceptance_status: "no",
    updated_at: "2026-02-22T09:52:00Z",
  },
  {
    cell_id: "cell-008",
    locker_id: "locker-004",
    locker_ref: "LKR-004",
    cell_number: 2,
    status: "ready",
    door_state: "closed",
    loading_acceptance_status: "yes",
    expected_product: { product_id: "product-009", sku: "SKU-1009", name: "Умная колонка" },
    actual_product: { product_id: "product-009", sku: "SKU-1009", name: "Умная колонка" },
    updated_at: "2026-02-22T09:53:00Z",
  },
];

const operations: OperationListItem[] = [
  {
    operation_id: "op-001",
    operation_type: "dispense",
    operation_status: "confirmed",
    purchase_id: "purchase-001",
    locker_ref: "LKR-001",
    cell_number: 2,
    request_id: "req-1001",
    started_at: "2026-02-22T09:20:00Z",
    completed_at: "2026-02-22T09:21:00Z",
  },
  {
    operation_id: "op-002",
    operation_type: "sync",
    operation_status: "offline_pending_sync",
    locker_ref: "LKR-002",
    request_id: "req-1002",
    failure_code: "EDGE_OFFLINE",
    started_at: "2026-02-22T09:15:00Z",
  },
  {
    operation_id: "op-003",
    operation_type: "loading",
    operation_status: "failed",
    locker_ref: "LKR-002",
    cell_number: 6,
    request_id: "req-1003",
    failure_code: "MATRIX_MISMATCH",
    started_at: "2026-02-22T09:10:00Z",
    completed_at: "2026-02-22T09:11:00Z",
  },
  {
    operation_id: "op-004",
    operation_type: "loading",
    operation_status: "confirmed",
    locker_ref: "LKR-003",
    cell_number: 3,
    request_id: "req-1004",
    started_at: "2026-02-22T09:38:00Z",
    completed_at: "2026-02-22T09:39:00Z",
  },
  {
    operation_id: "op-005",
    operation_type: "dispense",
    operation_status: "in_progress",
    purchase_id: "purchase-003",
    locker_ref: "LKR-003",
    cell_number: 7,
    request_id: "req-1005",
    started_at: "2026-02-22T09:57:00Z",
  },
];

const purchases: PurchaseListItem[] = [
  {
    purchase_id: "purchase-001",
    order_ref: "PMT-1100-2200",
    purchase_status: "paid",
    locker_ref: "LKR-001",
    cell_number: 2,
    amount_minor: 129990,
    currency_code: "RUB",
    customer_email: "buyer1@example.com",
    checkout_session_id: "chk_001",
    pickup_state: "used",
    pickup_code_last4: "A1B2",
    pickup_expires_at: "2026-02-22T11:20:00Z",
    reserved_until: "2026-02-22T09:30:00Z",
    created_at: "2026-02-22T09:10:00Z",
    updated_at: "2026-02-22T09:22:00Z",
  },
  {
    purchase_id: "purchase-002",
    order_ref: "PMT-3300-4400",
    purchase_status: "pending",
    locker_ref: "LKR-002",
    cell_number: 6,
    amount_minor: 84990,
    currency_code: "RUB",
    customer_email: "buyer2@example.com",
    checkout_session_id: "chk_002",
    reserved_until: "2026-02-22T10:05:00Z",
    created_at: "2026-02-22T09:50:00Z",
    updated_at: "2026-02-22T09:55:00Z",
  },
  {
    purchase_id: "purchase-003",
    order_ref: "PMT-5500-6600",
    purchase_status: "paid",
    locker_ref: "LKR-003",
    cell_number: 7,
    amount_minor: 219900,
    currency_code: "RUB",
    customer_email: "buyer3@example.com",
    checkout_session_id: "chk_003",
    pickup_state: "issued",
    pickup_code_last4: "C3D4",
    pickup_expires_at: "2026-02-22T12:20:00Z",
    reserved_until: "2026-02-22T10:12:00Z",
    created_at: "2026-02-22T09:57:00Z",
    updated_at: "2026-02-22T09:58:00Z",
  },
  {
    purchase_id: "purchase-004",
    order_ref: "PMT-7700-8800",
    purchase_status: "failed",
    locker_ref: "LKR-004",
    cell_number: 2,
    amount_minor: 49990,
    currency_code: "RUB",
    customer_email: "buyer4@example.com",
    checkout_session_id: "chk_004",
    reserved_until: "2026-02-22T09:40:00Z",
    created_at: "2026-02-22T09:25:00Z",
    updated_at: "2026-02-22T09:41:00Z",
  },
];

const incidents: IncidentListItem[] = [
  {
    incident_id: "inc-001",
    severity: "critical",
    status: "new",
    locker_ref: "LKR-002",
    title: "Точка offline дольше порога",
    reason_code: "SYNC_QUEUE_OVERFLOW",
    next_action: "Проверить канал связи и выполнить ручной sync после восстановления.",
    opened_at: "2026-02-22T09:20:00Z",
    sla_due_at: "2026-02-22T09:45:00Z",
    operation_id: "op-002",
  },
  {
    incident_id: "inc-002",
    severity: "high",
    status: "in_progress",
    locker_ref: "LKR-002",
    title: "Несоответствие матрицы загрузки",
    reason_code: "MATRIX_MISMATCH",
    next_action: "Сверить товар по штрихкоду и перезапустить операцию загрузки.",
    opened_at: "2026-02-22T09:12:00Z",
    sla_due_at: "2026-02-22T10:00:00Z",
    operation_id: "op-003",
  },
  {
    incident_id: "inc-003",
    severity: "medium",
    status: "acknowledged",
    locker_ref: "LKR-003",
    title: "Повторный запуск выдачи",
    reason_code: "DOUBLE_PRESS_GUARD",
    next_action: "Проверить поведение кнопки на точке, инцидент под наблюдением.",
    opened_at: "2026-02-22T09:40:00Z",
    sla_due_at: "2026-02-22T10:20:00Z",
    operation_id: "op-005",
  },
  {
    incident_id: "inc-004",
    severity: "medium",
    status: "resolved",
    locker_ref: "n/a",
    source_service: "core-service-health",
    source_component: "storefront-web",
    title: "Проблема мониторинга сервиса: Storefront Web",
    reason_code: "SERVICE_DEGRADED",
    message: "Recovered after retries (2 attempts).",
    next_action: "Проверьте, не было ли короткого рестарта или разовой задержки на старте.",
    opened_at: "2026-02-22T09:48:00Z",
    sla_due_at: "2026-02-22T10:18:00Z",
    operation_id: "monitor-storefront-1",
  },
  {
    incident_id: "inc-005",
    severity: "medium",
    status: "new",
    locker_ref: "n/a",
    source_service: "core-service-health",
    source_component: "edge-ui",
    title: "Проблема мониторинга сервиса: Edge UI Display",
    reason_code: "SERVICE_DOWN",
    message: "Connection refused",
    next_action: "Проверьте контейнер edge-ui и локальный порт отображения.",
    opened_at: "2026-02-22T09:58:00Z",
    sla_due_at: "2026-02-22T10:28:00Z",
    operation_id: "monitor-edge-ui-1",
  },
];

const syncQueues: SyncQueueItem[] = [
  {
    locker_id: "locker-001",
    locker_ref: "LKR-001",
    pending_events: 0,
    risk_level: "ok",
  },
  {
    locker_id: "locker-002",
    locker_ref: "LKR-002",
    pending_events: 14,
    oldest_pending_at: "2026-02-22T08:52:00Z",
    risk_level: "critical",
  },
  {
    locker_id: "locker-003",
    locker_ref: "LKR-003",
    pending_events: 4,
    oldest_pending_at: "2026-02-22T09:35:00Z",
    risk_level: "warning",
  },
  {
    locker_id: "locker-004",
    locker_ref: "LKR-004",
    pending_events: 0,
    risk_level: "ok",
  },
];

const serviceHealthItems: ServiceHealthItem[] = [
  {
    monitor_id: "monitor-001",
    service_key: "core-api",
    display_name: "Core API",
    group_name: "core",
    check_type: "http",
    target: "http://localhost:8080/health",
    enabled: true,
    is_critical: true,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "down",
    latency_ms: 42,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:52:20Z",
    failure_reason: "HTTP 500",
  },
  {
    monitor_id: "monitor-002",
    service_key: "core-postgres",
    display_name: "Core PostgreSQL",
    group_name: "core",
    check_type: "postgres",
    target: "postgres://postamat@postgres:5432/postamat_core",
    enabled: true,
    is_critical: true,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "up",
    latency_ms: 16,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:59:50Z",
  },
  {
    monitor_id: "monitor-003",
    service_key: "core-redis",
    display_name: "Core Redis",
    group_name: "core",
    check_type: "redis",
    target: "redis://redis:6379/0",
    enabled: true,
    is_critical: true,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "up",
    latency_ms: 8,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:59:50Z",
  },
  {
    monitor_id: "monitor-004",
    service_key: "edge-agent:locker-dev-1",
    display_name: "Edge Agent",
    group_name: "edge",
    check_type: "http",
    target: "http://192.168.31.125:8090/health",
    enabled: true,
    is_critical: false,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "up",
    latency_ms: 180,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:59:50Z",
    locker_ref: "locker-dev-1",
    locker_address: "Orange Pi x64, 192.168.31.125",
    locker_component: "edge-agent",
  },
  {
    monitor_id: "monitor-005",
    service_key: "edge-ui-display:locker-dev-1",
    display_name: "Edge UI Display",
    group_name: "edge",
    check_type: "http",
    target: "http://192.168.31.125:8090/",
    enabled: true,
    is_critical: false,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "up",
    latency_ms: 210,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:59:50Z",
    locker_ref: "locker-dev-1",
    locker_address: "Orange Pi x64, 192.168.31.125",
    locker_component: "edge-ui-display",
  },
  {
    monitor_id: "monitor-006",
    service_key: "edge-agent:locker-dev-2",
    display_name: "Edge Agent",
    group_name: "edge",
    check_type: "http",
    target: "http://192.168.31.6:8090/health",
    enabled: true,
    is_critical: false,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "down",
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:31:10Z",
    failure_reason: "Timeout",
    locker_ref: "locker-dev-2",
    locker_address: "Orange Pi ARM, 192.168.31.6",
    locker_component: "edge-agent",
  },
  {
    monitor_id: "monitor-007",
    service_key: "edge-ui-display:locker-dev-2",
    display_name: "Edge UI Display",
    group_name: "edge",
    check_type: "http",
    target: "http://192.168.31.6:8090/",
    enabled: true,
    is_critical: false,
    interval_seconds: 30,
    timeout_ms: 1200,
    status: "degraded",
    latency_ms: 610,
    checked_at: "2026-02-22T09:59:50Z",
    last_success_at: "2026-02-22T09:56:10Z",
    failure_reason: "Connection timed out once",
    locker_ref: "locker-dev-2",
    locker_address: "Orange Pi ARM, 192.168.31.6",
    locker_component: "edge-ui-display",
  },
];

const products: ProductListItem[] = [
  {
    product_id: "product-001",
    sku: "SKU-1001",
    barcode: "5901234123457",
    name: "Смарт-чайник",
    description_text: "Чайник с управлением по Wi-Fi",
    price_minor: 499900,
    currency_code: "RUB",
    image_url: "https://picsum.photos/seed/product-001/160/100",
    is_active: true,
    updated_at: "2026-02-22T09:45:00Z",
  },
  {
    product_id: "product-002",
    sku: "SKU-1002",
    barcode: "4006381333931",
    name: "Пылесос",
    description_text: "Компактный вертикальный пылесос",
    price_minor: 799900,
    currency_code: "RUB",
    image_url: "https://picsum.photos/seed/product-002/160/100",
    is_active: true,
    updated_at: "2026-02-22T09:40:00Z",
  },
  {
    product_id: "product-003",
    sku: "SKU-1003",
    barcode: "4607084350203",
    name: "Блендер",
    description_text: "Блендер для смузи и коктейлей",
    price_minor: 369900,
    currency_code: "RUB",
    image_url: "https://picsum.photos/seed/product-003/160/100",
    is_active: true,
    updated_at: "2026-02-22T09:37:00Z",
  },
  {
    product_id: "product-004",
    sku: "SKU-1004",
    barcode: "9780201379624",
    name: "Термокружка",
    description_text: "Металлическая термокружка 450 мл",
    price_minor: 159900,
    currency_code: "RUB",
    image_url: "https://picsum.photos/seed/product-004/160/100",
    is_active: false,
    updated_at: "2026-02-22T09:15:00Z",
  },
];

const couriers: CourierListItem[] = [
  {
    courier_id: "courier-001",
    first_name: "Иван",
    last_name: "Петров",
    full_name: "Иван Петров",
    phone_e164: "+79990001122",
    email: "ivan.petrov@postamat.local",
    status: "active",
    created_at: "2026-02-20T08:10:00Z",
    updated_at: "2026-02-22T09:10:00Z",
  },
  {
    courier_id: "courier-002",
    first_name: "Ольга",
    last_name: "Сидорова",
    full_name: "Ольга Сидорова",
    phone_e164: "+79990002233",
    email: "olga.sidorova@postamat.local",
    status: "inactive",
    created_at: "2026-02-20T09:30:00Z",
    updated_at: "2026-02-22T09:00:00Z",
  },
  {
    courier_id: "courier-003",
    first_name: "Сергей",
    last_name: "Орлов",
    full_name: "Сергей Орлов",
    phone_e164: "+79990004455",
    email: "sergey.orlov@postamat.local",
    status: "disabled",
    created_at: "2026-02-19T12:20:00Z",
    updated_at: "2026-02-21T18:20:00Z",
  },
];

const commentsByEntity = new Map<string, string[]>();

function waitLatency(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 180);
  });
}

function includesText(value: string, search: string | undefined): boolean {
  if (!search || search.trim().length === 0) {
    return true;
  }

  return value.toLowerCase().includes(search.trim().toLowerCase());
}

function filterLockers(query?: LockersQuery): LockerListItem[] {
  return lockers.filter((item) => {
    const matchesStatus = query?.connectivity_status ? item.connectivity_status === query.connectivity_status : true;
    const matchesSearch = includesText(`${item.locker_ref} ${item.address}`, query?.search);
    return matchesStatus && matchesSearch;
  });
}

function filterCells(query?: CellsQuery): CellListItem[] {
  return cells.filter((item) => {
    const matchesLocker = query?.locker_ref ? item.locker_ref === query.locker_ref : true;
    const matchesStatus = query?.status ? item.status === query.status : true;
    const matchesDoor = query?.door_state ? item.door_state === query.door_state : true;
    const matchesLoadingAcceptance = query?.loading_acceptance_status
      ? item.loading_acceptance_status === query.loading_acceptance_status
      : true;
    const matchesSearch = includesText(
      `${item.locker_ref} ${item.cell_number} ${item.expected_product?.name ?? ""} ${item.actual_product?.name ?? ""}`,
      query?.search,
    );

    return matchesLocker && matchesStatus && matchesDoor && matchesLoadingAcceptance && matchesSearch;
  });
}

function filterOperations(query?: OperationsQuery): OperationListItem[] {
  return operations.filter((item) => {
    const matchesType = query?.operation_type ? item.operation_type === query.operation_type : true;
    const matchesStatus = query?.operation_status ? item.operation_status === query.operation_status : true;
    const matchesLocker = query?.locker_ref ? item.locker_ref === query.locker_ref : true;
    const matchesRequestId = includesText(item.request_id, query?.request_id);
    const matchesOperationId = includesText(item.operation_id, query?.operation_id);

    return matchesType && matchesStatus && matchesLocker && matchesRequestId && matchesOperationId;
  });
}

function filterPurchases(query?: PurchasesQuery): PurchaseListItem[] {
  return purchases.filter((item) => {
    const relatedOperations = operations.filter((operation) => operation.purchase_id === item.purchase_id);
    const relatedRequestIds = relatedOperations.map((operation) => operation.request_id).join(" ");
    const relatedOperationIds = relatedOperations.map((operation) => operation.operation_id).join(" ");
    const byStatus = query?.purchase_status ? item.purchase_status === query.purchase_status : true;
    const byLocker = query?.locker_ref ? item.locker_ref === query.locker_ref : true;
    const byPickupState = query?.pickup_state ? item.pickup_state === query.pickup_state : true;
    const byRequestId = includesText(relatedRequestIds, query?.request_id);
    const byOperationId = includesText(relatedOperationIds, query?.operation_id);
    const bySearch = includesText(
      `${item.purchase_id} ${item.order_ref} ${item.customer_email} ${item.checkout_session_id} ${item.locker_ref} ${relatedRequestIds} ${relatedOperationIds}`,
      query?.search,
    );
    return byStatus && byLocker && byPickupState && byRequestId && byOperationId && bySearch;
  });
}

function filterIncidents(query?: IncidentsQuery): IncidentListItem[] {
  return incidents
    .filter((item) => {
      const matchesSeverity = query?.severity ? item.severity === query.severity : true;
      const matchesStatus = query?.status ? item.status === query.status : true;
      const matchesExcludeResolved = query?.exclude_resolved ? item.status !== "resolved" : true;
      const matchesLocker = query?.locker_ref ? item.locker_ref === query.locker_ref : true;
      const matchesSourceService = query?.source_service ? item.source_service === query.source_service : true;
      const matchesExcludeSourceService = query?.exclude_source_service
        ? item.source_service !== query.exclude_source_service
        : true;
      const matchesSourceComponent = query?.source_component ? item.source_component === query.source_component : true;
      const matchesRequestId = query?.request_id ? item.request_id === query.request_id : true;
      const matchesOperationId = query?.operation_id ? item.operation_id === query.operation_id : true;
      const matchesSearch = includesText(
        [
          item.title,
          item.reason_code,
          item.message ?? "",
          item.next_action,
          item.source_service ?? "",
          item.source_component ?? "",
          item.request_id ?? "",
          item.operation_id ?? "",
        ].join(" "),
        query?.search,
      );

      return (
        matchesSeverity &&
        matchesStatus &&
        matchesExcludeResolved &&
        matchesLocker &&
        matchesSourceService &&
        matchesExcludeSourceService &&
        matchesSourceComponent &&
        matchesRequestId &&
        matchesOperationId &&
        matchesSearch
      );
    })
    .sort((left, right) => right.opened_at.localeCompare(left.opened_at));
}

function filterProducts(query?: ProductsQuery): ProductListItem[] {
  return products.filter((item) => {
    const bySearch = includesText(
      `${item.sku} ${item.barcode ?? ""} ${item.name} ${item.description_text} ${item.currency_code}`,
      query?.search,
    );
    const byActive = query?.is_active === undefined ? true : item.is_active === query.is_active;
    return bySearch && byActive;
  });
}

function filterCouriers(query?: CouriersQuery): CourierListItem[] {
  return couriers.filter((item) => {
    const byStatus = query?.status ? item.status === query.status : true;
    const bySearch = includesText(
      `${item.full_name} ${item.email ?? ""} ${item.phone_e164 ?? ""}`,
      query?.search,
    );
    return byStatus && bySearch;
  });
}

function normalizeCurrency(raw: string): string {
  return raw.trim().toUpperCase();
}

function nextMockId(prefix: string, source: { length: number }): string {
  return `${prefix}-${String(source.length + 1).padStart(3, "0")}`;
}

function nextMockImageAssetId(): string {
  const seed = `${Date.now().toString(16)}${Math.random().toString(16).slice(2, 14)}`.toLowerCase();
  return seed.replace(/[^0-9a-f]/g, "").padEnd(32, "0").slice(0, 32);
}

function buildTimeline(entityType: string, entityId: string): TimelineEvent[] {
  const base = [
    {
      event_id: `${entityId}-event-001`,
      event_type: "state",
      title: "Состояние обновлено",
      details: "Данные синхронизированы с core API.",
      created_at: "2026-02-22T09:58:00Z",
      request_id: "req-2001",
    },
    {
      event_id: `${entityId}-event-002`,
      event_type: "audit",
      title: "Оператор открыл карточку",
      details: "Просмотр карточки для операционного разбора.",
      created_at: "2026-02-22T09:59:00Z",
      request_id: "req-2002",
    },
  ];

  const key = `${entityType}:${entityId}`;
  const commentLines = commentsByEntity.get(key) ?? [];

  const commentEvents = commentLines.map((text, index) => ({
    event_id: `${entityId}-comment-${index + 1}`,
    event_type: "comment",
    title: "Комментарий",
    details: text,
    created_at: new Date(fixedNow.getTime() + (index + 1) * 60_000).toISOString(),
  }));

  return [...commentEvents.reverse(), ...base];
}

const timelinePreviewCount = 3;

function buildEntityCardPayload(
  entityType: string,
  entityId: string,
  title: string,
  subtitle: string,
  fields: Record<string, string>,
  timeline: TimelineEvent[],
  timelineMode: "preview" | "all",
): EntityCard {
  const displayedTimeline = timelineMode === "all" ? timeline : timeline.slice(0, timelinePreviewCount);
  return {
    entity_type: entityType,
    entity_id: entityId,
    title,
    subtitle,
    fields,
    timeline: displayedTimeline,
    timeline_total: timeline.length,
  };
}

function getConnectivitySummary(lockerStatus: ConnectivityStatus[]): Pick<DashboardSummary, "online_lockers" | "offline_lockers"> {
  const online = lockerStatus.filter((item) => item === "online").length;
  return {
    online_lockers: online,
    offline_lockers: lockerStatus.length - online,
  };
}

function summarizeServiceHealth(items: ServiceHealthItem[]): ServiceHealthResponse["summary"] {
  const totals = {
    up: 0,
    down: 0,
    degraded: 0,
    unknown: 0,
  };

  items.forEach((item) => {
    totals[item.status] += 1;
  });

  const criticalFailures = items.filter((item) => item.is_critical && item.status !== "up").length;

  let overallStatus: ServiceHealthStatus = "up";
  if (criticalFailures > 0 || totals.down > 0) {
    overallStatus = "down";
  } else if (totals.degraded > 0 || totals.unknown > 0) {
    overallStatus = "degraded";
  }

  return {
    overall_status: overallStatus,
    total_services: items.length,
    up_services: totals.up,
    down_services: totals.down,
    degraded_services: totals.degraded,
    unknown_services: totals.unknown,
    critical_failures: criticalFailures,
    updated_at: new Date(fixedNow.getTime() - 10_000).toISOString(),
  };
}

function toEntityCard(entityType: string, entityId: string, timelineMode: "preview" | "all" = "preview"): EntityCard {
  const entityLabel = entityType.toLowerCase();

  if (entityLabel === "cell") {
    const targetCell = cells.find((item) => item.cell_id === entityId);
    const timeline = buildTimeline("cell", entityId);

    if (!targetCell) {
      return buildEntityCardPayload("cell", entityId, "Ячейка не найдена", "Проверьте идентификатор", { cell_id: entityId }, timeline, timelineMode);
    }

    return buildEntityCardPayload(
      "cell",
      entityId,
      `Ячейка ${targetCell.cell_number} / ${targetCell.locker_ref}`,
      "Состояние ячейки и расхождения",
      {
        status: targetCell.status,
        door_state: targetCell.door_state,
        loading_acceptance_status: targetCell.loading_acceptance_status,
        expected_product: targetCell.expected_product?.name ?? "—",
        actual_product: targetCell.actual_product?.name ?? "—",
        updated_at: targetCell.updated_at,
      },
      timeline,
      timelineMode,
    );
  }

  const targetIncident = incidents.find((item) => item.incident_id === entityId);
  if (entityLabel === "incident" && targetIncident) {
    const timeline = buildTimeline("incident", entityId);
    return buildEntityCardPayload(
      "incident",
      entityId,
      `${targetIncident.title}`,
      `Инцидент ${targetIncident.incident_id}`,
      {
        severity: targetIncident.severity,
        status: targetIncident.status,
        locker_ref: targetIncident.locker_ref,
        reason_code: targetIncident.reason_code,
        next_action: targetIncident.next_action,
        sla_due_at: targetIncident.sla_due_at,
      },
      timeline,
      timelineMode,
    );
  }

  const targetOperation = operations.find((item) => item.operation_id === entityId);
  if (entityLabel === "operation" && targetOperation) {
    const timeline = buildTimeline("operation", entityId);
    return buildEntityCardPayload(
      "operation",
      entityId,
      `Операция ${targetOperation.operation_type}`,
      targetOperation.operation_id,
      {
        status: targetOperation.operation_status,
        locker_ref: targetOperation.locker_ref,
        cell_number: targetOperation.cell_number ? String(targetOperation.cell_number) : "—",
        request_id: targetOperation.request_id,
        failure_code: targetOperation.failure_code ?? "—",
      },
      timeline,
      timelineMode,
    );
  }

  const targetPurchase = purchases.find((item) => item.purchase_id === entityId);
  if (entityLabel === "purchase" && targetPurchase) {
    const timeline = buildTimeline("purchase", entityId);
    return buildEntityCardPayload(
      "purchase",
      targetPurchase.purchase_id,
      `Покупка ${targetPurchase.order_ref}`,
      targetPurchase.purchase_id,
      {
        purchase_status: targetPurchase.purchase_status,
        locker_ref: targetPurchase.locker_ref,
        cell_number: String(targetPurchase.cell_number),
        amount_minor: String(targetPurchase.amount_minor),
        currency_code: targetPurchase.currency_code,
        customer_email: targetPurchase.customer_email,
        customer_email_masked: targetPurchase.customer_email.replace(/(^..).+(@.*$)/, "$1***$2"),
        customer_phone: "—",
        has_customer_phone: "no",
        checkout_session_id: targetPurchase.checkout_session_id,
        payment_provider: "sim-provider",
        provider_status: targetPurchase.purchase_status === "paid" ? "succeeded" : targetPurchase.purchase_status,
        provider_payment_id: targetPurchase.checkout_session_id,
        provider_payment_url: `https://storefront.example/checkout/${targetPurchase.checkout_session_id}`,
        checkout_redirected_at: targetPurchase.created_at,
        return_seen_at: targetPurchase.purchase_status === "pending" ? "—" : targetPurchase.updated_at,
        webhook_confirmed_at: targetPurchase.purchase_status === "pending" ? "—" : targetPurchase.updated_at,
        last_provider_event_id: `evt_${targetPurchase.checkout_session_id}`,
        recovery_email_last_sent_at: targetPurchase.updated_at,
        pickup_state: targetPurchase.pickup_state ?? "—",
        pickup_code_last4: targetPurchase.pickup_code_last4 ?? "—",
        pickup_expires_at: targetPurchase.pickup_expires_at ?? "—",
        latest_dispense_status: targetPurchase.pickup_state === "used" ? "completed" : "—",
        latest_dispense_source: targetPurchase.pickup_state === "used" ? "purchase_qr" : "—",
        latest_dispense_completed_at: targetPurchase.pickup_state === "used" ? targetPurchase.updated_at : "—",
        operator_classification:
          targetPurchase.purchase_status === "paid" && targetPurchase.pickup_state === "issued"
            ? "issued_but_not_dispensed"
            : "—",
        public_status_token_last4: "7f4a",
        public_status_url: `https://storefront.example/purchases/public-token-${targetPurchase.checkout_session_id}`,
        reserved_until: targetPurchase.reserved_until,
        created_at: targetPurchase.created_at,
        updated_at: targetPurchase.updated_at,
      },
      timeline,
      timelineMode,
    );
  }

  const targetProduct = products.find((item) => item.product_id === entityId || item.sku === entityId);
  if (entityLabel === "product" && targetProduct) {
    const timeline = buildTimeline("product", targetProduct.product_id);
    return buildEntityCardPayload(
      "product",
      targetProduct.product_id,
      targetProduct.name,
      `SKU ${targetProduct.sku}`,
      {
        sku: targetProduct.sku,
        barcode: targetProduct.barcode ?? "—",
        price_minor: String(targetProduct.price_minor),
        currency_code: targetProduct.currency_code,
        is_active: String(targetProduct.is_active),
        updated_at: targetProduct.updated_at,
      },
      timeline,
      timelineMode,
    );
  }

  const targetCourier = couriers.find((item) => item.courier_id === entityId);
  if (entityLabel === "courier" && targetCourier) {
    const timeline = buildTimeline("courier", targetCourier.courier_id);
    return buildEntityCardPayload(
      "courier",
      targetCourier.courier_id,
      targetCourier.full_name,
      `Курьер ${targetCourier.courier_id}`,
      {
        status: targetCourier.status,
        phone_e164: targetCourier.phone_e164 ?? "—",
        email: targetCourier.email ?? "—",
        updated_at: targetCourier.updated_at,
      },
      timeline,
      timelineMode,
    );
  }

  const timeline = buildTimeline(entityType, entityId);
  return buildEntityCardPayload(
    entityType,
    entityId,
    `Объект ${entityType}`,
    entityId,
    {
      entity_type: entityType,
      entity_id: entityId,
    },
    timeline,
    timelineMode,
  );
}

function updateLockerIncidents(incidentLockerRef: string, newStatus: IncidentStatus): void {
  const locker = lockers.find((item) => item.locker_ref === incidentLockerRef);

  if (!locker) {
    return;
  }

  const active = incidents.filter((item) => item.locker_ref === incidentLockerRef && item.status !== "resolved").length;
  locker.active_incidents_count = newStatus === "resolved" ? Math.max(active - 1, 0) : active;
}

function buildEmptyMockCells(locker: LockerListItem, cellCount: number): CellListItem[] {
  return Array.from({ length: cellCount }, (_, index) => ({
    cell_id: `${locker.locker_id}-cell-${String(index + 1).padStart(2, "0")}`,
    locker_id: locker.locker_id,
    locker_ref: locker.locker_ref,
    cell_number: index + 1,
    status: "empty",
    door_state: "closed",
    loading_acceptance_status: "no",
    updated_at: fixedNow.toISOString(),
  }));
}

export function createMockAdminApi(): AdminApi {
  return {
    async getDashboardSummary(): Promise<DashboardSummaryResponse> {
      await waitLatency();

      const connectivity = getConnectivitySummary(lockers.map((item) => item.connectivity_status));
      return {
        summary: {
          ...connectivity,
          open_cells: cells.filter((item) => item.door_state === "open").length,
          pending_sync_events: syncQueues.reduce((acc, item) => acc + item.pending_events, 0),
          active_incidents: incidents.filter((item) => item.status !== "resolved").length,
          updated_at: fixedNow.toISOString(),
        },
        offline_lockers: lockers.filter((item) => item.connectivity_status === "offline"),
        critical_incidents: incidents.filter((item) => item.severity === "critical" || item.severity === "high"),
      };
    },

    async listServiceHealth(_query?: ServiceHealthQuery): Promise<ServiceHealthResponse> {
      await waitLatency();
      const items = [...serviceHealthItems].sort((left, right) => left.display_name.localeCompare(right.display_name));
      return {
        summary: summarizeServiceHealth(items),
        items,
      };
    },

    async listLockers(query?: LockersQuery): Promise<LockersResponse> {
      await waitLatency();
      const items = filterLockers(query);
      return { items, total: items.length };
    },

    async createLocker(payload: CreateLockerPayload): Promise<CreateLockerResponse> {
      await waitLatency();

      const lockerRef = payload.locker_ref.trim();
      const address = payload.address.trim();
      const hardwareEdgeUrl = normalizeMockHardwareEdgeUrl(payload.hardware_edge_url);
      const cellCount = payload.cell_count ?? 24;
      const lockerId = nextMockId("locker", lockers);
      const nextLocker: LockerListItem = {
        locker_id: lockerId,
        locker_ref: lockerRef,
        address,
        hardware_edge_url: hardwareEdgeUrl,
        connectivity_status: "offline",
        loading_mode: false,
        open_cells_count: 0,
        pending_sync_count: 0,
        active_incidents_count: 0,
        updated_at: fixedNow.toISOString(),
      };

      lockers.push(nextLocker);
      lockerHardwareByRef.set(lockerRef, {
        locker_ref: lockerRef,
        desired: { revision: "mock-admin-web-1", source: "admin_web", updated_at: fixedNow.toISOString(), config: {} },
        applied: { revision: null, source: null, updated_at: null, config: {} },
        apply: { status: "pending", message: "Locker created in mock registry.", discovered_ports: [] },
        conflict: { state: "none", payload: {} },
        runtime: {},
        last_edge_sync_at: null,
        history: [],
      });
      lockerKioskDisplayByRef.set(lockerRef, {
        locker_ref: lockerRef,
        desired_enabled: true,
        service_mode_until: null,
        effective_status: "unknown",
        effective_enabled: false,
        last_command_id: null,
        last_error: null,
        last_heartbeat_at: null,
        updated_at: fixedNow.toISOString(),
        latest_command: null,
      });
      cells.push(...buildEmptyMockCells(nextLocker, cellCount));

      return {
        locker_id: lockerId,
        locker_ref: lockerRef,
        address,
        hardware_edge_url: hardwareEdgeUrl,
        cell_count: cellCount,
        updated_at: fixedNow.toISOString(),
      };
    },

    async updateLocker(lockerRef: string, payload: UpdateLockerPayload): Promise<UpdateLockerResponse> {
      await waitLatency();

      const locker = lockers.find((item) => item.locker_ref === lockerRef);
      if (!locker) {
        throw new Error("Locker not found in mock admin API.");
      }

      if (typeof payload.address === "string") {
        locker.address = payload.address.trim();
      }
      if ("hardware_edge_url" in payload) {
        locker.hardware_edge_url = normalizeMockHardwareEdgeUrl(payload.hardware_edge_url);
      }
      locker.updated_at = fixedNow.toISOString();

      return {
        locker_id: locker.locker_id,
        locker_ref: locker.locker_ref,
        address: locker.address,
        hardware_edge_url: locker.hardware_edge_url ?? null,
        updated_at: locker.updated_at,
      };
    },

    async deleteLocker(lockerRef: string): Promise<DeleteLockerResponse> {
      await waitLatency();

      const lockerIndex = lockers.findIndex((item) => item.locker_ref === lockerRef);
      const locker = lockerIndex >= 0 ? lockers[lockerIndex] : null;
      if (!locker) {
        throw new Error("Locker not found in mock admin API.");
      }

      lockers.splice(lockerIndex, 1);
      lockerHardwareByRef.delete(lockerRef);
      lockerKioskDisplayByRef.delete(lockerRef);

      for (let index = cells.length - 1; index >= 0; index -= 1) {
        if (cells[index]?.locker_ref === lockerRef) {
          cells.splice(index, 1);
        }
      }

      return {
        locker_id: locker.locker_id,
        locker_ref: locker.locker_ref,
        deleted: true,
        updated_at: fixedNow.toISOString(),
      };
    },

    async listLockerCells(lockerRef: string, query?: Omit<CellsQuery, "locker_ref">): Promise<CellsResponse> {
      await waitLatency();
      const items = filterCells({ ...query, locker_ref: lockerRef });
      return { items, total: items.length };
    },

    async listCells(query?: CellsQuery): Promise<CellsResponse> {
      await waitLatency();
      const items = filterCells(query);
      return { items, total: items.length };
    },

    async listOperations(query?: OperationsQuery): Promise<OperationsResponse> {
      await waitLatency();
      const items = filterOperations(query);
      return { items, total: items.length };
    },

    async listPurchases(query?: PurchasesQuery): Promise<PurchasesResponse> {
      await waitLatency();
      const items = filterPurchases(query).sort((a, b) => b.created_at.localeCompare(a.created_at));
      return { items, total: items.length };
    },

    async listIncidents(query?: IncidentsQuery): Promise<IncidentsResponse> {
      await waitLatency();
      const items = filterIncidents(query);
      return { items, total: items.length };
    },

    async listSyncQueues(query?: SyncQueuesQuery): Promise<SyncQueuesResponse> {
      await waitLatency();
      const items = syncQueues.filter((item) => {
        const byLocker = query?.locker_ref ? item.locker_ref === query.locker_ref : true;
        const byRisk = query?.risk_level ? item.risk_level === query.risk_level : true;
        return byLocker && byRisk;
      });
      return { items, total: items.length };
    },

    async listProducts(query?: ProductsQuery): Promise<ProductsResponse> {
      await waitLatency();
      const items = filterProducts(query).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return { items, total: items.length };
    },

    async createProduct(payload: CreateProductPayload): Promise<ProductMutateResponse> {
      await waitLatency();

      const sku = payload.sku.trim();
      const barcode = normalizeEan13OrNull(payload.barcode);
      const name = payload.name.trim();
      const currencyCode = normalizeCurrency(payload.currency_code);

      if (!sku || !name) {
        throw new Error("SKU и имя товара обязательны.");
      }
      if (payload.price_minor < 0) {
        throw new Error("price_minor не может быть отрицательным.");
      }
      if (!/^[A-Z]{3}$/.test(currencyCode)) {
        throw new Error("currency_code должен быть в формате ISO (3 символа).");
      }
      if (payload.barcode !== undefined && payload.barcode !== null && !barcode) {
        throw new Error("Штрихкод должен быть валидным EAN-13.");
      }
      if (products.some((item) => item.sku.toLowerCase() === sku.toLowerCase())) {
        throw new Error("Товар с таким SKU уже существует.");
      }
      if (barcode && products.some((item) => item.barcode === barcode)) {
        throw new Error("Товар с таким штрихкодом уже существует.");
      }

      const now = new Date().toISOString();
      const item: ProductListItem = {
        product_id: nextMockId("product", products),
        sku,
        barcode: barcode ?? undefined,
        name,
        description_text: payload.description_text?.trim() ?? "",
        price_minor: payload.price_minor,
        currency_code: currencyCode,
        image_url: payload.image_url?.trim() || undefined,
        image_crop: payload.image_crop ?? null,
        is_active: payload.is_active ?? true,
        updated_at: now,
      };
      products.unshift(item);

      return {
        product_id: item.product_id,
        updated_at: item.updated_at,
      };
    },

    async uploadProductImage(file: File): Promise<ProductImageUploadResponse> {
      await waitLatency();

      if (!file.type.startsWith("image/")) {
        throw new Error("Можно загружать только изображения.");
      }
      if (file.size <= 0) {
        throw new Error("Файл пустой.");
      }

      const assetId = nextMockImageAssetId();
      const imageUrl = `/media/products/${assetId}`;
      return {
        image_url: imageUrl,
        thumb_url: `${imageUrl}?variant=thumb`,
        large_url: `${imageUrl}?variant=large`,
      };
    },

    async updateProduct(productId: string, payload: UpdateProductPayload): Promise<ProductMutateResponse> {
      await waitLatency();

      const item = products.find((row) => row.product_id === productId);
      if (!item) {
        throw new Error("Товар не найден.");
      }

      if (payload.sku !== undefined) {
        const sku = payload.sku.trim();
        if (!sku) {
          throw new Error("SKU не может быть пустым.");
        }
        const duplicate = products.find(
          (row) => row.product_id !== productId && row.sku.toLowerCase() === sku.toLowerCase(),
        );
        if (duplicate) {
          throw new Error("Товар с таким SKU уже существует.");
        }
        item.sku = sku;
      }

      if (payload.barcode !== undefined) {
        const barcode = normalizeEan13OrNull(payload.barcode);
        if (payload.barcode !== null && payload.barcode !== undefined && payload.barcode.trim().length > 0 && !barcode) {
          throw new Error("Штрихкод должен быть валидным EAN-13.");
        }
        if (barcode) {
          const duplicate = products.find((row) => row.product_id !== productId && row.barcode === barcode);
          if (duplicate) {
            throw new Error("Товар с таким штрихкодом уже существует.");
          }
        }
        item.barcode = barcode ?? undefined;
      }

      if (payload.name !== undefined) {
        const name = payload.name.trim();
        if (!name) {
          throw new Error("Имя товара не может быть пустым.");
        }
        item.name = name;
      }
      if (payload.description_text !== undefined) {
        item.description_text = payload.description_text.trim();
      }
      if (payload.price_minor !== undefined) {
        if (payload.price_minor < 0) {
          throw new Error("price_minor не может быть отрицательным.");
        }
        item.price_minor = payload.price_minor;
      }
      if (payload.currency_code !== undefined) {
        const currencyCode = normalizeCurrency(payload.currency_code);
        if (!/^[A-Z]{3}$/.test(currencyCode)) {
          throw new Error("currency_code должен быть в формате ISO (3 символа).");
        }
        item.currency_code = currencyCode;
      }
      if (payload.image_url !== undefined) {
        item.image_url = payload.image_url.trim() || undefined;
      }
      if (payload.image_crop !== undefined) {
        item.image_crop = payload.image_crop ?? null;
      }
      if (payload.is_active !== undefined) {
        item.is_active = payload.is_active;
      }

      item.updated_at = new Date().toISOString();
      return {
        product_id: item.product_id,
        updated_at: item.updated_at,
      };
    },

    async deleteProduct(productId: string): Promise<ProductMutateResponse> {
      await waitLatency();

      const index = products.findIndex((item) => item.product_id === productId);
      if (index === -1) {
        throw new Error("Товар не найден.");
      }

      const removed = products[index];
      if (!removed) {
        throw new Error("Товар не найден.");
      }
      products.splice(index, 1);
      return {
        product_id: removed.product_id,
        updated_at: new Date().toISOString(),
      };
    },

    async listCouriers(query?: CouriersQuery): Promise<CouriersResponse> {
      await waitLatency();
      const items = filterCouriers(query).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
      return { items, total: items.length };
    },

    async createCourier(payload: CreateCourierPayload): Promise<CourierMutateResponse> {
      await waitLatency();
      const firstName = payload.first_name.trim();
      const lastName = payload.last_name.trim();
      const status: CourierStatus = payload.status ?? "inactive";
      const accessCode = payload.access_code.trim();

      if (!firstName || !lastName) {
        throw new Error("Имя и фамилия курьера обязательны.");
      }
      if (!accessCode) {
        throw new Error("access_code обязателен.");
      }

      const now = new Date().toISOString();
      const courier: CourierListItem = {
        courier_id: nextMockId("courier", couriers),
        first_name: firstName,
        last_name: lastName,
        full_name: `${firstName} ${lastName}`,
        phone_e164: payload.phone_e164?.trim() || undefined,
        email: payload.email?.trim() || undefined,
        status,
        created_at: now,
        updated_at: now,
      };
      couriers.unshift(courier);

      return {
        courier_id: courier.courier_id,
        updated_at: courier.updated_at,
      };
    },

    async updateCourier(courierId: string, payload: UpdateCourierPayload): Promise<CourierMutateResponse> {
      await waitLatency();
      const courier = couriers.find((item) => item.courier_id === courierId);
      if (!courier) {
        throw new Error("Курьер не найден.");
      }

      if (payload.first_name !== undefined) {
        const firstName = payload.first_name.trim();
        if (!firstName) {
          throw new Error("Имя не может быть пустым.");
        }
        courier.first_name = firstName;
      }
      if (payload.last_name !== undefined) {
        const lastName = payload.last_name.trim();
        if (!lastName) {
          throw new Error("Фамилия не может быть пустой.");
        }
        courier.last_name = lastName;
      }
      if (payload.phone_e164 !== undefined) {
        courier.phone_e164 = payload.phone_e164.trim() || undefined;
      }
      if (payload.email !== undefined) {
        courier.email = payload.email.trim() || undefined;
      }
      if (payload.status !== undefined) {
        courier.status = payload.status;
      }
      if (payload.access_code !== undefined && !payload.access_code.trim()) {
        throw new Error("access_code не может быть пустым при обновлении.");
      }

      courier.full_name = `${courier.first_name} ${courier.last_name}`;
      courier.updated_at = new Date().toISOString();
      return {
        courier_id: courier.courier_id,
        updated_at: courier.updated_at,
      };
    },

    async getEntityCard(
      entityType: string,
      id: string,
      query?: { timeline_mode?: "preview" | "all" },
    ): Promise<EntityCardResponse> {
      await waitLatency();
      return { card: toEntityCard(entityType, id, query?.timeline_mode ?? "preview") };
    },

    async getLockerHardwareConfig(lockerRef: string): Promise<LockerHardwareConfigResponse> {
      await waitLatency();
      const current = lockerHardwareByRef.get(lockerRef);
      if (!current) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      return structuredClone(current);
    },

    async validateLockerHardwareConfig(
      lockerRef: string,
      payload: UpdateLockerHardwareConfigPayload,
    ): Promise<HardwareConfigValidationResponse> {
      await waitLatency();
      if (!lockerHardwareByRef.has(lockerRef)) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      const result = validateMockHardwareConfig(payload.config);
      if (!result.valid) {
        throw new Error(result.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
      }
      return result;
    },

    async updateLockerHardwareConfig(
      lockerRef: string,
      payload: UpdateLockerHardwareConfigPayload,
    ): Promise<LockerHardwareConfigResponse> {
      await waitLatency();
      const current = lockerHardwareByRef.get(lockerRef);
      if (!current) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      const validation = validateMockHardwareConfig(payload.config);
      if (!validation.valid) {
        throw new Error(validation.issues.map((issue) => `${issue.path}: ${issue.message}`).join("; "));
      }
      const updatedAt = new Date().toISOString();
      const historyEntry: HardwareHistoryItem = {
        history_id: `mock-history-${Date.now()}`,
        entry_type: "desired",
        revision: `mock-admin-web-${Date.now()}`,
        source: payload.source ?? "admin_web",
        payload: {
          desired: structuredClone(validation.normalized_config),
        },
        created_at: updatedAt,
      };
      const next: LockerHardwareConfigResponse = {
        ...current,
        desired: {
          revision: `mock-admin-web-${Date.now()}`,
          source: payload.source ?? "admin_web",
          updated_at: updatedAt,
          config: structuredClone(validation.normalized_config),
        },
        conflict: {
          state: "none",
          payload: {},
        },
        history: [historyEntry, ...current.history].slice(0, 10),
      };
      lockerHardwareByRef.set(lockerRef, next);
      return structuredClone(next);
    },

    async refreshLockerHardwareFromEdge(lockerRef: string): Promise<LockerHardwareConfigResponse> {
      await waitLatency();
      const current = lockerHardwareByRef.get(lockerRef);
      if (!current) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      const updatedAt = new Date().toISOString();
      const next: LockerHardwareConfigResponse = {
        ...current,
        runtime: {
          desired: {
            revision: current.desired.revision,
            source: current.desired.source,
            config: structuredClone(current.desired.config),
          },
          applied: {
            revision: current.applied.revision,
            source: current.applied.source,
            config: structuredClone(current.applied.config),
          },
        },
        last_edge_sync_at: updatedAt,
      };
      lockerHardwareByRef.set(lockerRef, next);
      return structuredClone(next);
    },

    async applyLockerHardwareConfig(lockerRef: string): Promise<LockerHardwareConfigResponse> {
      await waitLatency();
      const current = lockerHardwareByRef.get(lockerRef);
      if (!current) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      const updatedAt = new Date().toISOString();
      const next: LockerHardwareConfigResponse = {
        ...current,
        applied: {
          revision: `mock-edge-applied-${Date.now()}`,
          source: "edge",
          updated_at: updatedAt,
          config: structuredClone(current.desired.config),
        },
        runtime: {
          desired: {
            revision: current.desired.revision,
            source: current.desired.source,
            config: structuredClone(current.desired.config),
          },
        },
        apply: {
          status: "applied",
          message: "Mock apply completed.",
          discovered_ports: current.apply.discovered_ports,
        },
        last_edge_sync_at: updatedAt,
        history: [
          {
            history_id: `mock-apply-${Date.now()}`,
            entry_type: "edge_sync" as const,
            revision: `mock-edge-applied-${Date.now()}`,
            source: "admin_apply",
            payload: { locker_ref: lockerRef, applied_from: "admin_web" },
            created_at: updatedAt,
          },
          ...current.history,
        ].slice(0, 10),
      };
      lockerHardwareByRef.set(lockerRef, next);
      return structuredClone(next);
    },

    async resolveLockerHardwareConflict(
      lockerRef: string,
      _payload: ResolveLockerHardwareConflictPayload,
    ): Promise<LockerHardwareConfigResponse> {
      await waitLatency();
      const current = lockerHardwareByRef.get(lockerRef);
      if (!current) {
        throw new Error("Конфигурация оборудования не найдена.");
      }
      const next: LockerHardwareConfigResponse = {
        ...current,
        conflict: {
          state: "none",
          payload: {},
        },
      };
      lockerHardwareByRef.set(lockerRef, next);
      return structuredClone(next);
    },

    async getLockerKioskDisplay(lockerRef: string): Promise<LockerKioskDisplayResponse> {
      await waitLatency();
      const current = lockerKioskDisplayByRef.get(lockerRef);
      if (!current) {
        throw new Error("Статус дисплея киоска не найден.");
      }
      return structuredClone(current);
    },

    async createLockerKioskDisplayCommand(
      lockerRef: string,
      payload: CreateLockerKioskDisplayCommandPayload,
    ): Promise<LockerKioskDisplayCommandResponse> {
      await waitLatency();
      const current = lockerKioskDisplayByRef.get(lockerRef);
      if (!current) {
        throw new Error("Статус дисплея киоска не найден.");
      }
      const commandId = `mock-kiosk-${Date.now()}`;
      const now = new Date().toISOString();
      const command = {
        command_id: commandId,
        action: payload.action,
        status: "queued" as const,
        actor_id: "mock-admin",
        service_mode_until: payload.service_mode_until ?? null,
        requested_at: now,
        acked_at: null,
        completed_at: null,
        expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        result_payload: {},
      };
      lockerKioskDisplayByRef.set(lockerRef, {
        ...current,
        desired_enabled: payload.action === "disable" ? false : true,
        service_mode_until: payload.action === "disable" ? payload.service_mode_until ?? null : null,
        last_command_id: commandId,
        updated_at: now,
        latest_command: command,
      });
      return {
        locker_ref: lockerRef,
        command,
        idempotent_replay: false,
      };
    },

    async updateLockerEngineerPassword(
      lockerRef: string,
      payload: UpdateLockerEngineerPasswordPayload,
    ): Promise<LockerEngineerPasswordUpdateResponse> {
      await waitLatency();
      if (!lockerHardwareByRef.has(lockerRef)) {
        throw new Error("Постамат не найден.");
      }
      if (!payload.new_password.trim() || payload.new_password.trim().length < 8) {
        throw new Error("Новый пароль инженера должен содержать не менее 8 символов.");
      }
      return {
        locker_ref: lockerRef,
        changed: true,
        operation_id: `engineer-password-${Date.now()}`,
        updated_at: new Date().toISOString(),
      };
    },

    async deployLockerEdge(
      lockerRef: string,
      payload: LockerEdgeDeployPayload,
    ): Promise<LockerEdgeDeployResponse> {
      await waitLatency();
      if (!lockers.some((item) => item.locker_ref === lockerRef)) {
        throw new Error("Постамат не найден.");
      }
      if (!payload.ssh_host.trim() || !payload.ssh_user.trim() || !payload.ssh_password.trim()) {
        throw new Error("Укажите SSH host, логин и пароль Orange Pi.");
      }
      const now = new Date().toISOString();
      return {
        locker_ref: lockerRef,
        operation: payload.operation,
        ssh_host: payload.ssh_host.trim(),
        ssh_port: payload.ssh_port ?? 22,
        ssh_user: payload.ssh_user.trim(),
        status: "succeeded",
        exit_code: 0,
        message: "Mock deploy completed successfully.",
        stdout_tail: "orange deploy verification passed",
        stderr_tail: "",
        started_at: now,
        completed_at: now,
      };
    },

    async createEdgeDeploySession(
      payload: CreateEdgeDeploySessionPayload,
    ): Promise<EdgeDeploySessionResponse> {
      await waitLatency();
      const locker = lockers.find((item) => item.locker_ref === payload.locker_ref);
      if (!locker) {
        throw new Error("Постамат не найден.");
      }
      const session: EdgeDeploySessionResponse = {
        session_id: `edge-session-${Date.now()}`,
        locker_ref: payload.locker_ref,
        operation: payload.operation,
        ssh_host: payload.ssh_host.trim(),
        ssh_port: payload.ssh_port ?? 22,
        ssh_user: payload.ssh_user.trim(),
        status: "running",
        phase: payload.operation === "uninstall" ? "enable_service" : "deploy",
        message:
          payload.operation === "uninstall"
            ? "Mock uninstall session started."
            : "Mock deploy session started.",
        terminal_token: `terminal-token-${Date.now()}`,
        terminal_buffer:
          payload.operation === "uninstall"
            ? "[[EDGE_STAGE:prepare]]\nPreparing uninstall...\n[[EDGE_STAGE:remote_install]]\nRemoving Edge runtime...\n"
            : "[[EDGE_STAGE:prepare]]\nPreparing deploy...\n[[EDGE_STAGE:build]]\nBuilding single-binary...\n[[EDGE_STAGE:upload]]\nUploading release...\n",
        started_at: new Date().toISOString(),
        completed_at: null,
        exit_code: null,
        can_open_shell: false,
        shell_active: false,
        error: null,
        warning: null,
        verified_build: null,
        verified_at: null,
        runtime_cleaned: false,
      };
      edgeDeploySessions.set(session.session_id, session);
      return session;
    },

    async precheckEdgeDeploy(
      payload: EdgeDeployPrecheckPayload,
    ): Promise<EdgeDeployPrecheckResponse> {
      await waitLatency();
      const locker = lockers.find((item) => item.locker_ref === payload.locker_ref);
      if (!locker) {
        throw new Error("Постамат не найден.");
      }
      return {
        locker_ref: payload.locker_ref,
        ssh_host: payload.ssh_host.trim(),
        ssh_port: payload.ssh_port ?? 22,
        ssh_user: payload.ssh_user.trim(),
        status: "ok",
        message: "Mock SSH precheck passed.",
        log_tail:
          "[[EDGE_PRECHECK:remote_shell]]\n[[EDGE_PRECHECK:remote_systemd]]\n[[EDGE_PRECHECK:remote_write_access]]\n[[EDGE_PRECHECK:remote_kiosk_runtime]]\nprecheck completed successfully\n",
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
        checks: [
          {
            key: "tcp_connect",
            label: "TCP connect",
            status: "ok",
            message: "SSH-порт устройства принял подключение.",
          },
          {
            key: "ssh_auth",
            label: "SSH auth",
            status: "ok",
            message: "Orange Pi принял логин и пароль.",
          },
          {
            key: "remote_kiosk_runtime",
            label: "Kiosk runtime",
            status: "ok",
            message: "На Orange Pi есть готовый kiosk runtime или apt-get сможет установить его во время deploy.",
          },
        ],
        error: null,
      };
    },

    async downloadEdgeOfflinePackage(
      payload: EdgeOfflinePackagePayload,
    ): Promise<DownloadedAdminFile> {
      await waitLatency();
      const locker = lockers.find((item) => item.locker_ref === payload.locker_ref);
      if (!locker) {
        throw new Error("Постамат не найден.");
      }
      const fileName = `postamat-edge-offline-${payload.locker_ref}.zip`;
      const blob = new Blob(
        [
          JSON.stringify(
            {
              locker_ref: payload.locker_ref,
              generated_at: new Date().toISOString(),
              package_type: "offline-install",
            },
            null,
            2,
          ),
        ],
        { type: "application/zip" },
      );
      return {
        blob,
        file_name: fileName,
        headers: new Headers({
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="${fileName}"`,
          "X-Postamat-Locker-Ref": payload.locker_ref,
        }),
      };
    },

    async getEdgeDeploySession(sessionId: string): Promise<EdgeDeploySessionResponse> {
      await waitLatency();
      const currentSession = edgeDeploySessions.get(sessionId);
      if (!currentSession) {
        throw new Error("Сессия deploy не найдена.");
      }
      return currentSession;
    },

    async terminateEdgeDeploySession(sessionId: string): Promise<EdgeDeploySessionResponse> {
      await waitLatency();
      const currentSession = edgeDeploySessions.get(sessionId);
      if (!currentSession) {
        throw new Error("Сессия deploy не найдена.");
      }
      const nextSession: EdgeDeploySessionResponse = {
        ...currentSession,
        status: "cancelled",
        message: "Mock deploy session cancelled.",
        completed_at: new Date().toISOString(),
        error: {
          code: "ADM-EDGE-DEPLOY-CANCELLED-499",
          title: "Сессия остановлена",
          message: "Операция deploy была остановлена вручную.",
          next_action: "Запустите deploy повторно, если это всё ещё нужно.",
          details: {},
        },
        warning: null,
      };
      edgeDeploySessions.set(sessionId, nextSession);
      return nextSession;
    },

    async openEdgeDeployShell(sessionId: string): Promise<EdgeDeploySessionResponse> {
      await waitLatency();
      const currentSession = edgeDeploySessions.get(sessionId);
      if (!currentSession) {
        throw new Error("Сессия deploy не найдена.");
      }
      const nextSession: EdgeDeploySessionResponse = {
        ...currentSession,
        status: "running",
        phase: "shell",
        message: "Mock temporary shell opened.",
        shell_active: true,
        can_open_shell: false,
        error: null,
      };
      edgeDeploySessions.set(sessionId, nextSession);
      return nextSession;
    },

    async updateCellExpectedProduct(
      cellId: string,
      payload: UpdateCellExpectedProductPayload,
    ): Promise<CellExpectedProductMutateResponse> {
      await waitLatency();

      const target = cells.find((item) => item.cell_id === cellId);
      if (!target) {
        throw new Error("Ячейка не найдена.");
      }

      const nextProductId = payload.product_id;
      if (nextProductId) {
        const product = products.find((item) => item.product_id === nextProductId && item.is_active);
        if (!product) {
          throw new Error("Товар не найден или не активен.");
        }

        target.expected_product = {
          product_id: product.product_id,
          sku: product.sku,
          name: product.name,
        };
      } else {
        delete target.expected_product;
      }

      target.updated_at = new Date().toISOString();
      return {
        cell_id: target.cell_id,
        expected_product_id: nextProductId,
        updated_at: target.updated_at,
      };
    },

    async updateCellLoadingAcceptance(
      cellId: string,
      payload: UpdateCellLoadingAcceptancePayload,
    ): Promise<CellLoadingAcceptanceMutateResponse> {
      await waitLatency();

      const target = cells.find((item) => item.cell_id === cellId);
      if (!target) {
        throw new Error("Ячейка не найдена.");
      }

      const nextStatus = payload.loading_acceptance_status as LoadingAcceptanceStatus;
      target.loading_acceptance_status = nextStatus;
      target.updated_at = new Date().toISOString();

      return {
        cell_id: target.cell_id,
        loading_acceptance_status: nextStatus,
        updated_at: target.updated_at,
      };
    },

    async manualOpenCell(cellId: string): Promise<ManualOpenCellResponse> {
      await waitLatency();
      const target = cells.find((item) => item.cell_id === cellId);
      if (target) {
        target.door_state = "open";
      }

      return {
        operation_id: `manual-open-${cellId}`,
        status: "accepted",
      };
    },

    async ackIncident(incidentId: string, note: string): Promise<AckIncidentResponse> {
      await waitLatency();
      const target = incidents.find((item) => item.incident_id === incidentId);
      if (!target) {
        return {
          incident_id: incidentId,
          status: "acknowledged",
        };
      }

      target.status = "acknowledged";
      commentsByEntity.set(`incident:${incidentId}`, [...(commentsByEntity.get(`incident:${incidentId}`) ?? []), `ACK: ${note}`]);
      updateLockerIncidents(target.locker_ref, target.status);
      return {
        incident_id: incidentId,
        status: target.status,
      };
    },

    async addComment(payload: CreateCommentPayload): Promise<CommentCreateResponse> {
      await waitLatency();
      const key = `${payload.entity_type}:${payload.entity_id}`;
      const comments = commentsByEntity.get(key) ?? [];
      commentsByEntity.set(key, [...comments, payload.comment_text]);

      return {
        comment_id: `comment-${comments.length + 1}`,
        created_at: new Date(fixedNow.getTime() + comments.length * 30_000).toISOString(),
      };
    },
  };
}
