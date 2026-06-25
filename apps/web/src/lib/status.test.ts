import { describe, expect, it } from "vitest";
import {
  activeStateTone,
  cellStatusTone,
  connectivityTone,
  courierStatusTone,
  incidentSeverityTone,
  incidentStatusTone,
  loadingAcceptanceStatusTone,
  operationStatusTone,
  operationTypeTone,
  purchaseStatusTone,
  serviceHealthStatusTone,
  toneClass
} from "./status";

describe("status tone mapping", () => {
  it("maps connectivity and cell status to expected tones", () => {
    expect(connectivityTone("online")).toBe("ok");
    expect(connectivityTone("offline")).toBe("critical");
    expect(cellStatusTone("ready")).toBe("ok");
    expect(cellStatusTone("reserved")).toBe("warning");
    expect(cellStatusTone("blocked")).toBe("critical");
    expect(loadingAcceptanceStatusTone("no")).toBe("neutral");
    expect(loadingAcceptanceStatusTone("on_check")).toBe("warning");
    expect(loadingAcceptanceStatusTone("yes")).toBe("ok");
  });

  it("maps operation and incident tones", () => {
    expect(operationTypeTone("dispense")).toBe("info");
    expect(operationTypeTone("loading")).toBe("warning");
    expect(operationStatusTone("confirmed")).toBe("ok");
    expect(operationStatusTone("offline_pending_sync")).toBe("warning");
    expect(operationStatusTone("failed")).toBe("critical");
    expect(purchaseStatusTone("paid")).toBe("ok");
    expect(purchaseStatusTone("pending")).toBe("warning");
    expect(purchaseStatusTone("failed")).toBe("critical");
    expect(incidentSeverityTone("critical")).toBe("critical");
    expect(incidentStatusTone("resolved")).toBe("ok");
    expect(incidentStatusTone("new")).toBe("critical");
  });

  it("maps courier and active-state tones", () => {
    expect(courierStatusTone("active")).toBe("ok");
    expect(courierStatusTone("inactive")).toBe("warning");
    expect(courierStatusTone("disabled")).toBe("critical");
    expect(serviceHealthStatusTone("up")).toBe("ok");
    expect(serviceHealthStatusTone("down")).toBe("critical");
    expect(serviceHealthStatusTone("degraded")).toBe("warning");
    expect(serviceHealthStatusTone("unknown")).toBe("neutral");
    expect(activeStateTone(true)).toBe("ok");
    expect(activeStateTone(false)).toBe("neutral");
  });
});

describe("toneClass", () => {
  it("returns deterministic tailwind classes", () => {
    expect(toneClass("ok")).toContain("emerald");
    expect(toneClass("warning")).toContain("amber");
    expect(toneClass("critical")).toContain("rose");
    expect(toneClass("info")).toContain("cyan");
    expect(toneClass("neutral")).toContain("slate");
  });
});
