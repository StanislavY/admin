import { mkdirSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { installAdminShellMocks } from "./helpers/admin-shell-mocks";

const artifactDir = path.resolve(process.cwd(), "artifacts/playwright");

async function loginAsOperator(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Имя сотрудника" }).fill("Playwright Operator");
  await page.getByRole("combobox", { name: "Роль" }).selectOption("operator");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function ensureArtifactDir(): Promise<void> {
  mkdirSync(artifactDir, { recursive: true });
}

test.beforeEach(async ({ page }) => {
  await installAdminShellMocks(page);
});

test("mobile shell keeps all menu items reachable and readable", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsOperator(page);

  const mobileNav = page.getByTestId("mobile-nav");
  await expect(mobileNav).toBeVisible();
  await expect(page.getByTestId("mobile-nav-item-dashboard")).toContainText("Сводка");
  await expect(page.getByTestId("mobile-nav-item-operations")).toContainText("Операции");
  await expect(page.getByTestId("mobile-nav-item-incidents")).toContainText("Инциденты");

  const rightMostItem = page.getByTestId("mobile-nav-item-couriers");
  await expect(rightMostItem).toBeVisible();
  await rightMostItem.click();
  await expect(page).toHaveURL(/\/couriers/);

  await page.goto("/dashboard");
  await page.screenshot({
    path: path.join(artifactDir, "admin-dashboard-mobile-390.png"),
    fullPage: true,
  });
});

test("very narrow shell still keeps right-most item clickable", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 340, height: 780 });
  await loginAsOperator(page);

  const mobileNav = page.getByTestId("mobile-nav");
  await expect(mobileNav).toBeVisible();
  await expect(page.getByTestId("mobile-nav-item-operations")).toContainText("Опер.");

  const rightMostItem = page.getByTestId("mobile-nav-item-couriers");
  await expect(rightMostItem).toBeVisible();
  await rightMostItem.click();
  await expect(page).toHaveURL(/\/couriers/);

  await page.goto("/dashboard");
  await page.screenshot({
    path: path.join(artifactDir, "admin-dashboard-mobile-340.png"),
    fullPage: true,
  });
});

test("dashboard content stays within iPhone XR viewport", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 414, height: 896 });
  await loginAsOperator(page);
  await expect(page.locator("main")).not.toContainText("Failed to fetch");

  const widths = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    rootScrollWidth: document.documentElement.scrollWidth,
  }));

  expect(widths.rootScrollWidth).toBeLessThanOrEqual(widths.viewportWidth);

  const servicesAgentsHeader = page.getByRole("heading", { name: "Инциденты от сервисов и агентов" });
  await expect(servicesAgentsHeader).toBeVisible();

  const lastShortcut = page.getByRole("link", { name: "storefront-web" });
  await expect(lastShortcut).toBeVisible();

  const lastShortcutBounds = await lastShortcut.boundingBox();
  expect(lastShortcutBounds).not.toBeNull();
  if (!lastShortcutBounds) {
    throw new Error("Service incidents shortcut is not rendered.");
  }

  expect(lastShortcutBounds.x).toBeGreaterThanOrEqual(0);
  expect(lastShortcutBounds.x + lastShortcutBounds.width).toBeLessThanOrEqual(widths.viewportWidth);

  await expect(page.getByText("locker-dev-1").first()).toBeVisible();
  await expect(page.getByText("locker-dev-2").first()).toBeVisible();

  const edgeLockerCards = page.locator("[data-testid^='edge-locker-health-card-']");
  await expect(edgeLockerCards).toHaveCount(2);
  await expect(page.getByTestId("edge-locker-health-card-locker-dev-1")).toContainText("Агент");
  await expect(page.getByTestId("edge-locker-health-card-locker-dev-1")).toContainText("UI");
  await expect(page.getByTestId("edge-locker-health-block")).not.toContainText("edge-ui-display");
  await expect(page.getByTestId("edge-locker-health-block")).not.toContainText("edge-agent");

  const edgeBlockBox = await page.getByTestId("edge-locker-health-block").boundingBox();
  const serviceTableBox = await page.locator("table").first().boundingBox();
  expect(edgeBlockBox).not.toBeNull();
  expect(serviceTableBox).not.toBeNull();
  if (!edgeBlockBox || !serviceTableBox) {
    throw new Error("Edge locker block or service table is not rendered.");
  }

  expect(edgeBlockBox.y).toBeLessThan(serviceTableBox.y);

  await page.screenshot({
    path: path.join(artifactDir, "admin-dashboard-mobile-414.png"),
    fullPage: true,
  });
});

