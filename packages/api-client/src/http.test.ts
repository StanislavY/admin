import { describe, expect, it, vi } from "vitest";
import { HttpClient } from "./http";

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

describe("HttpClient", () => {
  it("returns envelope data for GET requests", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse({
        success: true,
        data: { value: 42 },
        meta: { request_id: "req-1", timestamp: "2026-02-25T00:00:00Z" }
      })
    );

    const client = new HttpClient({
      baseUrl: "http://localhost:8080/",
      defaultHeaders: { Authorization: "Bearer token" }
    });

    vi.stubGlobal("fetch", fetchMock);
    const payload = await client.get<{ value: number }>("/api/v2/admin/dashboard/summary");

    expect(payload.value).toBe(42);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("http://localhost:8080/api/v2/admin/dashboard/summary");
  });

  it("throws HttpError for non-json successful response", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("ok", {
        status: 200,
        headers: { "Content-Type": "text/plain" }
      })
    );

    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpClient({ baseUrl: "http://localhost:8080" });

    await expect(client.get("/api/v2/admin/lockers")).rejects.toMatchObject({
      name: "HttpError",
      message: "Expected JSON response",
      status: 200
    });
  });

  it("throws HttpError with text payload for non-ok response", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("forbidden", {
        status: 403,
        headers: { "Content-Type": "text/plain" }
      })
    );

    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpClient({ baseUrl: "http://localhost:8080" });

    await expect(client.get("/api/v2/admin/lockers")).rejects.toMatchObject({
      name: "HttpError",
      message: "forbidden",
      status: 403
    });
  });

  it("throws HttpError when envelope reports success=false", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: "ADM-ERR-001",
            message: "bad request"
          },
          meta: {
            request_id: "req-2",
            timestamp: "2026-02-25T00:00:00Z"
          }
        },
        400
      )
    );

    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpClient({ baseUrl: "http://localhost:8080" });

    await expect(client.get("/api/v2/admin/lockers")).rejects.toMatchObject({
      name: "HttpError",
      message: "HTTP 400",
      status: 400
    });
  });

  it("returns blob payload and filename for file downloads", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response("archive", {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": 'attachment; filename="postamat-edge-offline.zip"'
        }
      })
    );

    vi.stubGlobal("fetch", fetchMock);
    const client = new HttpClient({ baseUrl: "http://localhost:8080" });

    const payload = await client.postFile("/api/v2/admin/edge-deploy/offline-package", {
      locker_ref: "locker-dev-2"
    });

    expect(payload.file_name).toBe("postamat-edge-offline.zip");
    expect(await payload.blob.text()).toBe("archive");
  });
});
