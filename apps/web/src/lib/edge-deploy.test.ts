import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildEdgeDeployVerifiedBuildBadgeLabel,
  buildEdgeDeployLockerPickerData,
  buildEdgeDeployTerminalUrl,
  clearEdgeDeployDraft,
  clearEdgeDeploySessionId,
  collectEdgeDeployScriptStages,
  defaultEdgeDeployDraft,
  edgeDeployLockerExclusionReasonLabel,
  edgeDeployOperationLabel,
  extractHardwareHost,
  findExcludedEdgeDeployLocker,
  getEdgeDeployScriptStageMeta,
  getEdgeDeployScriptStageMetaForOperation,
  isValidIpOrHostname,
  listEdgeDeployScriptStages,
  loadEdgeDeployDraft,
  loadEdgeDeploySessionId,
  phaseLabel,
  resolveDefaultDeployableLockerRef,
  resolveCurrentEdgeDeployScriptStage,
  saveEdgeDeployDraft,
  saveEdgeDeploySessionId,
  searchEdgeDeployLockerCandidates,
  validateEdgeDeployDraft,
} from "./edge-deploy";

describe("edge deploy helpers", () => {
  beforeEach(() => {
    const storage = new Map<string, string>();
    vi.stubGlobal("window", {
      sessionStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => void storage.set(key, value),
        removeItem: (key: string) => void storage.delete(key),
        clear: () => storage.clear(),
      },
    });
  });

  it("extracts hardware host from raw host or URL", () => {
    expect(extractHardwareHost("192.168.31.6")).toBe("192.168.31.6");
    expect(extractHardwareHost("http://192.168.31.6:8090")).toBe("192.168.31.6");
  });

  it("validates IPv4 and hostnames", () => {
    expect(isValidIpOrHostname("192.168.31.6")).toBe(true);
    expect(isValidIpOrHostname("orange-pi.local")).toBe(true);
    expect(isValidIpOrHostname("999.999.999.999")).toBe(false);
    expect(isValidIpOrHostname("bad host")).toBe(false);
  });

  it("returns field errors for invalid deploy draft", () => {
    const issues = validateEdgeDeployDraft({
      ...defaultEdgeDeployDraft(),
      locker_ref: "",
      ssh_host: "http://192.168.31.6",
      ssh_port: "70000",
      ssh_user: "",
      ssh_password: "",
    });

    expect(issues.locker_ref).toContain("Выберите");
    expect(issues.ssh_host).toContain("Введите только IP");
    expect(issues.ssh_port).toContain("диапазоне");
    expect(issues.ssh_user).toContain("логин");
    expect(issues.ssh_password).toContain("пароль");
  });

  it("accepts numeric ssh_port values without crashing validation", () => {
    const issues = validateEdgeDeployDraft({
      ...defaultEdgeDeployDraft(),
      locker_ref: "locker-dev-2",
      ssh_host: "192.168.31.6",
      ssh_port: 22 as unknown as string,
      ssh_user: "root",
      ssh_password: "orangepi",
    });

    expect(issues.ssh_port).toBeUndefined();
  });

  it("persists deploy draft in sessionStorage", () => {
    saveEdgeDeployDraft({
      locker_ref: "locker-dev-2",
      operation: "deploy",
      ssh_host: "192.168.31.6",
      ssh_port: "22",
      ssh_user: "root",
      ssh_password: "orangepi",
    });

    expect(loadEdgeDeployDraft()).toMatchObject({
      locker_ref: "locker-dev-2",
      operation: "deploy",
      ssh_host: "192.168.31.6",
    });

    clearEdgeDeployDraft();
    expect(loadEdgeDeployDraft()).toBeNull();
  });

  it("normalizes saved uninstall operation to deploy draft state", () => {
    saveEdgeDeployDraft({
      locker_ref: "locker-dev-2",
      operation: "uninstall",
      ssh_host: "192.168.31.6",
      ssh_port: "22",
      ssh_user: "root",
      ssh_password: "orangepi",
    });

    expect(loadEdgeDeployDraft()?.operation).toBe("deploy");
  });

  it("normalizes legacy install and update draft operations to deploy", () => {
    window.sessionStorage.setItem(
      "postamat.admin-web.edge-deploy.credentials.v1",
      JSON.stringify({
        locker_ref: "locker-dev-2",
        operation: "update",
        ssh_host: "192.168.31.6",
        ssh_port: "22",
        ssh_user: "root",
        ssh_password: "orangepi",
      }),
    );
    expect(loadEdgeDeployDraft()?.operation).toBe("deploy");

    window.sessionStorage.setItem(
      "postamat.admin-web.edge-deploy.credentials.v1",
      JSON.stringify({
        locker_ref: "locker-dev-2",
        operation: "install",
        ssh_host: "192.168.31.6",
        ssh_port: "22",
        ssh_user: "root",
        ssh_password: "orangepi",
      }),
    );
    expect(loadEdgeDeployDraft()?.operation).toBe("deploy");
  });

  it("persists last deploy session id in sessionStorage", () => {
    saveEdgeDeploySessionId(" session-123 ");
    expect(loadEdgeDeploySessionId()).toBe("session-123");

    saveEdgeDeploySessionId(" ");
    expect(loadEdgeDeploySessionId()).toBeNull();

    saveEdgeDeploySessionId("session-456");
    clearEdgeDeploySessionId();
    expect(loadEdgeDeploySessionId()).toBeNull();
  });

  it("builds websocket terminal url from core api base url", () => {
    expect(
      buildEdgeDeployTerminalUrl(
        "https://core.example/api/v2",
        "session-1",
        "token-1",
      ),
    ).toBe("wss://core.example/api/v2/admin/edge-deploy/sessions/session-1/terminal?token=token-1");
  });

  it("returns readable phase labels", () => {
    expect(phaseLabel("enable_service")).toBe("Systemd");
    expect(phaseLabel("health_check")).toBe("Health-check");
  });

  it("parses stage markers from terminal buffer", () => {
    const stages = collectEdgeDeployScriptStages(
      [
        "[[EDGE_STAGE:prepare]]",
        "Preparing deploy...",
        "[[EDGE_STAGE:build]]",
        "Building single-binary...",
        "[[EDGE_STAGE:upload]]",
        "[[EDGE_STAGE:build]]",
      ].join("\n"),
    );
    expect(stages).toEqual(["prepare", "build", "upload"]);
  });

  it("resolves current stage from markers and phase fallback", () => {
    expect(resolveCurrentEdgeDeployScriptStage("[[EDGE_STAGE:remote_install]]", "deploy")).toBe(
      "remote_install",
    );
    expect(resolveCurrentEdgeDeployScriptStage("", "enable_service")).toBe("remote_install");
    expect(resolveCurrentEdgeDeployScriptStage("", "complete")).toBe("complete");
  });

  it("returns metadata for stage list and single stage", () => {
    expect(listEdgeDeployScriptStages().length).toBeGreaterThanOrEqual(8);
    expect(getEdgeDeployScriptStageMeta("ssh_preflight")?.label).toBe("SSH preflight");
    expect(getEdgeDeployScriptStageMeta(null)).toBeNull();
  });

  it("returns compact uninstall flow without build and upload stages", () => {
    expect(listEdgeDeployScriptStages("uninstall").map((item) => item.key)).toEqual([
      "prepare",
      "ssh_preflight",
      "remote_install",
      "health_check",
      "complete",
    ]);
    expect(edgeDeployOperationLabel("uninstall")).toBe("Удаление");
    expect(edgeDeployOperationLabel("deploy")).toBe("Deploy");
  });

  it("returns operation-aware remote install stage labels", () => {
    expect(getEdgeDeployScriptStageMetaForOperation("deploy", "remote_install").label).toBe("Установка / обновление");
    expect(getEdgeDeployScriptStageMetaForOperation("uninstall", "remote_install").label).toBe("Удаление");
    expect(getEdgeDeployScriptStageMetaForOperation("uninstall", "remote_install").description).toContain("Удаляем Edge");
  });

  it("builds deployable locker candidates and excludes local/core/admin hosts", () => {
    const pickerData = buildEdgeDeployLockerPickerData(
      [
        {
          locker_id: "l1",
          locker_ref: "locker-dev-1",
          address: "Local host",
          hardware_edge_url: "http://192.168.31.125:8090",
          connectivity_status: "online",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
        {
          locker_id: "l2",
          locker_ref: "locker-dev-2",
          address: "Orange Pi ARM",
          hardware_edge_url: "http://192.168.31.6:8090",
          connectivity_status: "online",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
        {
          locker_id: "l3",
          locker_ref: "locker-dev-3",
          address: "No hardware url",
          hardware_edge_url: null,
          connectivity_status: "offline",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
        {
          locker_id: "l4",
          locker_ref: "locker-dev-4",
          address: "Local alias",
          hardware_edge_url: "http://host.docker.internal:18090",
          connectivity_status: "online",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
      ],
      {
        coreApiBaseUrl: "http://192.168.31.125:8080",
        browserHostname: "admin.local",
      },
    );

    expect(pickerData.candidates.map((item) => item.locker_ref)).toEqual(["locker-dev-2"]);
    expect(pickerData.candidates[0]?.hardware_host).toBe("192.168.31.6");
    expect(findExcludedEdgeDeployLocker(pickerData.excluded, "locker-dev-1")?.reason).toBe("same_as_core_host");
    expect(findExcludedEdgeDeployLocker(pickerData.excluded, "locker-dev-3")?.reason).toBe("missing_hardware_edge_url");
    expect(findExcludedEdgeDeployLocker(pickerData.excluded, "locker-dev-4")?.reason).toBe("local_host_alias");
  });

  it("marks admin-web host as excluded and supports search", () => {
    const pickerData = buildEdgeDeployLockerPickerData(
      [
        {
          locker_id: "l1",
          locker_ref: "locker-admin",
          address: "Admin host",
          hardware_edge_url: "http://192.168.31.77:8090",
          connectivity_status: "online",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
        {
          locker_id: "l2",
          locker_ref: "locker-remote",
          address: "Remote Orange Pi",
          hardware_edge_url: "https://orange-pi.remote:8443",
          connectivity_status: "online",
          loading_mode: false,
          open_cells_count: 0,
          pending_sync_count: 0,
          active_incidents_count: 0,
          updated_at: "2026-04-15T00:00:00Z",
        },
      ],
      {
        coreApiBaseUrl: "http://192.168.31.125:8080",
        browserHostname: "192.168.31.77",
      },
    );

    expect(findExcludedEdgeDeployLocker(pickerData.excluded, "locker-admin")?.reason).toBe("same_as_admin_host");
    expect(searchEdgeDeployLockerCandidates(pickerData.candidates, "remote")[0]?.locker_ref).toBe("locker-remote");
    expect(searchEdgeDeployLockerCandidates(pickerData.candidates, "8443")[0]?.locker_ref).toBe("locker-remote");
    expect(resolveDefaultDeployableLockerRef(pickerData.candidates, "locker-admin", "locker-remote")).toBe("locker-remote");
    expect(edgeDeployLockerExclusionReasonLabel("same_as_admin_host")).toContain("admin-web");
  });

  it("builds compact verified build label", () => {
    expect(
      buildEdgeDeployVerifiedBuildBadgeLabel({
        version_label: "source-8613c0f7d12bbc24",
        git_commit: "source-8613c0f7d12bbc24",
        build_time: "2026-04-14T16:20:31Z",
        ui_embedded: true,
      }),
    ).toBe("Edge · source-8613c0f7d12bbc24");
    expect(
      buildEdgeDeployVerifiedBuildBadgeLabel({
        version_label: "",
        git_commit: "1234567890abcdef",
        build_time: "2026-04-14T16:20:31Z",
        ui_embedded: true,
      }),
    ).toBe("Edge · 1234567890ab");
    expect(buildEdgeDeployVerifiedBuildBadgeLabel(null)).toBe("Edge не подтвержден");
  });
});
