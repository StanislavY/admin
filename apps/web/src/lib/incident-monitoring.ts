import type { IncidentListItem } from "@postamat/api-client";

export function isMonitorIncident(incident: IncidentListItem): boolean {
  return incident.source_service === "core-service-health";
}

export function isResolvedMonitorIncident(incident: IncidentListItem): boolean {
  return isMonitorIncident(incident) && incident.status === "resolved";
}

export function isTransientMonitorRecovery(incident: IncidentListItem): boolean {
  return isResolvedMonitorIncident(incident) && (incident.message ?? "").toLowerCase().includes("recovered after retries");
}

export function monitorRecoveryLabel(incident: IncidentListItem): string {
  if (isTransientMonitorRecovery(incident)) {
    return "Кратковременный сбой закрыт";
  }

  return "Сервис восстановлен";
}

export function monitorRecoveryDescription(incident: IncidentListItem): string {
  if (isTransientMonitorRecovery(incident)) {
    return "Сервис уже доступен. Похоже на кратковременную задержку ответа или короткий перезапуск без активной ошибки.";
  }

  return "Мониторинг уже видит сервис восстановленным. Запись сохранена в журнале как история, а не как текущая проблема.";
}

export function monitorRecoveryInlineText(incident: IncidentListItem): string {
  if (isTransientMonitorRecovery(incident)) {
    return "Недавно восстановился после кратковременной задержки или рестарта.";
  }

  return "Недавно восстановился, активной ошибки сейчас нет.";
}
