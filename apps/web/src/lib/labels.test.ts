import { describe, expect, it } from "vitest";
import {
  activeStateLabel,
  cellStatusLabel,
  connectivityLabel,
  courierStatusLabel,
  doorStateLabel,
  entityFieldLabel,
  entityTypeLabel,
  incidentSeverityLabel,
  incidentStatusLabel,
  localizedScalarLabel,
  operationStatusLabel,
  operationTypeLabel,
  serviceHealthCheckTypeLabel,
  serviceHealthStatusLabel,
  syncRiskLabel,
} from "./labels";

describe("labels", () => {
  it("returns Russian labels for connectivity and cell states", () => {
    expect(connectivityLabel("online")).toBe("Онлайн");
    expect(cellStatusLabel("blocked")).toBe("Заблокирована");
    expect(doorStateLabel("closed")).toBe("Закрыта");
  });

  it("returns Russian labels for operation and incident states", () => {
    expect(operationTypeLabel("dispense")).toBe("Выдача");
    expect(operationStatusLabel("offline_pending_sync")).toBe("Офлайн, ожидает синхронизации");
    expect(incidentSeverityLabel("critical")).toBe("Критичный");
    expect(incidentStatusLabel("in_progress")).toBe("В работе");
  });

  it("returns Russian labels for courier and generic values", () => {
    expect(courierStatusLabel("disabled")).toBe("Отключен");
    expect(activeStateLabel(true)).toBe("Активен");
    expect(syncRiskLabel("warning")).toBe("Риск");
    expect(serviceHealthStatusLabel("degraded")).toBe("Деградация");
    expect(serviceHealthCheckTypeLabel("postgres")).toBe("PostgreSQL");
    expect(localizedScalarLabel("paid")).toBe("Оплачена");
    expect(localizedScalarLabel("issued")).toBe("Выдано право");
    expect(localizedScalarLabel("true")).toBe("Да");
    expect(localizedScalarLabel("unknown")).toBe("Нет данных");
  });

  it("returns Russian labels for entity metadata", () => {
    expect(entityTypeLabel("locker")).toBe("постамата");
    expect(entityTypeLabel("purchase")).toBe("покупки");
    expect(entityTypeLabel("custom")).toBe("custom");
    expect(entityFieldLabel("door_state")).toBe("Состояние дверцы");
    expect(entityFieldLabel("purchase_status")).toBe("Статус покупки");
    expect(entityFieldLabel("custom_key")).toBe("custom_key");
  });
});
