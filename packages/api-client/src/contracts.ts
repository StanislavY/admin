export type UserRole = "operator" | "admin";

export interface ApiMeta {
  request_id: string;
  timestamp: string;
}

export interface ApiError {
  code: string;
  title: string;
  message: string;
  next_action: string;
}

export interface ApiEnvelope<TData> {
  success: boolean;
  data: TData;
  meta: ApiMeta;
  error?: ApiError;
}

export type ConnectivityStatus = "online" | "offline";
export type CellStatus = "empty" | "ready" | "reserved" | "dispensed" | "mismatch" | "blocked";
export type DoorState = "open" | "closed";
export type LoadingAcceptanceStatus = "no" | "yes" | "on_check";
export type CourierStatus = "active" | "inactive" | "disabled";
export type OperationType = "dispense" | "loading" | "sync";
export type OperationStatus = "in_progress" | "confirmed" | "rejected" | "failed" | "offline_pending_sync" | "syncing";
export type PurchaseStatus = "pending" | "paid" | "cancelled" | "failed" | "expired" | "refunded";
export type PickupState = "issued" | "used" | "expired" | "revoked";
export type IncidentSeverity = "low" | "medium" | "high" | "critical";
export type IncidentStatus = "new" | "acknowledged" | "in_progress" | "resolved";
export type ServiceHealthStatus = "up" | "down" | "degraded" | "unknown";
export type ServiceHealthCheckType = "http" | "postgres" | "redis" | "tcp";

export interface DashboardSummary {
  online_lockers: number;
  offline_lockers: number;
  open_cells: number;
  pending_sync_events: number;
  active_incidents: number;
  updated_at: string;
}

export interface LockerListItem {
  locker_id: string;
  locker_ref: string;
  address: string;
  hardware_edge_url?: string | null;
  connectivity_status: ConnectivityStatus;
  loading_mode: boolean;
  open_cells_count: number;
  pending_sync_count: number;
  active_incidents_count: number;
  updated_at: string;
}

export interface CreateLockerPayload {
  locker_ref: string;
  address: string;
  hardware_edge_url?: string | null;
  cell_count?: number;
}

export interface CreateLockerResponse {
  locker_id: string;
  locker_ref: string;
  address: string;
  hardware_edge_url?: string | null;
  cell_count: number;
  edge_connection?: {
    status: "connected" | "failed" | "skipped";
    message: string;
    next_action?: string | null;
  } | null;
  updated_at: string;
}

export interface UpdateLockerPayload {
  address?: string | null;
  hardware_edge_url?: string | null;
}

export interface UpdateLockerResponse {
  locker_id: string;
  locker_ref: string;
  address: string;
  hardware_edge_url?: string | null;
  updated_at: string;
}

export interface DeleteLockerResponse {
  locker_id: string;
  locker_ref: string;
  deleted: boolean;
  updated_at: string;
}

export interface HardwareConfigRevision {
  revision?: string | null;
  source?: string | null;
  updated_at?: string | null;
  config: Record<string, unknown>;
}

export interface HardwareApplyState {
  status: "pending" | "applied" | "failed";
  message?: string | null;
  discovered_ports: Array<Record<string, unknown>>;
}

export interface HardwareConflictState {
  state: "none" | "diverged" | "conflict";
  payload: Record<string, unknown>;
}

export interface HardwareHistoryItem {
  history_id: string;
  entry_type: "desired" | "edge_sync" | "conflict_resolution";
  revision?: string | null;
  source?: string | null;
  payload: Record<string, unknown>;
  created_at?: string | null;
}

export interface LockerHardwareConfigResponse {
  locker_ref: string;
  desired: HardwareConfigRevision;
  applied: HardwareConfigRevision;
  apply: HardwareApplyState;
  conflict: HardwareConflictState;
  runtime: Record<string, unknown>;
  last_edge_sync_at?: string | null;
  history: HardwareHistoryItem[];
}

export interface HardwareConfigValidationIssue {
  path: string;
  code: string;
  message: string;
}

export interface HardwareConfigValidationResponse {
  valid: boolean;
  normalized_config: Record<string, unknown>;
  issues: HardwareConfigValidationIssue[];
}

export interface UpdateLockerHardwareConfigPayload {
  config: Record<string, unknown>;
  source?: string;
}

export interface ResolveLockerHardwareConflictPayload {
  strategy: "accept_core" | "accept_edge_local";
}

export type LockerKioskDisplayAction = "enable" | "disable" | "restart";
export type LockerKioskDisplayStatus = "unknown" | "running" | "inactive" | "failed" | "activating" | "deactivating";
export type LockerKioskDisplayCommandStatus = "queued" | "acked" | "succeeded" | "failed" | "expired";

