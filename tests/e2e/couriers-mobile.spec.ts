import { expect, test, type Page } from "@playwright/test";
import { installAdminShellMocks } from "./helpers/admin-shell-mocks";

const responseMeta = {
  request_id: "req-courier-mobile",
  timestamp: "2026-04-28T12:00:00Z",
};

function envelope<TData>(data: TData) {
  return {
    success: true,
    data,
    meta: responseMeta,
  };
}

async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Имя сотрудника" }).fill("Playwright Admin");
  await page.getByRole("combobox", { name: "Роль" }).selectOption("admin");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("mobile courier dialog saves rotated access code through in-app confirmation", async ({ page }) => {
  await installAdminShellMocks(page);
  await page.setViewportSize({ width: 390, height: 844 });

  let courierUpdatedAt = "2026-04-28T10:00:00Z";
  let lastPatchedPayload: Record<string, unknown> | null = null;

  const courier = {
    courier_id: "courier-001",
    first_name: "Иван",
    last_name: "Петров",
    full_name: "Иван Петров",
    phone_e164: "+79990001122",
    email: "ivan.petrov@postamat.local",
    status: "active",
    created_at: "2026-04-20T08:10:00Z",
    get updated_at() {
      return courierUpdatedAt;
    },
  };

  await page.route("**/api/v2/admin/couriers**", async (route) => {
    const url = new URL(route.request().url());
    if (!url.pathname.endsWith("/api/v2/admin/couriers")) {
      await route.fallback();
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(envelope({ items: [courier], total: 1 })),
    });
  });

  await page.route("**/api/v2/admin/entities/courier/courier-001**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          card: {
            entity_type: "courier",
            entity_id: courier.courier_id,
            title: courier.full_name,
            subtitle: `Курьер ${courier.courier_id}`,
            fields: {
              status: courier.status,
              phone_e164: courier.phone_e164,
              email: courier.email,
              updated_at: courier.updated_at,
            },
            timeline: [],
            timeline_total: 0,
          },
        }),
      ),
    });
  });

  await page.route("**/api/v2/admin/couriers/courier-001", async (route) => {
    if (route.request().method().toUpperCase() !== "PATCH") {
      await route.fallback();
      return;
    }

    lastPatchedPayload = route.request().postDataJSON() as Record<string, unknown>;
    courierUpdatedAt = "2026-04-28T12:05:00Z";

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          courier_id: courier.courier_id,
          updated_at: courierUpdatedAt,
        }),
      ),
    });
  });

  await loginAsAdmin(page);
  await page.goto("/couriers?courier_dialog=edit&courier_id=courier-001");

  await expect(page.getByRole("heading", { name: /Редактирование/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Сгенерировать код" })).toBeVisible();

  await page.getByRole("button", { name: "Сгенерировать код" }).click();
  await expect(page.getByText("После сохранения этот код заменит предыдущий.")).toBeVisible();

  await page.locator("button[type='submit']").click();
  await expect(page.getByRole("heading", { name: "Подтверждение ротации кода" })).toBeVisible();
  await page.getByRole("button", { name: "Подтвердить и сохранить" }).click();

  await expect(page.getByText("Курьер обновлен. Предыдущий код доступа стал недействительным")).toBeVisible();
  expect(lastPatchedPayload).not.toBeNull();
  expect(String(lastPatchedPayload?.access_code ?? "")).toMatch(/^courier_code:/);
});
