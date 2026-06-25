import { expect, test, type Page } from "@playwright/test";
import { installAdminShellMocks } from "./helpers/admin-shell-mocks";

async function loginAsOperator(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Имя сотрудника" }).fill("Playwright Operator");
  await page.getByRole("combobox", { name: "Роль" }).selectOption("operator");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test("dashboard shows section loaders while secondary data is still loading", async ({ page }) => {
  await installAdminShellMocks(page, {
    delaysMs: {
      serviceHealth: 1200,
      lockers: 1200,
      incidents: 1200,
    },
  });

  await loginAsOperator(page);

  await expect(page.getByText("Собираем статусы сервисов...")).toBeVisible();
  await expect(page.getByText("Загружаем список онлайн-точек...")).toBeVisible();
  await expect(page.getByText("Загружаем инциденты мониторинга...")).toBeVisible();
  await expect(page.getByText("Загружаем инциденты сервисов...")).toBeVisible();

  await expect(page.getByText("core-api").first()).toBeVisible();
  await expect(page.getByText("locker-dev-1").first()).toBeVisible();
});

test("dashboard keeps loaded content visible during refresh", async ({ page }) => {
  await installAdminShellMocks(page, {
    delaysMs: {
      serviceHealth: 1500,
      lockers: 1500,
      incidents: 1500,
    },
  });

  await loginAsOperator(page);

  await expect(page.getByText("core-api").first()).toBeVisible();
  await expect(page.getByText("locker-dev-1").first()).toBeVisible();

  const refreshControl = page.getByTestId("global-refresh-control");
  await refreshControl.click();

  await expect(refreshControl).toBeDisabled();
  await expect(page.getByText("core-api").first()).toBeVisible();
  await expect(page.getByText("locker-dev-1").first()).toBeVisible();
});