export interface LockerKioskDisplayCommand {
  command_id: string;
  action: LockerKioskDisplayAction;
  status: LockerKioskDisplayCommandStatus;
  actor_id?: string | null;
  service_mode_until?: string | null;
  requested_at?: string | null;
  acked_at?: string | null;
  completed_at?: string | null;
  expires_at?: string | null;
  result_payload?: Record<string, unknown>;
}

export interface LockerKioskDisplayResponse {
  locker_ref: string;
  desired_enabled: boolean;
  service_mode_until?: string | null;
  effective_status: LockerKioskDisplayStatus;
  effective_enabled: boolean;
  last_command_id?: string | null;
  last_error?: string | null;
  last_heartbeat_at?: string | null;
  updated_at?: string | null;
  latest_command?: LockerKioskDisplayCommand | null;
}

export interface CreateLockerKioskDisplayCommandPayload {
  action: LockerKioskDisplayAction;
  service_mode_until?: string | null;
}

export interface LockerKioskDisplayCommandResponse {
  locker_ref: string;
  command: LockerKioskDisplayCommand;
  idempotent_replay: boolean;
}

export interface UpdateLockerEngineerPasswordPayload {
  new_password: string;
}

export interface LockerEngineerPasswordUpdateResponse {
  locker_ref: string;
  changed: boolean;
  operation_id: string;
  updated_at: string;
}

export interface DownloadedAdminFile {
  blob: Blob;
  file_name: string | null;
  headers: Headers;
}

export type LockerEdgeDeployOperation = "deploy" | "uninstall";
export type LockerEdgeDeployStatus = "succeeded" | "failed";
export type EdgeDeploySessionStatus = "pending" | "running" | "succeeded" | "failed" | "cancelled";
export type EdgeDeploySessionPhase = "validate" | "connect" | "deploy" | "enable_service" | "health_check" | "shell" | "complete";

export interface LockerEdgeDeployPayload {
  operation: LockerEdgeDeployOperation;
  ssh_host: string;
  ssh_port?: number;
  ssh_user: string;
  ssh_password: string;
}

export interface LockerEdgeDeployResponse {
  locker_ref: string;
  operation: LockerEdgeDeployOperation;
  ssh_host: string;
  ssh_port: number;
  ssh_user: string;
  status: LockerEdgeDeployStatus;
  exit_code?: number | null;
  message: string;
  stdout_tail: string;
  stderr_tail: string;
  started_at: string;
  completed_at: string;
}

export interface EdgeDeploySessionError {
  code: string;
  title: string;
  message: string;
  next_action: string;
  details: Record<string, unknown>;
}

export interface EdgeDeployVerifiedBuild {
  version_label: string;
  git_commit: string;
  build_time: string;
  ui_embedded: boolean;
}

export type EdgeDeployPrecheckStatus = "ok" | "failed";
export type EdgeDeployPrecheckCheckStatus = "pending" | "ok" | "failed";

export interface EdgeDeployPrecheckCheck {
  key: string;
  label: string;
  status: EdgeDeployPrecheckCheckStatus;
  message: string;
}

export interface EdgeDeployPrecheckPayload {
  locker_ref: string;
  ssh_host: string;
  ssh_port?: number;
  ssh_user: string;
  ssh_password: string;
}

export interface EdgeDeployPrecheckResponse {
  locker_ref: string;
  ssh_host: string;
  ssh_port: number;
  ssh_user: string;
  status: EdgeDeployPrecheckStatus;
  message: string;
  log_tail: string;
  started_at: string;
  completed_at: string;
  checks: EdgeDeployPrecheckCheck[];
  error?: EdgeDeploySessionError | null;
}

export interface CreateEdgeDeploySessionPayload {
  locker_ref: string;
  operation: LockerEdgeDeployOperation;
  ssh_host: string;
  ssh_port?: number;
  ssh_user: string;
  ssh_password: string;
}

export interface EdgeOfflinePackagePayload {
  locker_ref: string;
}

export interface EdgeDeploySessionResponse {
  session_id: string;
  locker_ref: string;
  operation: LockerEdgeDeployOperation;
  ssh_host: string;
  ssh_port: number;
  ssh_user: string;
  status: EdgeDeploySessionStatus;
  phase: EdgeDeploySessionPhase;
  message: string;
  terminal_token: string;
  terminal_buffer: string;
  started_at: string;
  completed_at?: string | null;
  exit_code?: number | null;
  can_open_shell: boolean;
  shell_active: boolean;
  error?: EdgeDeploySessionError | null;
  warning?: EdgeDeploySessionError | null;
  verified_build?: EdgeDeployVerifiedBuild | null;
  verified_at?: string | null;
  runtime_cleaned?: boolean;
}

