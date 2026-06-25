import { expect, test, type Page } from "@playwright/test";
import { installAdminShellMocks } from "./helpers/admin-shell-mocks";

async function login(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Имя сотрудника" }).fill("Stage Operator");
  await page.getByRole("combobox", { name: "Роль" }).selectOption("admin");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.beforeEach(async ({ page }) => {
  await installAdminShellMocks(page);
  await login(page);
});

test("stage lockers route renders cell matrix cards", async ({ page }) => {
  await page.goto("/lockers");
  await expect(page).toHaveURL(/\/lockers/);
  await expect(page.locator("main")).not.toContainText("Failed to fetch");
  await page.getByRole("button", { name: /LKR-001/ }).click();
  await expect(page.getByRole("heading", { name: "Матрица ячеек · LKR-001" })).toBeVisible();
  await expect(page.locator("[data-testid^='cell-matrix-card-']").first()).toBeVisible();
});

test("stage lockers route shows buyer qr in cell dialog", async ({ page }) => {
  await page.goto("/lockers");
  await expect(page).toHaveURL(/\/lockers/);

  await page.getByRole("button", { name: /LKR-001/ }).click();
  await page.locator("[data-testid^='cell-matrix-card-']").first().click();

  const dialog = page.getByRole("dialog", { name: "Карточка ячейки · LKR-001 / #1" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("QR-код покупателя");
  await expect(dialog).toContainText("Публичная витрина");
  await expect(dialog).toContainText("cell_id=C01");
  await expect(dialog).toContainText("locker_id=locker-001");
});

test("stage lockers route creates and updates locker with hardware target", async ({ page }) => {
  await page.goto("/lockers");
  await expect(page).toHaveURL(/\/lockers/);

  await page.getByRole("button", { name: "Добавить постамат" }).click();
  await page.getByPlaceholder("locker-dev-2").fill("locker-dev-9");
  await page.getByPlaceholder("Hardware Lab, Orange Pi").first().fill("Hardware Lab, Test Bench");
  await page.getByPlaceholder("192.168.31.6").first().fill("192.168.31.9");
  await page.getByRole("button", { name: "Сохранить постамат" }).click();

  await expect(page.getByText(/Постамат locker-dev-9 добавлен\./)).toBeVisible();
  await expect(page.getByText("hardware target: http://192.168.31.9:8090")).toBeVisible();

  await page.getByPlaceholder("Hardware Lab, Orange Pi").nth(1).fill("Hardware Lab, Shelf B");
  await page.getByPlaceholder("192.168.31.6").nth(1).fill("https://192.168.31.9:8443");
  await page.getByRole("button", { name: "Сохранить подключение" }).click();

  await expect(page.getByText("Настройки постамата locker-dev-9 сохранены.")).toBeVisible();
  await expect(page.getByText("hardware target: https://192.168.31.9:8443")).toBeVisible();
});

test("stage incident journal route resolves help markdown imports", async ({ page }) => {
  await page.goto("/incidents/journal");
  await expect(page).toHaveURL(/\/incidents\/journal/);
  await expect(page.getByRole("heading", { name: "AD-05A · Журнал инцидентов" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("plugin:vite:import-analysis");
  await expect(page.locator("body")).not.toContainText("Failed to resolve import");
});

test("stage purchases route shows buyer-safe actions in purchase dialog", async ({ page }) => {
  await page.goto("/purchases");
  await expect(page).toHaveURL(/\/purchases/);

  await page.getByRole("button", { name: /PMT-/ }).first().click();

  const dialog = page.getByRole("dialog", {
    name: /Карточка покупки · PMT-/,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Операторская классификация");
  await expect(dialog).toContainText("Право выдачи выпущено, товар не выдан");
  await expect(
    dialog.getByRole("button", { name: "Открыть buyer-safe статус" }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Открыть helper восстановления" }),
  ).toBeVisible();
});

test("stage lockers route downloads offline edge package from nested deploy dialog", async ({ page }) => {
  await page.route("**/api/v2/admin/edge-deploy/offline-package", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/zip",
      headers: {
        "Content-Disposition": 'attachment; filename="postamat-edge-offline-LKR-001.zip"',
        "X-Postamat-Locker-Ref": "LKR-001",
      },
      body: Buffer.from("mock-offline-package"),
    });
  });

  await page.goto("/lockers");
  await expect(page).toHaveURL(/\/lockers/);

  await page.getByRole("button", { name: "Установка / обновление Edge" }).click();
  const deployDialog = page.getByRole("dialog", { name: "Edge: установить, обновить, удалить" });
  await expect(deployDialog).toBeVisible();

  const lockerCombobox = deployDialog.getByRole("combobox", { name: /Постамат \(hardware Orange Pi\)/ });
  await lockerCombobox.fill("LKR-001");
  await deployDialog.locator("#edge-deploy-locker-picker button", { hasText: "LKR-001" }).click();

  await deployDialog.getByRole("button", { name: "Offline установка" }).click();
  const offlineDialog = page.getByRole("dialog", { name: "Offline установка Edge" });
  await expect(offlineDialog).toBeVisible();
  await expect(page).toHaveURL(/edge_deploy_dialog=1/);
  await expect(page).toHaveURL(/edge_deploy_offline_dialog=1/);

  const downloadPromise = page.waitForEvent("download");
  await offlineDialog.getByRole("button", { name: "Скачать архив" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("postamat-edge-offline-LKR-001.zip");
  await expect(offlineDialog).toContainText("Архив скачан: postamat-edge-offline-LKR-001.zip.");

  await offlineDialog.getByRole("button", { name: "Закрыть", exact: true }).click();
  await expect(offlineDialog).not.toBeVisible();
  await expect(deployDialog).toBeVisible();
  await expect(page).toHaveURL(/edge_deploy_dialog=1/);
  await expect(page).not.toHaveURL(/edge_deploy_offline_dialog=1/);
});
