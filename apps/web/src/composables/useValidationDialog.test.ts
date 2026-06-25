import { describe, expect, it } from "vitest";
import { useValidationDialog } from "@/composables/useValidationDialog";

describe("useValidationDialog", () => {
  it("opens with configured defaults and maps issue messages", () => {
    const dialog = useValidationDialog<"name">({
      defaultTitle: "Не удалось сохранить",
      defaultIntro: "Исправьте поля перед продолжением:",
    });

    dialog.open([{ field: "name", message: "Поле «Имя» обязательно для заполнения." }]);

    expect(dialog.isOpen.value).toBe(true);
    expect(dialog.title.value).toBe("Не удалось сохранить");
    expect(dialog.intro.value).toBe("Исправьте поля перед продолжением:");
    expect(dialog.messages.value).toEqual(["Поле «Имя» обязательно для заполнения."]);
  });

  it("resets dialog state", async () => {
    const dialog = useValidationDialog<"name">();

    dialog.open([{ field: "name", message: "Поле «Имя» обязательно для заполнения." }], {
      title: "Ошибка",
      intro: "Исправьте поле.",
    });
    await dialog.close();
    dialog.reset();

    expect(dialog.isOpen.value).toBe(false);
    expect(dialog.title.value).toBe("Проверьте заполнение полей");
    expect(dialog.intro.value).toBe("Перед сохранением заполните обязательные поля:");
    expect(dialog.messages.value).toEqual([]);
  });
});
