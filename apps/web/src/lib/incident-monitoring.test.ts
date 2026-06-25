import { describe, expect, it } from "vitest";
import type { IncidentListItem } from "@postamat/api-client";
import {
  isMonitorIncident,
  isResolvedMonitorIncident,
  isTransientMonitorRecovery,
  monitorRecoveryDescription,
  monitorRecoveryInlineText,
  monitorRecoveryLabel,
} from "./incident-monitoring";

const baseIncident: IncidentListItem = {
  incident_id: "monitor-1",
  severity: "medium",
  status: "resolved",
  locker_ref: "n/a",
  source_service: "core-service-health",
  source_component: "storefront-web",
  title: "Проблема мониторинга сервиса: Storefront Web",
  reason_code: "SERVICE_DEGRADED",
  message: "Recovered after retries (2 attempts).",
  next_action: "Проверьте сервис.",
  opened_at: "2026-03-15T09:32:46Z",
  sla_due_at: "2026-03-15T10:02:46Z",
};

describe("incident monitoring helpers", () => {
  it("detects resolved monitor recoveries", () => {
    expect(isMonitorIncident(baseIncident)).toBe(true);
    expect(isResolvedMonitorIncident(baseIncident)).toBe(true);
    expect(isTransientMonitorRecovery(baseIncident)).toBe(true);
  });

  it("builds soft operator copy for transient recovery", () => {
    expect(monitorRecoveryLabel(baseIncident)).toBe("Кратковременный сбой закрыт");
    expect(monitorRecoveryDescription(baseIncident)).toContain("Сервис уже доступен");
    expect(monitorRecoveryInlineText(baseIncident)).toContain("Недавно восстановился");
  });

  it("keeps non-monitor incidents out of recovery flow", () => {
    const serviceIncident: IncidentListItem = {
      ...baseIncident,
      incident_id: "svc-1",
      source_service: "storefront-web",
      status: "new",
      message: "Failed to fetch",
    };

    expect(isMonitorIncident(serviceIncident)).toBe(false);
    expect(isResolvedMonitorIncident(serviceIncident)).toBe(false);
    expect(isTransientMonitorRecovery(serviceIncident)).toBe(false);
  });
});
