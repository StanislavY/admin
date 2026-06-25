import { describe, expect, it, vi } from "vitest";
import { createAdminApi } from "./admin-api";

function successEnvelope(data: unknown): Response {
  return new Response(
    JSON.stringify({
      success: true,
      data,
      meta: {
        request_id: "req-1",
        timestamp: "2026-02-25T00:00:00Z"
      }
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
}

describe("createAdminApi", () => {
  it("builds list query without empty params", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        lockers: [],
        total: 0
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.listLockers({ search: "", connectivity_status: "online" });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers?");
    expect(calledUrl).toContain("connectivity_status=online");
    expect(calledUrl).not.toContain("search=");
  });

  it("requests service health with refresh flag", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        summary: {
          overall_status: "up",
          total_services: 3,
          up_services: 3,
          down_services: 0,
          degraded_services: 0,
          unknown_services: 0,
          critical_failures: 0,
          updated_at: "2026-02-25T00:00:00Z",
        },
        items: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.listServiceHealth({ refresh: false });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/service-health?refresh=false");
  });

  it("sends Idempotency-Key for write operation", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        product_id: "product-1",
        updated_at: "2026-02-25T00:00:00Z"
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.createProduct(
      {
        sku: "SKU-1",
        name: "Test product",
        price_minor: 1000,
        currency_code: "RUB"
      },
      "idem-fixed-1"
    );

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-fixed-1");
    expect(headers.get("Content-Type")).toBe("application/json");
  });

  it("uses DELETE method for product removal with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        product_id: "product-1",
        updated_at: "2026-02-25T00:00:00Z"
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.deleteProduct("product-1", "idem-delete-1");

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/products/product-1");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("DELETE");

    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-delete-1");
  });

  it("creates locker with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_id: "locker-1",
        locker_ref: "locker-dev-2",
        address: "Hardware Lab, Orange Pi",
        hardware_edge_url: "http://192.168.31.6:8090",
        cell_count: 24,
        updated_at: "2026-04-06T00:00:00Z",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.createLocker(
      {
        locker_ref: "locker-dev-2",
        address: "Hardware Lab, Orange Pi",
        hardware_edge_url: "192.168.31.6",
        cell_count: 24,
      },
      "idem-locker-create-1"
    );

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-locker-create-1");
    expect(String(init.body ?? "")).toContain('"locker_ref":"locker-dev-2"');
    expect(String(init.body ?? "")).toContain('"hardware_edge_url":"192.168.31.6"');
  });

  it("patches locker registry settings with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_id: "locker-1",
        locker_ref: "locker-dev-2",
        address: "Hardware Lab, Orange Pi Shelf A",
        hardware_edge_url: "http://192.168.31.6:8090",
        updated_at: "2026-04-06T00:00:00Z",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.updateLocker(
      "locker-dev-2",
      {
        address: "Hardware Lab, Orange Pi Shelf A",
        hardware_edge_url: "192.168.31.6",
      },
      "idem-locker-update-1"
    );

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers/locker-dev-2");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("PATCH");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-locker-update-1");
  });

  it("deletes locker with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_id: "locker-1",
        locker_ref: "locker-dev-2",
        deleted: true,
        updated_at: "2026-04-06T00:00:00Z",
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.deleteLocker("locker-dev-2", "idem-locker-delete-1");

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers/locker-dev-2");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("DELETE");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-locker-delete-1");
  });

  it("patches expected product mapping for a cell", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        cell_id: "cell-1",
        expected_product_id: "product-1",
        updated_at: "2026-02-25T00:00:00Z",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.updateCellExpectedProduct(
      "cell-1",
      { product_id: "product-1" },
      "idem-cell-map-1",
    );

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/cells/cell-1/expected-product");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("PATCH");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-cell-map-1");
  });

  it("patches loading acceptance status for a cell", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        cell_id: "cell-1",
        loading_acceptance_status: "on_check",
        updated_at: "2026-02-25T00:00:00Z",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.updateCellLoadingAcceptance(
      "cell-1",
      { loading_acceptance_status: "on_check" },
      "idem-cell-accept-1",
    );

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/cells/cell-1/loading-acceptance");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("PATCH");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-cell-accept-1");
  });

  it("sends nullable barcode in product patch payload", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        product_id: "product-1",
        updated_at: "2026-02-25T00:00:00Z"
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.updateProduct("product-1", { barcode: null }, "idem-product-barcode-clear-1");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = String(init.body ?? "");
    expect(body).toContain('"barcode":null');
  });

  it("requests entity card with timeline mode query", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        card: {
          entity_type: "product",
          entity_id: "product-1",
          title: "Товар",
          subtitle: "SKU-1",
          fields: {},
          timeline: [],
          timeline_total: 5,
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.getEntityCard("product", "product-1", { timeline_mode: "all" });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/entities/product/product-1?timeline_mode=all");
  });

  it("passes event_type filter to operations journal", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        items: [],
        total: 0,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.listOperations({ operation_type: "loading", event_type: "loading_mode_enabled", locker_ref: "LOCKER-01" });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/operations?");
    expect(calledUrl).toContain("operation_type=loading");
    expect(calledUrl).toContain("event_type=loading_mode_enabled");
    expect(calledUrl).toContain("locker_ref=LOCKER-01");
  });

  it("posts engineer password update with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_ref: "LOCKER-01",
        changed: true,
        operation_id: "op-1",
        updated_at: "2026-03-23T00:00:00Z",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.updateLockerEngineerPassword(
      "LOCKER-01",
      { new_password: "super-secret-123" },
      "idem-engineer-password-1",
    );

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers/LOCKER-01/engineer-password");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    const headers = new Headers(init.headers);
    expect(headers.get("Idempotency-Key")).toBe("idem-engineer-password-1");
    expect(String(init.body ?? "")).toContain('"new_password":"super-secret-123"');
  });

  it("reads kiosk display status and queues command with idempotency key", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(
        successEnvelope({
          locker_ref: "LOCKER-01",
          desired_enabled: true,
          service_mode_until: null,
          effective_status: "running",
          effective_enabled: true,
          latest_command: null,
        }),
      )
      .mockResolvedValueOnce(
        successEnvelope({
          locker_ref: "LOCKER-01",
          command: {
            command_id: "cmd-1",
            action: "disable",
            status: "queued",
          },
          idempotent_replay: false,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.getLockerKioskDisplay("LOCKER-01");
    await api.createLockerKioskDisplayCommand(
      "LOCKER-01",
      {
        action: "disable",
        service_mode_until: "2026-04-16T12:30:00.000Z",
      },
      "idem-kiosk-disable-1",
    );

    expect(String(fetchMock.mock.calls[0]?.[0] ?? "")).toContain("/api/v2/admin/lockers/LOCKER-01/kiosk-display");
    expect(String(fetchMock.mock.calls[1]?.[0] ?? "")).toContain("/api/v2/admin/lockers/LOCKER-01/kiosk-display/commands");
    const init = fetchMock.mock.calls[1]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(init.method).toBe("POST");
    expect(headers.get("Idempotency-Key")).toBe("idem-kiosk-disable-1");
    expect(String(init.body ?? "")).toContain('"action":"disable"');
    expect(String(init.body ?? "")).toContain('"service_mode_until":"2026-04-16T12:30:00.000Z"');
  });

  it("posts edge deploy request with ssh credentials", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_ref: "LOCKER-01",
        operation: "deploy",
        ssh_host: "192.168.31.6",
        ssh_port: 22,
        ssh_user: "root",
        status: "succeeded",
        exit_code: 0,
        message: "ok",
        stdout_tail: "orange deploy verification passed",
        stderr_tail: "",
        started_at: "2026-04-12T12:00:00Z",
        completed_at: "2026-04-12T12:01:00Z",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.deployLockerEdge("LOCKER-01", {
      operation: "deploy",
      ssh_host: "192.168.31.6",
      ssh_port: 22,
      ssh_user: "root",
      ssh_password: "orangepi",
    });

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers/LOCKER-01/edge-deploy");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(String(init.body ?? "")).toContain('"ssh_password":"orangepi"');
  });

  it("creates edge deploy session and requests shell lifecycle endpoints", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(
        successEnvelope({
          session_id: "session-1",
          locker_ref: "LOCKER-01",
          operation: "deploy",
          ssh_host: "192.168.31.6",
          ssh_port: 22,
          ssh_user: "root",
          status: "running",
          phase: "deploy",
          message: "Deploy started.",
          terminal_token: "terminal-token-1",
          terminal_buffer: "Deploy started.\n",
          started_at: "2026-04-13T10:00:00Z",
          completed_at: null,
          exit_code: null,
          can_open_shell: false,
          shell_active: false,
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        successEnvelope({
          session_id: "session-1",
          locker_ref: "LOCKER-01",
          operation: "deploy",
          ssh_host: "192.168.31.6",
          ssh_port: 22,
          ssh_user: "root",
          status: "succeeded",
          phase: "complete",
          message: "Deploy completed.",
          terminal_token: "terminal-token-1",
          terminal_buffer: "Deploy completed.\n",
          started_at: "2026-04-13T10:00:00Z",
          completed_at: "2026-04-13T10:01:00Z",
          exit_code: 0,
          can_open_shell: true,
          shell_active: false,
          error: null,
        }),
      )
      .mockResolvedValueOnce(
        successEnvelope({
          session_id: "session-1",
          locker_ref: "LOCKER-01",
          operation: "deploy",
          ssh_host: "192.168.31.6",
          ssh_port: 22,
          ssh_user: "root",
          status: "running",
          phase: "shell",
          message: "Temporary shell opened.",
          terminal_token: "terminal-token-1",
          terminal_buffer: "shell\n",
          started_at: "2026-04-13T10:00:00Z",
          completed_at: null,
          exit_code: null,
          can_open_shell: false,
          shell_active: true,
          error: null,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.createEdgeDeploySession({
      locker_ref: "LOCKER-01",
      operation: "deploy",
      ssh_host: "192.168.31.6",
      ssh_port: 22,
      ssh_user: "root",
      ssh_password: "orangepi",
    });
    await api.getEdgeDeploySession("session-1");
    await api.openEdgeDeployShell("session-1");

    expect(String(fetchMock.mock.calls[0]?.[0] ?? "")).toContain("/api/v2/admin/edge-deploy/sessions");
    expect(String(fetchMock.mock.calls[1]?.[0] ?? "")).toContain("/api/v2/admin/edge-deploy/sessions/session-1");
    expect(String(fetchMock.mock.calls[2]?.[0] ?? "")).toContain("/api/v2/admin/edge-deploy/sessions/session-1/shell");
  });

  it("posts edge deploy precheck request", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_ref: "LOCKER-01",
        ssh_host: "192.168.31.6",
        ssh_port: 22,
        ssh_user: "root",
        status: "ok",
        message: "SSH precheck пройден. Можно запускать deploy.",
        log_tail: "precheck completed successfully\n",
        started_at: "2026-04-14T09:00:00Z",
        completed_at: "2026-04-14T09:00:05Z",
        checks: [
          {
            key: "tcp_connect",
            label: "TCP connect",
            status: "ok",
            message: "SSH-порт устройства принял подключение.",
          },
        ],
        error: null,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.precheckEdgeDeploy({
      locker_ref: "LOCKER-01",
      ssh_host: "192.168.31.6",
      ssh_port: 22,
      ssh_user: "root",
      ssh_password: "orangepi",
    });

    expect(String(fetchMock.mock.calls[0]?.[0] ?? "")).toContain("/api/v2/admin/edge-deploy/precheck");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(String(init.body ?? "")).toContain('"ssh_password":"orangepi"');
  });

  it("posts hardware refresh from edge endpoint", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      successEnvelope({
        locker_ref: "LOCKER-01",
        desired: { config: { version: 1 } },
        applied: { config: { version: 1 } },
        apply: { status: "applied", discovered_ports: [] },
        conflict: { state: "none", payload: {} },
        runtime: {},
        history: [],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    await api.refreshLockerHardwareFromEdge("LOCKER-01");

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/lockers/LOCKER-01/hardware-config/refresh-edge");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
  });

  it("downloads offline package archive for selected locker", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("zip-content", {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": 'attachment; filename="postamat-edge-offline-locker-dev-2.zip"',
          "X-Postamat-Locker-Ref": "locker-dev-2",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const api = createAdminApi({ baseUrl: "http://localhost:8080" });
    const response = await api.downloadEdgeOfflinePackage({ locker_ref: "locker-dev-2" });

    expect(response.file_name).toBe("postamat-edge-offline-locker-dev-2.zip");
    expect(await response.blob.text()).toBe("zip-content");

    const calledUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(calledUrl).toContain("/api/v2/admin/edge-deploy/offline-package");

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(init.method).toBe("POST");
    expect(String(init.body ?? "")).toContain('"locker_ref":"locker-dev-2"');
  });
});
