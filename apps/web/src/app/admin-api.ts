import { createAdminApi, type AdminApi } from "@postamat/api-client";
import { appConfig, buildBearerAuthorizationHeader } from "./config";
import { reportAdminApiFailure } from "./service-incident-reporter";

function createReportedApi(primaryApi: AdminApi): AdminApi {
  return new Proxy(primaryApi, {
    get(target, property, receiver) {
      const targetValue = Reflect.get(target, property, receiver);
      if (typeof targetValue !== "function") {
        return targetValue;
      }

      const operationName = String(property);

      return async (...args: unknown[]) => {
        try {
          return await (targetValue as (...callArgs: unknown[]) => Promise<unknown>).apply(target, args);
        } catch (error) {
          void reportAdminApiFailure(operationName, error);
          throw error;
        }
      };
    },
  }) as AdminApi;
}

function buildRuntimeApi(): AdminApi {
  const authorizationHeader = buildBearerAuthorizationHeader(appConfig.coreAdminApiToken);
  const remoteApi = createAdminApi({
    baseUrl: appConfig.coreApiBaseUrl,
    headers: authorizationHeader ? { Authorization: authorizationHeader } : undefined,
  });

  return createReportedApi(remoteApi);
}

export const adminApi = buildRuntimeApi();
