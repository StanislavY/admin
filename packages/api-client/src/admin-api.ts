import type {
  AckIncidentResponse,
  CourierMutateResponse,
  CouriersQuery,
  CouriersResponse,
  CreateLockerPayload,
  CreateLockerResponse,
  CellsQuery,
  CellsResponse,
  CellExpectedProductMutateResponse,
  CellLoadingAcceptanceMutateResponse,
  CommentCreateResponse,
  CreateCourierPayload,
  CreateCommentPayload,
  CreateLockerKioskDisplayCommandPayload,
  CreateProductPayload,
  DashboardSummaryResponse,
  DeleteLockerResponse,
  EdgeDeployPrecheckPayload,
  EdgeDeployPrecheckResponse,
  EdgeDeploySessionResponse,
  HardwareConfigValidationResponse,
  LockerHardwareConfigResponse,
  LockerEdgeDeployPayload,
  LockerEdgeDeployResponse,
  ServiceHealthQuery,
  ServiceHealthResponse,
  EntityCardResponse,
  EntityCardQuery,
  IncidentsQuery,
  IncidentsResponse,
  LockersQuery,
  LockersResponse,
  CreateEdgeDeploySessionPayload,
  DownloadedAdminFile,
  EdgeOfflinePackagePayload,
  LockerEngineerPasswordUpdateResponse,
  LockerKioskDisplayCommandResponse,
  LockerKioskDisplayResponse,
  ManualOpenCellResponse,
  OperationsQuery,
  OperationsResponse,
  PurchasesQuery,
  PurchasesResponse,
  ProductMutateResponse,
  ProductImageUploadResponse,
  ProductsQuery,
  ProductsResponse,
  SyncQueuesQuery,
  SyncQueuesResponse,
  ResolveLockerHardwareConflictPayload,
  UpdateLockerEngineerPasswordPayload,
  UpdateCourierPayload,
  UpdateCellExpectedProductPayload,
  UpdateCellLoadingAcceptancePayload,
  UpdateLockerHardwareConfigPayload,
  UpdateLockerPayload,
  UpdateLockerResponse,
  UpdateProductPayload,
} from "./contracts";
import { HttpClient } from "./http";
import { buildQueryString, randomIdempotencyKey } from "./utils";

export interface AdminApi {
  getDashboardSummary(): Promise<DashboardSummaryResponse>;
  listServiceHealth(query?: ServiceHealthQuery): Promise<ServiceHealthResponse>;
  listLockers(query?: LockersQuery): Promise<LockersResponse>;
  createLocker(payload: CreateLockerPayload, idempotencyKey?: string): Promise<CreateLockerResponse>;
  updateLocker(lockerRef: string, payload: UpdateLockerPayload, idempotencyKey?: string): Promise<UpdateLockerResponse>;
  deleteLocker(lockerRef: string, idempotencyKey?: string): Promise<DeleteLockerResponse>;
  listLockerCells(lockerRef: string, query?: Omit<CellsQuery, "locker_ref">): Promise<CellsResponse>;
  listCells(query?: CellsQuery): Promise<CellsResponse>;
  listOperations(query?: OperationsQuery): Promise<OperationsResponse>;
  listPurchases(query?: PurchasesQuery): Promise<PurchasesResponse>;
  listIncidents(query?: IncidentsQuery): Promise<IncidentsResponse>;
  listSyncQueues(query?: SyncQueuesQuery): Promise<SyncQueuesResponse>;
  listProducts(query?: ProductsQuery): Promise<ProductsResponse>;
  createProduct(payload: CreateProductPayload, idempotencyKey?: string): Promise<ProductMutateResponse>;
  uploadProductImage(file: File): Promise<ProductImageUploadResponse>;
  updateProduct(productId: string, payload: UpdateProductPayload, idempotencyKey?: string): Promise<ProductMutateResponse>;
  deleteProduct(productId: string, idempotencyKey?: string): Promise<ProductMutateResponse>;
  listCouriers(query?: CouriersQuery): Promise<CouriersResponse>;
  createCourier(payload: CreateCourierPayload, idempotencyKey?: string): Promise<CourierMutateResponse>;
  updateCourier(courierId: string, payload: UpdateCourierPayload, idempotencyKey?: string): Promise<CourierMutateResponse>;
  getEntityCard(entityType: string, id: string, query?: EntityCardQuery): Promise<EntityCardResponse>;
  getLockerHardwareConfig(lockerRef: string): Promise<LockerHardwareConfigResponse>;
  validateLockerHardwareConfig(lockerRef: string, payload: UpdateLockerHardwareConfigPayload): Promise<HardwareConfigValidationResponse>;
  updateLockerHardwareConfig(lockerRef: string, payload: UpdateLockerHardwareConfigPayload): Promise<LockerHardwareConfigResponse>;
  refreshLockerHardwareFromEdge(lockerRef: string): Promise<LockerHardwareConfigResponse>;
  applyLockerHardwareConfig(lockerRef: string): Promise<LockerHardwareConfigResponse>;
  resolveLockerHardwareConflict(lockerRef: string, payload: ResolveLockerHardwareConflictPayload): Promise<LockerHardwareConfigResponse>;
  getLockerKioskDisplay(lockerRef: string): Promise<LockerKioskDisplayResponse>;
  createLockerKioskDisplayCommand(
    lockerRef: string,
    payload: CreateLockerKioskDisplayCommandPayload,
    idempotencyKey?: string,
  ): Promise<LockerKioskDisplayCommandResponse>;
  updateLockerEngineerPassword(
    lockerRef: string,
    payload: UpdateLockerEngineerPasswordPayload,
    idempotencyKey?: string,
  ): Promise<LockerEngineerPasswordUpdateResponse>;
  deployLockerEdge(lockerRef: string, payload: LockerEdgeDeployPayload): Promise<LockerEdgeDeployResponse>;
  precheckEdgeDeploy(payload: EdgeDeployPrecheckPayload): Promise<EdgeDeployPrecheckResponse>;
  downloadEdgeOfflinePackage(payload: EdgeOfflinePackagePayload): Promise<DownloadedAdminFile>;
  createEdgeDeploySession(payload: CreateEdgeDeploySessionPayload): Promise<EdgeDeploySessionResponse>;
  getEdgeDeploySession(sessionId: string): Promise<EdgeDeploySessionResponse>;
  terminateEdgeDeploySession(sessionId: string): Promise<EdgeDeploySessionResponse>;
  openEdgeDeployShell(sessionId: string): Promise<EdgeDeploySessionResponse>;
  updateCellExpectedProduct(
    cellId: string,
    payload: UpdateCellExpectedProductPayload,
    idempotencyKey?: string,
  ): Promise<CellExpectedProductMutateResponse>;
  updateCellLoadingAcceptance(
    cellId: string,
    payload: UpdateCellLoadingAcceptancePayload,
    idempotencyKey?: string,
  ): Promise<CellLoadingAcceptanceMutateResponse>;
  manualOpenCell(cellId: string, reason: string, idempotencyKey?: string): Promise<ManualOpenCellResponse>;
  ackIncident(incidentId: string, note: string, idempotencyKey?: string): Promise<AckIncidentResponse>;
  addComment(payload: CreateCommentPayload, idempotencyKey?: string): Promise<CommentCreateResponse>;
}

