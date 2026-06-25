import type {
  LockerKioskDisplayCommandStatus,
  LockerKioskDisplayStatus,
} from "@postamat/api-client";
import type { BadgeTone } from "@/lib/status";

export function kioskDisplayStatusLabel(status: LockerKioskDisplayStatus): string {
  switch (status) {
    case "running":
      return "Работает";
    case "inactive":
      return "Остановлен";
    case "failed":
      return "Ошибка";
    case "activating":
      return "Запускается";
    case "deactivating":
      return "Останавливается";
    default:
      return "Неизвестно";
  }
}

export function kioskDisplayStatusTone(status: LockerKioskDisplayStatus): BadgeTone {
  switch (status) {
    case "running":
      return "ok";
    case "activating":
    case "deactivating":
      return "warning";
    case "failed":
      return "critical";
    default:
      return "neutral";
  }
}

export function kioskDisplayCommandStatusLabel(status: LockerKioskDisplayCommandStatus): string {
  switch (status) {
    case "queued":
      return "В очереди";
    case "acked":
      return "Получена агентом";
    case "succeeded":
      return "Выполнена";
    case "failed":
      return "Ошибка";
    case "expired":
      return "Истекла";
    default:
      return status;
  }
}
