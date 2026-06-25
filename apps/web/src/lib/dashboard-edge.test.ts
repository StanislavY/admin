import { describe, expect, it } from "vitest";
import type { ServiceHealthItem } from "@postamat/api-client";
import { buildDashboardEdgeLockerCards } from "./dashboard-edge";

function monitor(overrides: Partial<ServiceHealthItem> & Pick<ServiceHealthItem, "monitor_id" | "service_key" | "display_name">): ServiceHealthItem {
  const { monitor_id, service_key, display_name, ...rest } = overrides;

  return {
    monitor_id,
    service_key,
    display_name,
    group_name: "edge",
    check_type: "http",
    target: "http://127.0.0.1",
    enabled: true,
    is_critical: false,
    interval_seconds: 30,
    timeout_ms: 3000,
    status: "up",
    checked_at: "2026-03-15T10:00:00Z",
    ...rest,
  };
}

describe("buildDashboardEdgeLockerCards", () => {
  it("groups edge monitors into one card per locker and keeps component order", () => {
    const cards = buildDashboardEdgeLockerCards([
      monitor({
        monitor_id: "ui-2",
        service_key: "edge-ui-display:locker-dev-2",
        display_name: "Edge UI Display",
        locker_ref: "locker-dev-2",
        locker_address: "Hardware lab",
        locker_component: "edge-ui-display",
        status: "degraded",
      }),
      monitor({
        monitor_id: "agent-1",
        service_key: "edge-agent:locker-dev-1",
        display_name: "Edge Agent",
        locker_ref: "locker-dev-1",
        locker_address: "Demo location",
        locker_component: "edge-agent",
        status: "up",
      }),
      monitor({
        monitor_id: "ui-1",
        service_key: "edge-ui-display:locker-dev-1",
        display_name: "Edge UI Display",
        locker_ref: "locker-dev-1",
        locker_address: "Demo location",
        locker_component: "edge-ui-display",
        status: "up",
      }),
      monitor({
        monitor_id: "agent-2",
        service_key: "edge-agent:locker-dev-2",
        display_name: "Edge Agent",
        locker_ref: "locker-dev-2",
        locker_address: "Hardware lab",
        locker_component: "edge-agent",
        status: "down",
        failure_reason: "Timeout",
      }),
    ]);

    expect(cards).toHaveLength(2);
    expect(cards[0]).toMatchObject({
      lockerRef: "locker-dev-1",
      lockerAddress: "Demo location",
      overallStatus: "up",
    });
    expect(cards[0]!.components.map((component) => component.label)).toEqual(["Агент", "UI"]);

    expect(cards[1]).toMatchObject({
      lockerRef: "locker-dev-2",
      lockerAddress: "Hardware lab",
      overallStatus: "down",
    });
    expect(cards[1]!.components.map((component) => component.component)).toEqual(["edge-agent", "edge-ui-display"]);
    expect(cards[1]!.components[0]?.failureReason).toBe("Timeout");
  });

  it("keeps the latest monitor when one component is duplicated", () => {
    const cards = buildDashboardEdgeLockerCards([
      monitor({
        monitor_id: "agent-old",
        service_key: "edge-agent:locker-dev-1",
        display_name: "Edge Agent",
        locker_ref: "locker-dev-1",
        locker_component: "edge-agent",
        status: "down",
        checked_at: "2026-03-15T09:59:00Z",
      }),
      monitor({
        monitor_id: "agent-new",
        service_key: "edge-agent:locker-dev-1",
        display_name: "Edge Agent",
        locker_ref: "locker-dev-1",
        locker_component: "edge-agent",
        status: "up",
        checked_at: "2026-03-15T10:00:00Z",
      }),
      monitor({
        monitor_id: "ui",
        service_key: "edge-ui-display:locker-dev-1",
        display_name: "Edge UI Display",
        locker_ref: "locker-dev-1",
        locker_component: "edge-ui-display",
        status: "up",
      }),
    ]);

    expect(cards).toHaveLength(1);
    expect(cards[0]?.overallStatus).toBe("up");
    expect(cards[0]?.components[0]).toMatchObject({
      monitorId: "agent-new",
      status: "up",
    });
  });
});