export interface ProductRef {
  product_id: string;
  sku: string;
  name: string;
}

export interface CellListItem {
  cell_id: string;
  locker_id: string;
  locker_ref: string;
  cell_number: number;
  status: CellStatus;
  door_state: DoorState;
  loading_acceptance_status: LoadingAcceptanceStatus;
  expected_product?: ProductRef;
  actual_product?: ProductRef;
  updated_at: string;
}

export interface OperationListItem {
  operation_id: string;
  operation_type: OperationType;
  operation_status: OperationStatus;
  event_type?: string;
  details?: string;
  purchase_id?: string;
  locker_ref: string;
  cell_number?: number;
  request_id: string;
  failure_code?: string;
  started_at: string;
  completed_at?: string;
}

export interface PurchaseListItem {
  purchase_id: string;
  order_ref: string;
  purchase_status: PurchaseStatus;
  locker_ref: string;
  cell_number: number;
  amount_minor: number;
  currency_code: string;
  customer_email: string;
  checkout_session_id: string;
  pickup_state?: PickupState;
  pickup_code_last4?: string;
  pickup_expires_at?: string;
  reserved_until: string;
  created_at: string;
  updated_at: string;
}

export interface IncidentListItem {
  incident_id: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  locker_ref: string;
  source_service?: string;
  source_component?: string;
  title: string;
  reason_code: string;
  message?: string;
  next_action: string;
  opened_at: string;
  sla_due_at: string;
  request_id?: string;
  operation_id?: string;
}

export interface SyncQueueItem {
  locker_id: string;
  locker_ref: string;
  pending_events: number;
  oldest_pending_at?: string;
  risk_level: "ok" | "warning" | "critical";
}

export interface ProductListItem {
  product_id: string;
  sku: string;
  barcode?: string;
  name: string;
  description_text: string;
  price_minor: number;
  currency_code: string;
  image_url?: string;
  image_crop?: ProductImageCrop | null;
  is_active: boolean;
  updated_at: string;
}

export interface CourierListItem {
  courier_id: string;
  first_name: string;
  last_name: string;
  full_name: string;
  phone_e164?: string;
  email?: string;
  status: CourierStatus;
  created_at: string;
  updated_at: string;
}

export interface TimelineFieldChange {
  field: string;
  old_value: string | null;
  new_value: string | null;
}

export interface TimelineEvent {
  event_id: string;
  event_type: string;
  title: string;
  details: string;
  created_at: string;
  actor_id?: string;
  field_changes?: TimelineFieldChange[];
  request_id?: string;
  operation_id?: string;
}

export type EntityTimelineMode = "preview" | "all";

export interface EntityCardQuery {
  timeline_mode?: EntityTimelineMode;
}

export interface EntityCard {
  entity_type: string;
  entity_id: string;
  title: string;
  subtitle: string;
  fields: Record<string, string>;
  timeline: TimelineEvent[];
  timeline_total: number;
}

export interface DashboardSummaryResponse {
  summary: DashboardSummary;
  offline_lockers: LockerListItem[];
  critical_incidents: IncidentListItem[];
}

export interface ServiceHealthSummary {
  overall_status: ServiceHealthStatus;
  total_services: number;
  up_services: number;
  down_services: number;
  degraded_services: number;
  unknown_services: number;
  critical_failures: number;
  updated_at: string;
}

export interface ServiceHealthItem {
  monitor_id: string;
  service_key: string;
  display_name: string;
  group_name: string;
  check_type: ServiceHealthCheckType;
  target: string;
  enabled: boolean;
  is_critical: boolean;
  interval_seconds: number;
  timeout_ms: number;
  status: ServiceHealthStatus;
  latency_ms?: number;
  checked_at: string;
  last_success_at?: string;
  failure_reason?: string;
  locker_ref?: string;
  locker_address?: string;
  locker_component?: string;
}

export interface EdgeLockerHealthSummary {
  overall_status: ServiceHealthStatus;
  total_lockers: number;
  up_lockers: number;
  down_lockers: number;
  degraded_lockers: number;
  unknown_lockers: number;
  critical_lockers: number;
  updated_at: string;
}

export interface EdgeLockerHealthItem {
  locker_id: string;
  locker_ref: string;
  address: string;
  connectivity_status: ConnectivityStatus;
  status: ServiceHealthStatus;
  risk_level: "ok" | "warning" | "critical";
  heartbeat_at?: string;
  heartbeat_age_seconds?: number;
  edge_agent_status: ServiceHealthStatus;
  edge_ui_status: ServiceHealthStatus;
  pending_sync_count: number;
  last_sync_at?: string;
  last_sync_age_seconds?: number;
  controller_latency_ms?: number;
  controller_error_count: number;
  controller_last_error?: string;
  failure_reason?: string;
}

