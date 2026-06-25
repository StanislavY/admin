import { describe, expect, it } from "vitest";
import {
  kioskDisplayCommandStatusLabel,
  kioskDisplayStatusLabel,
  kioskDisplayStatusTone,
} from "@/lib/kiosk-display";

describe("kiosk-display helpers", () => {
  it("formats kiosk display status for operator UI", () => {
    expect(kioskDisplayStatusLabel("running")).toBe("Работает");
    expect(kioskDisplayStatusLabel("inactive")).toBe("Остановлен");
    expect(kioskDisplayStatusLabel("failed")).toBe("Ошибка");
  });

  it("maps kiosk display status to badge tone", () => {
    expect(kioskDisplayStatusTone("running")).toBe("ok");
    expect(kioskDisplayStatusTone("activating")).toBe("warning");
    expect(kioskDisplayStatusTone("failed")).toBe("critical");
    expect(kioskDisplayStatusTone("unknown")).toBe("neutral");
  });

  it("formats kiosk display command status", () => {
    expect(kioskDisplayCommandStatusLabel("queued")).toBe("В очереди");
    expect(kioskDisplayCommandStatusLabel("acked")).toBe("Получена агентом");
    expect(kioskDisplayCommandStatusLabel("succeeded")).toBe("Выполнена");
  });
});
