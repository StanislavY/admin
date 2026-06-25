import type { Page } from "@playwright/test";

type AdminShellMockOptions = {
  delaysMs?: Partial<Record<"dashboardSummary" | "serviceHealth" | "lockers" | "incidents", number>>;
};

const responseMeta = {
  request_id: "req-e2e-admin-shell",
  timestamp: "2026-03-15T00:00:00Z",
};

const lockers = [
  {
    locker_id: "locker-001",
    locker_ref: "LKR-001",
    address: "Москва, ул. Тверская, 7",
    hardware_edge_url: "http://192.168.31.6:8090",
    connectivity_status: "online",
    loading_mode: false,
    open_cells_count: 1,
    pending_sync_count: 0,
    active_incidents_count: 1,
    updated_at: "2026-03-15T09:58:00Z",
  },
  {
    locker_id: "locker-002",
    locker_ref: "LKR-002",
    address: "Москва, Ленинградский пр-т, 25",
    hardware_edge_url: null,
    connectivity_status: "offline",
    loading_mode: true,
    open_cells_count: 0,
    pending_sync_count: 3,
    active_incidents_count: 2,
    updated_at: "2026-03-15T09:34:00Z",
  },
];

const products = [
  {
    product_id: "product-001",
    sku: "SKU-1001",
    barcode: "4601234567890",
    name: "Смарт-чайник",
    description_text: "Умный чайник с поддержкой Wi‑Fi",
    price_minor: 129900,
    currency_code: "RUB",
    image_url: "",
    is_active: true,
    updated_at: "2026-03-15T09:40:00Z",
  },
  {
    product_id: "product-002",
    sku: "SKU-1002",
    barcode: "4601234567891",
    name: "Пылесос",
    description_text: "Ручной пылесос",
    price_minor: 89900,
    currency_code: "RUB",
    image_url: "",
    is_active: true,
    updated_at: "2026-03-15T09:41:00Z",
  },
];

const lockerCellsByRef: Record<string, Array<Record<string, unknown>>> = {
  "LKR-001": [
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
      updated_at: "2026-03-15T09:56:00Z",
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
      updated_at: "2026-03-15T09:55:00Z",
    },
  ],
  "LKR-002": [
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
      updated_at: "2026-03-15T09:14:00Z",
    },
  ],
};

const incidents = [
  {
    incident_id: "inc-monitor-open",
    severity: "high",
    status: "new",
    locker_ref: "LKR-001",
    source_service: "core-service-health",
    source_component: "core-api",
    title: "core-api не отвечает",
    reason_code: "CORE_HTTP_5XX",
    message: "Health-check вернул 500",
    next_action: "Проверить доступность core-api и upstream зависимости.",
    opened_at: "2026-03-15T09:40:00Z",
    sla_due_at: "2026-03-15T10:10:00Z",
    request_id: "req-monitor-open",
    operation_id: "op-monitor-open",
  },
  {
    incident_id: "inc-monitor-resolved",
    severity: "medium",
    status: "resolved",
    locker_ref: "LKR-001",
    source_service: "core-service-health",
    source_component: "edge-agent",
    title: "edge-agent восстановился",
    reason_code: "EDGE_RECOVERED",
    message: "Recovered after retries",
    next_action: "Проверить, не повторяется ли деградация.",
    opened_at: "2026-03-15T08:40:00Z",
    sla_due_at: "2026-03-15T09:10:00Z",
    request_id: "req-monitor-resolved",
    operation_id: "op-monitor-resolved",
  },
  {
    incident_id: "inc-service-storefront",
    severity: "critical",
    status: "new",
    locker_ref: "LKR-002",
    source_service: "storefront-web",
    source_component: "payment",
    title: "storefront-web недоступен",
    reason_code: "SF_GATEWAY_5XX",
    message: "Платежный маршрут возвращает 502",
    next_action: "Проверить платежный шлюз и retry-политику.",
    opened_at: "2026-03-15T09:45:00Z",
    sla_due_at: "2026-03-15T10:00:00Z",
    request_id: "req-storefront",
    operation_id: "op-storefront",
  },
  {
    incident_id: "inc-service-edge",
    severity: "high",
    status: "acknowledged",
    locker_ref: "LKR-002",
    source_service: "edge-agent",
    source_component: "heartbeat",
    title: "edge-agent теряет heartbeat",
    reason_code: "EDGE_HEARTBEAT_TIMEOUT",
    message: "Последний heartbeat старше SLA",
    next_action: "Проверить сеть и загрузку устройства.",
    opened_at: "2026-03-15T09:20:00Z",
    sla_due_at: "2026-03-15T09:50:00Z",
    request_id: "req-edge-agent",
    operation_id: "op-edge-agent",
  },
];