test("desktop shell uses full labels on wide layout", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 1440, height: 1024 });
  await loginAsOperator(page);

  const desktopNav = page.getByTestId("desktop-nav");
  await expect(desktopNav).toBeVisible();
  await expect(page.getByTestId("desktop-nav-item-dashboard")).toContainText("Сводка");
  await expect(page.getByTestId("desktop-nav-item-operations")).toContainText("Операции");
  await expect(page.getByTestId("desktop-nav-item-incidents")).toContainText("Инциденты");

  await page.screenshot({
    path: path.join(artifactDir, "admin-dashboard-desktop-1440.png"),
    fullPage: true,
  });
});

test("global header events and timer refresh controls work across pages", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsOperator(page);

  const refreshControl = page.getByTestId("global-refresh-control");
  await expect(refreshControl).toBeVisible();
  await expect(refreshControl).toContainText(/\d+с/);

  const eventsToggle = page.getByTestId("global-events-toggle");
  await expect(eventsToggle).toBeVisible();
  await expect(page.getByRole("button", { name: "Обновить" })).toHaveCount(0);

  await page.goto("/lockers");
  await expect(page).toHaveURL(/\/lockers/);

  await expect(page.locator("main")).not.toContainText("Failed to fetch");
  await expect(page.getByRole("heading", { name: "Список постаматов" })).toBeVisible();
  await expect(page.getByTestId("global-refresh-control")).toBeVisible();
  await expect(page.getByTestId("global-events-toggle")).toBeVisible();
  await page.getByRole("button", { name: /LKR-001/ }).click();
  await expect(page.locator("[data-testid^='cell-matrix-card-']").first()).toBeVisible();

  const matrixSection = page.locator("section").filter({ hasText: "Матрица ячеек" }).first();
  await expect(matrixSection).toContainText("Матрица ячеек");
  await expect(matrixSection).toContainText("готова / выдана");
  await expect(matrixSection).toContainText("outbound control plane");

  await eventsToggle.click();

  const eventsPanel = page.getByTestId("global-events-panel");
  await expect(eventsPanel).toBeVisible();
  await expect(eventsPanel).toContainText("Активные события");
  await expect(eventsPanel).toContainText("storefront-web недоступен");

  await page.screenshot({
    path: path.join(artifactDir, "admin-lockers-mobile-390.png"),
    fullPage: true,
  });
});

test("mobile header wraps action buttons and keeps logout within viewport", async ({ page }) => {
  await ensureArtifactDir();
  await page.setViewportSize({ width: 390, height: 844 });
  await loginAsOperator(page);

  const brand = page.getByText("Панель Postamat");
  const logoutButton = page.getByRole("button", { name: "Выйти" });

  await expect(brand).toBeVisible();
  await expect(logoutButton).toBeVisible();

  const viewportWidth = await page.evaluate(() => window.innerWidth);
  const rootScrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);

  expect(rootScrollWidth).toBeLessThanOrEqual(viewportWidth);

  const logoutBounds = await logoutButton.boundingBox();
  expect(logoutBounds).not.toBeNull();
  if (!logoutBounds) {
    throw new Error("Logout button is not rendered.");
  }

  expect(logoutBounds.x).toBeGreaterThanOrEqual(0);
  expect(logoutBounds.x + logoutBounds.width).toBeLessThanOrEqual(viewportWidth);

  await page.screenshot({
    path: path.join(artifactDir, "admin-dashboard-header-mobile-390.png"),
    clip: { x: 0, y: 0, width: 390, height: 220 },
  });
});
