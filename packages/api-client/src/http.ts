import type { ApiEnvelope, DownloadedAdminFile } from "./contracts";

export interface HttpClientConfig {
  baseUrl: string;
  defaultHeaders?: HeadersInit;
}

export class HttpError extends Error {
  public readonly status: number;
  public readonly payload?: unknown;

  public constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.payload = payload;
  }
}

export class HttpClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: HeadersInit;

  public constructor(config: HttpClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.defaultHeaders = config.defaultHeaders ?? {};
  }

  public async get<TData>(path: string, query?: URLSearchParams): Promise<TData> {
    const querySegment = query && Array.from(query.entries()).length > 0 ? `?${query.toString()}` : "";
    return this.request<TData>(`${path}${querySegment}`, { method: "GET" });
  }

  public async post<TData>(path: string, body: unknown, headers?: HeadersInit): Promise<TData> {
    return this.request<TData>(path, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    });
  }

  public async postForm<TData>(path: string, body: FormData, headers?: HeadersInit): Promise<TData> {
    return this.request<TData>(path, {
      method: "POST",
      body,
      headers,
    });
  }

  public async postFile(path: string, body: unknown, headers?: HeadersInit): Promise<DownloadedAdminFile> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        ...this.defaultHeaders,
        "Content-Type": "application/json",
        ...(headers ?? {}),
      },
    });

    if (!response.ok) {
      const contentType = response.headers.get("Content-Type") ?? "";
      const isJson = contentType.includes("application/json");
      const payload = isJson ? await response.json() : await response.text();
      const message = typeof payload === "string" ? payload : `HTTP ${response.status}`;
      throw new HttpError(message, response.status, payload);
    }

    return {
      blob: await response.blob(),
      file_name: extractResponseFilename(response.headers),
      headers: response.headers,
    };
  }

  public async patch<TData>(path: string, body: unknown, headers?: HeadersInit): Promise<TData> {
    return this.request<TData>(path, {
      method: "PATCH",
      body: JSON.stringify(body),
      headers: {
        "Content-Type": "application/json",
        ...headers,
      },
    });
  }

  public async delete<TData>(path: string, headers?: HeadersInit): Promise<TData> {
    return this.request<TData>(path, {
      method: "DELETE",
      headers,
    });
  }

  private async request<TData>(path: string, init: RequestInit): Promise<TData> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        ...this.defaultHeaders,
        ...(init.headers ?? {}),
      },
    });

    const contentType = response.headers.get("Content-Type") ?? "";
    const isJson = contentType.includes("application/json");
    const payload = isJson ? await response.json() : await response.text();

    if (!response.ok) {
      const message = typeof payload === "string" ? payload : `HTTP ${response.status}`;
      throw new HttpError(message, response.status, payload);
    }

    if (!isJson) {
      throw new HttpError("Expected JSON response", response.status, payload);
    }

    const envelope = payload as ApiEnvelope<TData>;

    if (!envelope.success) {
      const message = envelope.error?.message ?? "Unexpected API failure";
      throw new HttpError(message, response.status, envelope);
    }

    return envelope.data;
  }
}

function extractResponseFilename(headers: Headers): string | null {
  const contentDisposition = headers.get("Content-Disposition") ?? headers.get("content-disposition") ?? "";
  if (!contentDisposition.trim()) {
    return null;
  }

  const utf8Match = contentDisposition.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }

  const quotedMatch = contentDisposition.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) {
    return quotedMatch[1].trim();
  }

  const plainMatch = contentDisposition.match(/filename\s*=\s*([^;]+)/i);
  if (plainMatch?.[1]) {
    return plainMatch[1].trim();
  }

  return null;
}