const dashboardSummary = {
  summary: {
    online_lockers: 1,
    offline_lockers: 1,
    open_cells: 1,
    pending_sync_events: 3,
    active_incidents: 3,
    updated_at: "2026-03-15T10:00:00Z",
  },
  offline_lockers: lockers.filter((locker) => locker.connectivity_status === "offline"),
  critical_incidents: incidents.filter((incident) => incident.severity === "critical" || incident.severity === "high"),
};

const serviceHealth = {
  summary: {
    overall_status: "down",
    total_services: 7,
    up_services: 4,
    down_services: 2,
    degraded_services: 1,
    unknown_services: 0,
    critical_failures: 1,
    updated_at: "2026-03-15T10:00:00Z",
  },
  items: [
    {
      monitor_id: "monitor-core-api",
      service_key: "core-api",
      display_name: "core-api",
      group_name: "core",
      check_type: "http",
      target: "http://core:8080/health",
      enabled: true,
      is_critical: true,
      interval_seconds: 30,
      timeout_ms: 3000,
      status: "down",
      checked_at: "2026-03-15T09:59:00Z",
      failure_reason: "HTTP 500",
    },
    {
      monitor_id: "monitor-edge-agent",
      service_key: "edge-agent:locker-dev-1",
      display_name: "Edge Agent",
      group_name: "edge",
      check_type: "http",
      target: "http://192.168.31.125:8090/health",
      enabled: true,
      is_critical: false,
      interval_seconds: 30,
      timeout_ms: 3000,
      status: "up",
      latency_ms: 180,
      checked_at: "2026-03-15T09:59:10Z",
      last_success_at: "2026-03-15T09:59:10Z",
      locker_ref: "locker-dev-1",
      locker_address: "Orange Pi x64, 192.168.31.125",
      locker_component: "edge-agent",
    },
    {
      monitor_id: "monitor-edge-ui-1",
      service_key: "edge-ui-display:locker-dev-1",
      display_name: "Edge UI Display",
      group_name: "edge",
      check_type: "http",
      target: "http://192.168.31.125:8090/",
      enabled: true,
      is_critical: false,
      interval_seconds: 30,
      timeout_ms: 3000,
      status: "up",
      latency_ms: 210,
      checked_at: "2026-03-15T09:59:20Z",
      last_success_at: "2026-03-15T09:59:20Z",
      locker_ref: "locker-dev-1",
      locker_address: "Orange Pi x64, 192.168.31.125",
      locker_component: "edge-ui-display",
    },
    {
      monitor_id: "monitor-edge-agent-2",
      service_key: "edge-agent:locker-dev-2",
      display_name: "Edge Agent",
      group_name: "edge",
      check_type: "http",
      target: "http://192.168.31.6:8090/health",
      enabled: true,
      is_critical: false,
      interval_seconds: 30,
      timeout_ms: 3000,
      status: "down",
      checked_at: "2026-03-15T09:59:10Z",
      last_success_at: "2026-03-15T09:31:00Z",
      failure_reason: "Timeout",
      locker_ref: "locker-dev-2",
      locker_address: "Orange Pi ARM, 192.168.31.6",
      locker_component: "edge-agent",
    },
    {
      monitor_id: "monitor-edge-ui-2",
      service_key: "edge-ui-display:locker-dev-2",
      display_name: "Edge UI Display",
      group_name: "edge",
      check_type: "http",
      target: "http://192.168.31.6:8090/",
      enabled: true,
      is_critical: false,
      interval_seconds: 30,
      timeout_ms: 3000,
      status: "degraded",
      latency_ms: 610,
      checked_at: "2026-03-15T09:59:20Z",
      last_success_at: "2026-03-15T09:56:20Z",
      failure_reason: "Connection timed out once",
      locker_ref: "locker-dev-2",
      locker_address: "Orange Pi ARM, 192.168.31.6",
      locker_component: "edge-ui-display",
    },
  ],
};

function envelope<TData>(data: TData) {
  return {
    success: true,
    data,
    meta: responseMeta,
  };
}

