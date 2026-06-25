import type {
  CellStatus,
  ConnectivityStatus,
  CourierStatus,
  DoorState,
  IncidentSeverity,
  IncidentStatus,
  LoadingAcceptanceStatus,
  OperationStatus,
  OperationType,
  ServiceHealthCheckType,
  ServiceHealthStatus,
} from "@postamat/api-client";

const connectivityLabels: Record<ConnectivityStatus, string> = {
  online: "Онлайн",
  offline: "Оффлайн",
};

const cellStatusLabels: Record<CellStatus, string> = {
  empty: "Пустая",
  ready: "Готова",
  reserved: "Зарезервирована",
  dispensed: "Выдана",
  mismatch: "Несовпадение",
  blocked: "Заблокирована",
};

const doorStateLabels: Record<DoorState, string> = {
  open: "Открыта",
  closed: "Закрыта",
};

const loadingAcceptanceStatusLabels: Record<LoadingAcceptanceStatus, string> = {
  no: "Нет",
  yes: "Да",
  on_check: "На проверке",
};

const courierStatusLabels: Record<CourierStatus, string> = {
  active: "Активен",
  inactive: "Неактивен",
  disabled: "Отключен",
};

const operationTypeLabels: Record<OperationType, string> = {
  dispense: "Выдача",
  loading: "Загрузка",
  sync: "Синхронизация",
};

const operationStatusLabels: Record<OperationStatus, string> = {
  in_progress: "В процессе",
  confirmed: "Подтверждена",
  rejected: "Отклонена",
  failed: "Ошибка",
  offline_pending_sync: "Офлайн, ожидает синхронизации",
  syncing: "Синхронизируется",
};

const incidentSeverityLabels: Record<IncidentSeverity, string> = {
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критичный",
};

const incidentStatusLabels: Record<IncidentStatus, string> = {
  new: "Новый",
  acknowledged: "Подтвержден",
  in_progress: "В работе",
  resolved: "Решен",
};

const syncRiskLabels: Record<"ok" | "warning" | "critical", string> = {
  ok: "Норма",
  warning: "Риск",
  critical: "Критично",
};

const serviceHealthStatusLabels: Record<ServiceHealthStatus, string> = {
  up: "Доступен",
  down: "Недоступен",
  degraded: "Деградация",
  unknown: "Нет данных",
};

const serviceHealthCheckTypeLabels: Record<ServiceHealthCheckType, string> = {
  http: "HTTP",
  postgres: "PostgreSQL",
  redis: "Redis",
  tcp: "TCP",
};

const entityTypeLabels: Record<string, string> = {
  locker: "постамата",
  cell: "ячейки",
  operation: "операции",
  purchase: "покупки",
  incident: "инцидента",
  product: "товара",
  courier: "курьера",
};

const entityFieldLabels: Record<string, string> = {
  status: "Статус",
  connectivity_status: "Статус связи",
  door_state: "Состояние дверцы",
  loading_acceptance_status: "Загрузка принята",
  expected_product: "Ожидаемый товар",
  actual_product: "Фактический товар",
  updated_at: "Обновлено",
  severity: "Критичность",
  locker_ref: "Постамат",
  loading_mode: "Режим пополнения",
  address: "Адрес",
  reason_code: "Код причины",
  next_action: "Следующее действие",
  sla_due_at: "SLA до",
  cell_number: "Номер ячейки",
  open_cells_count: "Открытые ячейки",
  pending_sync_count: "Ожидают синхронизации",
  active_incidents_count: "Активные инциденты",
  request_id: "ID запроса",
  purchase_id: "ID покупки",
  order_ref: "Номер заказа",
  purchase_status: "Статус покупки",
  failure_code: "Код ошибки",
  sku: "SKU",
  barcode: "Штрихкод (EAN-13)",
  checkout_session_id: "Checkout-сессия",
  pickup_state: "Статус права выдачи",
  pickup_code_last4: "Код выдачи (последние 4)",
  pickup_expires_at: "Право выдачи до",
  reserved_until: "Резерв до",
  customer_email: "E-mail клиента",
  customer_email_masked: "E-mail клиента (маска)",
  customer_phone: "Телефон клиента",
  has_customer_phone: "Телефон указан",
  payment_provider: "Платежный провайдер",
  provider_status: "Статус провайдера",
  provider_payment_id: "ID платежа у провайдера",
  provider_payment_url: "Ссылка checkout",
  checkout_redirected_at: "Переход в checkout",
  return_seen_at: "Возврат покупателя",
  webhook_confirmed_at: "Webhook подтвержден",
  last_provider_event_id: "Последний provider event",
  recovery_email_last_sent_at: "Recovery e-mail отправлен",
  latest_dispense_status: "Статус выдачи",
  latest_dispense_source: "Источник выдачи",
  latest_dispense_completed_at: "Выдача подтверждена",
  operator_classification: "Операторская классификация",
  public_status_token_last4: "Public status token (последние 4)",
  public_status_url: "Buyer-safe ссылка",
  price_minor: "Цена (копейки)",
  currency_code: "Валюта",
  is_active: "Активен",
  phone_e164: "Телефон",
  email: "E-mail",
  access_code: "Код доступа",
  note: "Комментарий",
  created_at: "Создано",
  entity_type: "Тип сущности",
  entity_id: "ID сущности",
};