export interface EdgeLockerHealthPayload {
  summary: EdgeLockerHealthSummary;
  items: EdgeLockerHealthItem[];
  schema_available?: boolean;
}

export interface ServiceHealthResponse {
  summary: ServiceHealthSummary;
  items: ServiceHealthItem[];
  edge_lockers?: EdgeLockerHealthPayload;
}

export interface LockersResponse {
  items: LockerListItem[];
  total: number;
}

export interface CellsResponse {
  items: CellListItem[];
  total: number;
}

export interface OperationsResponse {
  items: OperationListItem[];
  total: number;
}

export interface PurchasesResponse {
  items: PurchaseListItem[];
  total: number;
}

export interface IncidentsResponse {
  items: IncidentListItem[];
  total: number;
}

export interface SyncQueuesResponse {
  items: SyncQueueItem[];
  total: number;
}

export interface ProductsResponse {
  items: ProductListItem[];
  total: number;
}

export interface CouriersResponse {
  items: CourierListItem[];
  total: number;
}

export interface EntityCardResponse {
  card: EntityCard;
}

export interface ManualOpenCellResponse {
  operation_id: string;
  status: "accepted" | "already_processed";
}

export interface CellExpectedProductMutateResponse {
  cell_id: string;
  expected_product_id: string | null;
  updated_at: string;
}

export interface CellLoadingAcceptanceMutateResponse {
  cell_id: string;
  loading_acceptance_status: LoadingAcceptanceStatus;
  updated_at: string;
}

export interface AckIncidentResponse {
  incident_id: string;
  status: IncidentStatus;
}

export interface CommentCreateResponse {
  comment_id: string;
  created_at: string;
}

export interface ProductMutateResponse {
  product_id: string;
  updated_at: string;
}

export interface ProductImageUploadResponse {
  image_url: string;
  thumb_url: string;
  large_url: string;
}

export interface ProductImageCrop {
  x: number;
  y: number;
  width: number;
  height: number;
  aspect_ratio: number;
}

export interface CourierMutateResponse {
  courier_id: string;
  updated_at: string;
}

export interface LockersQuery {
  connectivity_status?: ConnectivityStatus;
  search?: string;
}

export interface ServiceHealthQuery {
  refresh?: boolean;
}

export interface CellsQuery {
  locker_ref?: string;
  status?: CellStatus;
  door_state?: DoorState;
  loading_acceptance_status?: LoadingAcceptanceStatus;
  search?: string;
}

export interface OperationsQuery {
  operation_type?: OperationType;
  operation_status?: OperationStatus;
  event_type?: string;
  locker_ref?: string;
  request_id?: string;
  operation_id?: string;
}

export interface PurchasesQuery {
  purchase_status?: PurchaseStatus;
  locker_ref?: string;
  pickup_state?: PickupState;
  request_id?: string;
  operation_id?: string;
  search?: string;
}

export interface IncidentsQuery {
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  exclude_resolved?: boolean;
  locker_ref?: string;
  source_service?: string;
  exclude_source_service?: string;
  source_component?: string;
  request_id?: string;
  operation_id?: string;
  search?: string;
}

export interface SyncQueuesQuery {
  locker_ref?: string;
  risk_level?: "ok" | "warning" | "critical";
}

export interface ProductsQuery {
  search?: string;
  is_active?: boolean;
}

export interface CouriersQuery {
  search?: string;
  status?: CourierStatus;
}

export interface CreateCommentPayload {
  entity_type: string;
  entity_id: string;
  comment_text: string;
}

export interface CreateProductPayload {
  sku: string;
  barcode?: string;
  name: string;
  description_text?: string;
  price_minor: number;
  currency_code: string;
  image_url?: string;
  image_crop?: ProductImageCrop | null;
  is_active?: boolean;
}

export interface UpdateProductPayload {
  sku?: string;
  barcode?: string | null;
  name?: string;
  description_text?: string;
  price_minor?: number;
  currency_code?: string;
  image_url?: string;
  image_crop?: ProductImageCrop | null;
  is_active?: boolean;
}

export interface UpdateCellExpectedProductPayload {
  product_id: string | null;
}

export interface UpdateCellLoadingAcceptancePayload {
  loading_acceptance_status: LoadingAcceptanceStatus;
}

export interface CreateCourierPayload {
  first_name: string;
  last_name: string;
  phone_e164?: string;
  email?: string;
  status?: CourierStatus;
  access_code: string;
}

export interface UpdateCourierPayload {
  first_name?: string;
  last_name?: string;
  phone_e164?: string;
  email?: string;
  status?: CourierStatus;
  access_code?: string;
}