async function fulfillJson(route: Parameters<Page["route"]>[1] extends (route: infer T, ...args: never[]) => unknown ? T : never, body: unknown, delayMs = 0) {
  if (delayMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, delayMs));
  }

  await route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function filterIncidents(searchParams: URLSearchParams) {
  return incidents.filter((incident) => {
    const sourceService = searchParams.get("source_service");
    const excludeSourceService = searchParams.get("exclude_source_service");
    const status = searchParams.get("status");
    const excludeResolved = searchParams.get("exclude_resolved");

    if (sourceService && incident.source_service !== sourceService) {
      return false;
    }

    if (excludeSourceService && incident.source_service === excludeSourceService) {
      return false;
    }

    if (status && incident.status !== status) {
      return false;
    }

    if (excludeResolved === "true" && incident.status === "resolved") {
      return false;
    }

    return true;
  });
}

function normalizeHardwareEdgeUrl(value: string | null | undefined): string | null {
  const normalized = (value ?? "").trim();
  if (!normalized) {
    return null;
  }
  if (normalized.includes("://")) {
    return normalized.replace(/\/+$/, "");
  }
  return normalized.includes(":") ? `http://${normalized}` : `http://${normalized}:8090`;
}

export async function installAdminShellMocks(page: Page, options: AdminShellMockOptions = {}): Promise<void> {
  const delaysMs = options.delaysMs ?? {};
  const mutableLockers = lockers.map((locker) => ({ ...locker }));
  const mutableCellsByRef = structuredClone(lockerCellsByRef);

  await page.route("**/api/v2/admin/dashboard/summary", async (route) => {
    await fulfillJson(route, envelope(dashboardSummary), delaysMs.dashboardSummary);
  });

  await page.route("**/api/v2/admin/service-health**", async (route) => {
    await fulfillJson(route, envelope(serviceHealth), delaysMs.serviceHealth);
  });

  await page.route("**/api/v2/admin/lockers/*/cells**", async (route) => {
    const url = new URL(route.request().url());
    const lockerRef = decodeURIComponent(url.pathname.split("/").at(-2) ?? "");
    const items = mutableCellsByRef[lockerRef] ?? [];

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(envelope({ items, total: items.length })),
    });
  });

  await page.route("**/api/v2/admin/products**", async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith("/api/v2/admin/products")) {
      await route.fallback();
      return;
    }
    await fulfillJson(route, envelope({ items: products, total: products.length }));
  });

  await page.route("**/api/v2/admin/entities/**", async (route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/");
    const entityType = parts.at(-2) ?? "";
    const entityId = decodeURIComponent(parts.at(-1) ?? "");

    if (entityType === "cell") {
      const cell = Object.values(mutableCellsByRef)
        .flat()
        .find((item) => item.cell_id === entityId);

      if (!cell) {
        await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ success: false }) });
        return;
      }

      await fulfillJson(
        route,
        envelope({
          card: {
            entity_type: "cell",
            entity_id: entityId,
            title: `Ячейка #${cell.cell_number}`,
            subtitle: String(cell.locker_ref),
            fields: {
              locker_ref: String(cell.locker_ref),
              cell_number: String(cell.cell_number),
              status: String(cell.status),
              door_state: String(cell.door_state),
              loading_acceptance_status: String(cell.loading_acceptance_status),
            },
            timeline: [],
            timeline_total: 0,
          },
        }),
      );
      return;
    }

    if (entityType === "purchase") {
      await fulfillJson(
        route,
        envelope({
          card: {
            entity_type: "purchase",
            entity_id: entityId,
            title: "Покупка PMT-MOCK-001",
            subtitle: entityId,
            fields: {
              purchase_status: "paid",
              locker_ref: "locker-dev-1",
              cell_number: "1",
              amount_minor: "8900",
              currency_code: "RUB",
              customer_email: "buyer+sim@example.com",
              customer_email_masked: "bu***@example.com",
              customer_phone: "—",
              has_customer_phone: "no",
              checkout_session_id: "chk_mock_purchase_001",
              payment_provider: "sim-provider",
              provider_status: "succeeded",
              provider_payment_id: "chk_mock_purchase_001",
              provider_payment_url: "https://storefront.example/checkout/chk_mock_purchase_001",
              checkout_redirected_at: "2026-03-15T09:20:48Z",
              return_seen_at: "2026-03-15T09:23:10Z",
              webhook_confirmed_at: "2026-03-15T09:23:09Z",
              last_provider_event_id: "evt_mock_purchase_001",
              recovery_email_last_sent_at: "2026-03-15T09:23:11Z",
              pickup_state: "issued",
              pickup_code_last4: "32eb",
              pickup_expires_at: "2026-03-15T11:20:48Z",
              latest_dispense_status: "—",
              latest_dispense_source: "—",
              latest_dispense_completed_at: "—",
              operator_classification: "issued_but_not_dispensed",
              public_status_token_last4: "7f4a",
              public_status_url: "https://storefront.example/purchases/public-token-mock-001",
              reserved_until: "2026-03-15T09:35:48Z",
              created_at: "2026-03-15T09:20:48Z",
              updated_at: "2026-03-15T09:23:11Z",
            },
            timeline: [
              {
                event_id: "purchase:checkout_redirected",
                event_type: "purchase:checkout_redirected",
                title: "Переход в checkout",
                details: "Покупатель был перенаправлен на hosted checkout.",
                created_at: "2026-03-15T09:20:49Z",
                request_id: "req-purchase-mock-1",
                operation_id: "op-purchase-mock-1",
              },
            ],
            timeline_total: 1,
          },
        }),
      );
      return;
    }

    await route.fallback();
  });

  await page.route("**/api/v2/admin/lockers**", async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith("/api/v2/admin/lockers")) {
      await route.fallback();
      return;
    }

    const method = route.request().method().toUpperCase();
    if (method === "GET") {
      await fulfillJson(route, envelope({ items: mutableLockers, total: mutableLockers.length }), delaysMs.lockers);
      return;
    }

    if (method === "POST") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      const lockerRef = String(payload.locker_ref ?? "").trim();
      const hardwareEdgeUrl = normalizeHardwareEdgeUrl(
        typeof payload.hardware_edge_url === "string"
          ? payload.hardware_edge_url
          : null,
      );
      const createdLocker = {
        locker_id: `locker-${String(mutableLockers.length + 1).padStart(3, "0")}`,
        locker_ref: lockerRef,
        address: String(payload.address ?? "").trim(),
        hardware_edge_url: hardwareEdgeUrl,
        connectivity_status: "offline",
        loading_mode: false,
        open_cells_count: 0,
        pending_sync_count: 0,
        active_incidents_count: 0,
        updated_at: "2026-03-15T10:00:00Z",
      };
      mutableLockers.push(createdLocker);
      mutableCellsByRef[lockerRef] = [];
      await fulfillJson(
        route,
        envelope({
          locker_id: createdLocker.locker_id,
          locker_ref: createdLocker.locker_ref,
          address: createdLocker.address,
          hardware_edge_url: createdLocker.hardware_edge_url,
          cell_count: Number(payload.cell_count ?? 24),
          edge_connection: {
            status: "skipped",
            message: "Служебное подключение будет настроено при первом обращении к постамату.",
            next_action: null,
          },
          updated_at: createdLocker.updated_at,
        }),
      );
      return;
    }

    await route.fallback();
  });

  await page.route("**/api/v2/admin/lockers/*", async (route) => {
    const method = route.request().method().toUpperCase();
    if (method !== "PATCH" && method !== "DELETE") {
      await route.fallback();
      return;
    }

    const url = new URL(route.request().url());
    const lockerRef = decodeURIComponent(url.pathname.split("/").at(-1) ?? "");
    const locker = mutableLockers.find((item) => item.locker_ref === lockerRef);
    if (!locker) {
      await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ success: false }) });
      return;
    }

    if (method === "PATCH") {
      const payload = route.request().postDataJSON() as Record<string, unknown>;
      if (typeof payload.address === "string") {
        locker.address = payload.address.trim();
      }
      if ("hardware_edge_url" in payload) {
        locker.hardware_edge_url = normalizeHardwareEdgeUrl(
          typeof payload.hardware_edge_url === "string"
            ? payload.hardware_edge_url
            : null,
        );
      }
      locker.updated_at = "2026-03-15T10:01:00Z";
      await fulfillJson(
        route,
        envelope({
          locker_id: locker.locker_id,
          locker_ref: locker.locker_ref,
          address: locker.address,
          hardware_edge_url: locker.hardware_edge_url,
          updated_at: locker.updated_at,
        }),
      );
      return;
    }

    const lockerIndex = mutableLockers.findIndex((item) => item.locker_ref === lockerRef);
    if (lockerIndex >= 0) {
      mutableLockers.splice(lockerIndex, 1);
    }
    delete mutableCellsByRef[lockerRef];
    await fulfillJson(
      route,
      envelope({
        locker_id: locker.locker_id,
        locker_ref: locker.locker_ref,
        deleted: true,
        updated_at: "2026-03-15T10:02:00Z",
      }),
    );
  });

  await page.route("**/api/v2/admin/incidents**", async (route) => {
    const url = new URL(route.request().url());
    const items = filterIncidents(url.searchParams);

    await fulfillJson(route, envelope({ items, total: items.length }), delaysMs.incidents);
  });
}