const scalarLabels: Record<string, string> = {
  online: "Онлайн",
  offline: "Оффлайн",
  empty: "Пустая",
  ready: "Готова",
  reserved: "Зарезервирована",
  dispensed: "Выдана",
  mismatch: "Несовпадение",
  blocked: "Заблокирована",
  open: "Открыта",
  closed: "Закрыта",
  active: "Активен",
  inactive: "Неактивен",
  disabled: "Отключен",
  pending: "Ожидает",
  paid: "Оплачена",
  cancelled: "Отменена",
  expired: "Истекла",
  refunded: "Возвращена",
  issued: "Выдано право",
  used: "Использовано",
  revoked: "Отозвано",
  dispense: "Выдача",
  loading: "Загрузка",
  sync: "Синхронизация",
  in_progress: "В процессе",
  confirmed: "Подтверждена",
  rejected: "Отклонена",
  failed: "Ошибка",
  offline_pending_sync: "Офлайн, ожидает синхронизации",
  syncing: "Синхронизируется",
  paid_but_not_issued: "Оплата подтверждена, право выдачи не выпущено",
  issued_but_not_dispensed: "Право выдачи выпущено, товар не выдан",
  dispensed_offline_pending_sync: "Товар выдан офлайн, синхронизация не завершена",
  return_seen_without_webhook: "Покупатель вернулся, webhook не подтвержден",
  webhook_received_but_buyer_never_returned: "Webhook подтвержден, покупатель не вернулся",
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
  critical: "Критичный",
  new: "Новый",
  acknowledged: "Подтвержден",
  resolved: "Решен",
  up: "Доступен",
  down: "Недоступен",
  degraded: "Деградация",
  unknown: "Нет данных",
  ok: "Норма",
  warning: "Риск",
  true: "Да",
  false: "Нет",
  accepted: "Принято",
  already_processed: "Уже обработано",
  no: "Нет",
  yes: "Да",
  on_check: "На проверке",
  comment: "Комментарий",
  product_create: "Создание товара",
  product_update: "Изменение товара",
  product_delete: "Удаление товара",
  courier_create: "Создание курьера",
  courier_update: "Изменение курьера",
  cell_expected_product_update: "Изменение ожидаемого товара",
  cell_loading_acceptance_update: "Изменение приемки загрузки",
  incident_ack: "Подтверждение инцидента",
  loading_session: "Сессия пополнения",
  admin_action: "Административное действие",
};

export function connectivityLabel(value: ConnectivityStatus): string {
  return connectivityLabels[value];
}

export function cellStatusLabel(value: CellStatus): string {
  return cellStatusLabels[value];
}

export function doorStateLabel(value: DoorState): string {
  return doorStateLabels[value];
}

export function loadingAcceptanceStatusLabel(value: LoadingAcceptanceStatus): string {
  return loadingAcceptanceStatusLabels[value];
}

export function courierStatusLabel(value: CourierStatus): string {
  return courierStatusLabels[value];
}

export function operationTypeLabel(value: OperationType): string {
  return operationTypeLabels[value];
}

export function operationStatusLabel(value: OperationStatus): string {
  return operationStatusLabels[value];
}

export function incidentSeverityLabel(value: IncidentSeverity): string {
  return incidentSeverityLabels[value];
}

export function incidentStatusLabel(value: IncidentStatus): string {
  return incidentStatusLabels[value];
}

export function syncRiskLabel(value: "ok" | "warning" | "critical"): string {
  return syncRiskLabels[value];
}

export function serviceHealthStatusLabel(value: ServiceHealthStatus): string {
  return serviceHealthStatusLabels[value];
}

export function serviceHealthCheckTypeLabel(value: ServiceHealthCheckType): string {
  return serviceHealthCheckTypeLabels[value];
}

export function activeStateLabel(isActive: boolean): string {
  return isActive ? "Активен" : "Неактивен";
}

export function entityTypeLabel(entityType: string): string {
  return entityTypeLabels[entityType.toLowerCase()] ?? entityType;
}

export function entityFieldLabel(fieldKey: string): string {
  return entityFieldLabels[fieldKey] ?? fieldKey;
}

export function localizedScalarLabel(value: string): string {
  return scalarLabels[value] ?? value;
}