export interface AdminApiConfig {
  baseUrl: string;
  headers?: HeadersInit;
}

export function createAdminApi(config: AdminApiConfig): AdminApi {
  const http = new HttpClient({
    baseUrl: config.baseUrl,
    defaultHeaders: config.headers,
  });

  return {
    getDashboardSummary: () => http.get<DashboardSummaryResponse>("/api/v2/admin/dashboard/summary"),
    listServiceHealth: (query) =>
      http.get<ServiceHealthResponse>("/api/v2/admin/service-health", buildQueryString(query ?? {})),
    listLockers: (query) => http.get<LockersResponse>("/api/v2/admin/lockers", buildQueryString(query ?? {})),
    createLocker: (payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<CreateLockerResponse>(
        "/api/v2/admin/lockers",
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    updateLocker: (lockerRef, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.patch<UpdateLockerResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    deleteLocker: (lockerRef, idempotencyKey = randomIdempotencyKey()) =>
      http.delete<DeleteLockerResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}`,
        { "Idempotency-Key": idempotencyKey },
      ),
    listLockerCells: (lockerRef, query) =>
      http.get<CellsResponse>(`/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/cells`, buildQueryString(query ?? {})),
    listCells: (query) => http.get<CellsResponse>("/api/v2/admin/cells", buildQueryString(query ?? {})),
    listOperations: (query) =>
      http.get<OperationsResponse>("/api/v2/admin/operations", buildQueryString(query ?? {})),
    listPurchases: (query) =>
      http.get<PurchasesResponse>("/api/v2/admin/purchases", buildQueryString(query ?? {})),
    listIncidents: (query) => http.get<IncidentsResponse>("/api/v2/admin/incidents", buildQueryString(query ?? {})),
    listSyncQueues: (query) =>
      http.get<SyncQueuesResponse>("/api/v2/admin/sync/queues", buildQueryString(query ?? {})),
    listProducts: (query) => http.get<ProductsResponse>("/api/v2/admin/products", buildQueryString(query ?? {})),
    createProduct: (payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<ProductMutateResponse>(
        "/api/v2/admin/products",
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    uploadProductImage: (file) => {
      const body = new FormData();
      body.set("file", file, file.name);
      return http.postForm<ProductImageUploadResponse>("/api/v2/admin/media/product-images", body);
    },
    updateProduct: (productId, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.patch<ProductMutateResponse>(
        `/api/v2/admin/products/${encodeURIComponent(productId)}`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    deleteProduct: (productId, idempotencyKey = randomIdempotencyKey()) =>
      http.delete<ProductMutateResponse>(
        `/api/v2/admin/products/${encodeURIComponent(productId)}`,
        { "Idempotency-Key": idempotencyKey },
      ),
    listCouriers: (query) => http.get<CouriersResponse>("/api/v2/admin/couriers", buildQueryString(query ?? {})),
    createCourier: (payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<CourierMutateResponse>(
        "/api/v2/admin/couriers",
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    updateCourier: (courierId, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.patch<CourierMutateResponse>(
        `/api/v2/admin/couriers/${encodeURIComponent(courierId)}`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    getEntityCard: (entityType, id, query) =>
      http.get<EntityCardResponse>(
        `/api/v2/admin/entities/${encodeURIComponent(entityType)}/${encodeURIComponent(id)}`,
        buildQueryString(query ?? {}),
      ),
    getLockerHardwareConfig: (lockerRef) =>
      http.get<LockerHardwareConfigResponse>(`/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config`),
    validateLockerHardwareConfig: (lockerRef, payload) =>
      http.post<HardwareConfigValidationResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config/validate`,
        payload,
      ),
    updateLockerHardwareConfig: (lockerRef, payload) =>
      http.post<LockerHardwareConfigResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config`,
        payload,
      ),
    refreshLockerHardwareFromEdge: (lockerRef) =>
      http.post<LockerHardwareConfigResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config/refresh-edge`,
        {},
      ),
    applyLockerHardwareConfig: (lockerRef) =>
      http.post<LockerHardwareConfigResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config/apply`,
        {},
      ),
    resolveLockerHardwareConflict: (lockerRef, payload) =>
      http.post<LockerHardwareConfigResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/hardware-config/resolve-conflict`,
        payload,
      ),
    getLockerKioskDisplay: (lockerRef) =>
      http.get<LockerKioskDisplayResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/kiosk-display`,
      ),
    createLockerKioskDisplayCommand: (lockerRef, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<LockerKioskDisplayCommandResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/kiosk-display/commands`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    updateLockerEngineerPassword: (lockerRef, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<LockerEngineerPasswordUpdateResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/engineer-password`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    deployLockerEdge: (lockerRef, payload) =>
      http.post<LockerEdgeDeployResponse>(
        `/api/v2/admin/lockers/${encodeURIComponent(lockerRef)}/edge-deploy`,
        payload,
      ),
    precheckEdgeDeploy: (payload) =>
      http.post<EdgeDeployPrecheckResponse>(
        "/api/v2/admin/edge-deploy/precheck",
        payload,
      ),
    downloadEdgeOfflinePackage: (payload) =>
      http.postFile(
        "/api/v2/admin/edge-deploy/offline-package",
        payload,
      ),
    createEdgeDeploySession: (payload) =>
      http.post<EdgeDeploySessionResponse>(
        "/api/v2/admin/edge-deploy/sessions",
        payload,
      ),
    getEdgeDeploySession: (sessionId) =>
      http.get<EdgeDeploySessionResponse>(
        `/api/v2/admin/edge-deploy/sessions/${encodeURIComponent(sessionId)}`,
      ),
    terminateEdgeDeploySession: (sessionId) =>
      http.post<EdgeDeploySessionResponse>(
        `/api/v2/admin/edge-deploy/sessions/${encodeURIComponent(sessionId)}/terminate`,
        {},
      ),
    openEdgeDeployShell: (sessionId) =>
      http.post<EdgeDeploySessionResponse>(
        `/api/v2/admin/edge-deploy/sessions/${encodeURIComponent(sessionId)}/shell`,
        {},
      ),
    updateCellExpectedProduct: (cellId, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.patch<CellExpectedProductMutateResponse>(
        `/api/v2/admin/cells/${encodeURIComponent(cellId)}/expected-product`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    updateCellLoadingAcceptance: (cellId, payload, idempotencyKey = randomIdempotencyKey()) =>
      http.patch<CellLoadingAcceptanceMutateResponse>(
        `/api/v2/admin/cells/${encodeURIComponent(cellId)}/loading-acceptance`,
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
    manualOpenCell: (cellId, reason, idempotencyKey = randomIdempotencyKey()) =>
      http.post<ManualOpenCellResponse>(
        `/api/v2/admin/cells/${encodeURIComponent(cellId)}/manual-open`,
        { reason },
        { "Idempotency-Key": idempotencyKey },
      ),
    ackIncident: (incidentId, note, idempotencyKey = randomIdempotencyKey()) =>
      http.post<AckIncidentResponse>(
        `/api/v2/admin/incidents/${encodeURIComponent(incidentId)}/ack`,
        { note },
        { "Idempotency-Key": idempotencyKey },
      ),
    addComment: (payload, idempotencyKey = randomIdempotencyKey()) =>
      http.post<CommentCreateResponse>(
        "/api/v2/admin/comments",
        payload,
        { "Idempotency-Key": idempotencyKey },
      ),
  };
}
