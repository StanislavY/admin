import { HttpError } from "@postamat/api-client";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  __resetServiceIncidentReporterForTests,
  reportAdminApiFailure,
} from "./service-incident-reporter";

describe("service incident reporter", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    __resetServiceIncidentReporterForTests();
  });

  it("reports network failures with cooldown", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-02-28T12:00:00Z"));

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await reportAdminApiFailure("listIncidents", new TypeError("Failed to fetch"));
    await reportAdminApiFailure("listIncidents", new TypeError("Failed to fetch"));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-02-28T12:02:00Z"));
    await reportAdminApiFailure("listIncidents", new TypeError("Failed to fetch"));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("does not report expected 4xx api errors", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await reportAdminApiFailure("createProduct", new HttpError("bad request", 400));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports 5xx api errors", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    await reportAdminApiFailure("getDashboardSummary", new HttpError("HTTP 503", 503));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const request = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const payload = JSON.parse(String(request.body));
    expect(payload.reason_code).toBe("CORE_API_HTTP_503");
    expect(payload.operation_id).toBe("admin-api:getDashboardSummary");
  });
});
