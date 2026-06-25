import { Buffer } from "node:buffer";
import { expect, test, type Page } from "@playwright/test";

const landscapeProductImageSvg = Buffer.from(
  [
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="90" viewBox="0 0 160 90">',
    '<rect width="160" height="90" fill="#99f6e4"/>',
    '<rect x="16" y="14" width="128" height="62" rx="12" fill="#0f766e"/>',
    '<circle cx="48" cy="45" r="12" fill="#f8fafc"/>',
    '<rect x="72" y="32" width="48" height="8" rx="4" fill="#ccfbf1"/>',
    '<rect x="72" y="48" width="34" height="8" rx="4" fill="#99f6e4"/>',
    "</svg>",
  ].join(""),
);

function envelope<TData>(data: TData) {
  return {
    success: true,
    data,
    meta: {
      request_id: "req-e2e-products",
      timestamp: "2026-03-02T00:00:00Z",
    },
  };
}

async function login(page: Page, role: "admin" | "operator" = "admin"): Promise<void> {
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Имя сотрудника" }).fill("Playwright User");
  await page.getByRole("combobox", { name: "Роль" }).selectOption(role);
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function openCreateProductDialog(page: Page): Promise<void> {
  await page.goto("/products");
  await expect(page).toHaveURL(/\/products/);
  await page.getByRole("button", { name: "Новый товар" }).click();
  await expect(page.getByRole("heading", { name: "Создание товара" })).toBeVisible();
}

test("barcode auto-recognition opens success dialog and fills barcode field", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeBarcodeDetector {
      public static async getSupportedFormats(): Promise<string[]> {
        return ["ean_13"];
      }

      public async detect(): Promise<Array<{ rawValue: string }>> {
        return [{ rawValue: "8717644277539" }];
      }
    }

    (window as Window & { BarcodeDetector?: unknown }).BarcodeDetector = FakeBarcodeDetector;
  });

  await login(page, "admin");
  await openCreateProductDialog(page);

  await page.getByRole("button", { name: "Загрузить фото штрихкода" }).click();

  const barcodeWorkspaceDialog = page.getByRole("dialog", { name: "Фото штрихкода и выделение области" });
  await expect(barcodeWorkspaceDialog).toBeVisible();

  const barcodePhotoInput = barcodeWorkspaceDialog.locator("input[type='file'][capture='environment']");
  await expect(barcodePhotoInput).toBeVisible();

  await barcodePhotoInput.setInputFiles({
    name: "barcode-photo.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7+X+QAAAAASUVORK5CYII=", "base64"),
  });

  const successDialog = page.getByRole("dialog", { name: "Штрихкод успешно распознан" });
  await expect(successDialog).toBeVisible();
  await expect(successDialog).toContainText("8717644277539");
  await expect(barcodeWorkspaceDialog).toBeHidden();
  await successDialog.getByRole("button", { name: "Понятно" }).click();
  await expect(successDialog).toBeHidden();

  await expect(page.getByRole("textbox", { name: "Штрихкод (EAN-13)" })).toHaveValue("8717644277539");
});

test("product image upload opens crop dialog and keeps preview in 4:3 without manual selection", async ({ page }) => {
  await page.route("**/api/v2/admin/media/product-images", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          image_url: "/media/products/e2e-crop-asset",
          thumb_url: "/media/products/e2e-crop-asset?variant=thumb",
          large_url: "/media/products/e2e-crop-asset?variant=large",
        }),
      ),
    });
  });

  await login(page, "admin");
  await openCreateProductDialog(page);

  const createDialog = page.getByRole("dialog", { name: "Создание товара" });
  const productPhotoInput = createDialog.locator("input[type='file'][accept='image/*'][capture='environment']");
  await expect(productPhotoInput).toBeVisible();

  await productPhotoInput.setInputFiles({
    name: "product-photo.svg",
    mimeType: "image/svg+xml",
    buffer: landscapeProductImageSvg,
  });

  const cropDialog = page.getByRole("dialog", { name: "Crop фото товара" });
  await expect(cropDialog).toBeVisible();
  await expect(cropDialog.locator("canvas")).toBeVisible();
  await expect(cropDialog).not.toContainText("Редактор изображения не инициализирован");

  await cropDialog.getByRole("button", { name: "Применить crop" }).click();
  await expect(cropDialog).toBeHidden();

  const previewImage = page.getByAltText("Предпросмотр изображения товара");
  await expect(previewImage).toBeVisible();
  await expect(previewImage).toHaveJSProperty("naturalWidth", 1200);

  const previewAspectRatio = await previewImage.evaluate((element) => getComputedStyle(element).aspectRatio);
  expect(previewAspectRatio).toBe("4 / 3");
});

test("create product saves auto-crop for landscape image without backend validation error", async ({ page }) => {
  let capturedCreatePayload: Record<string, unknown> | null = null;

  await page.route("**/api/v2/admin/media/product-images", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          image_url: "/media/products/e2e-save-crop-asset",
          thumb_url: "/media/products/e2e-save-crop-asset?variant=thumb",
          large_url: "/media/products/e2e-save-crop-asset?variant=large",
        }),
      ),
    });
  });

  await page.route("**/api/v2/admin/products", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }

    capturedCreatePayload = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          product_id: "product-e2e-auto-crop",
          updated_at: "2026-03-13T17:00:00Z",
        }),
      ),
    });
  });

  await login(page, "admin");
  await openCreateProductDialog(page);

  await page.getByRole("textbox", { name: "SKU" }).fill("SKU-E2E-CROP-001");
  await page.getByRole("textbox", { name: "Название" }).fill("Товар с auto-crop");
  await page.getByRole("textbox", { name: "Цена" }).fill("199,00");

  const createDialog = page.getByRole("dialog", { name: "Создание товара" });
  const productPhotoInput = createDialog.locator("input[type='file'][accept='image/*'][capture='environment']");
  await productPhotoInput.setInputFiles({
    name: "product-photo.svg",
    mimeType: "image/svg+xml",
    buffer: landscapeProductImageSvg,
  });

  const cropDialog = page.getByRole("dialog", { name: "Crop фото товара" });
  await expect(cropDialog).toBeVisible();
  await cropDialog.getByRole("button", { name: "Применить crop" }).click();
  await expect(cropDialog).toBeHidden();

  await page.getByRole("button", { name: "Создать" }).click();
  await expect(createDialog).toBeHidden();

  expect(capturedCreatePayload).not.toBeNull();
  expect(capturedCreatePayload?.image_url).toBe("/media/products/e2e-save-crop-asset");
  expect(capturedCreatePayload?.image_crop).toMatchObject({
    x: 0.125,
    y: 0,
    width: 0.75,
    height: 1,
  });
});

test("save product shows 422 validation details inside edit dialog", async ({ page }) => {
  await page.route("**/api/v2/admin/products**", async (route) => {
    if (route.request().method() === "POST") {
      await route.fulfill({
        status: 422,
        contentType: "application/json",
        body: JSON.stringify({
          detail: [{ loc: ["body", "name"], msg: "Название должно быть уникальным" }],
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          items: [],
          total: 0,
        }),
      ),
    });
  });

  await login(page, "admin");
  await openCreateProductDialog(page);

  await page.getByRole("textbox", { name: "SKU" }).fill("SKU-E2E-001");
  await page.getByRole("textbox", { name: "Название" }).fill("Тестовый товар");
  await page.getByRole("textbox", { name: "Цена" }).fill("159,02");
  await page.getByRole("button", { name: "Создать" }).click();

  const dialog = page.getByRole("dialog", { name: "Создание товара" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("name: Название должно быть уникальным");
});

test("mobile products rewrite localhost image host to current host", async ({ page }) => {
  await page.route("**/api/v2/admin/products**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          items: [
            {
              product_id: "prod-mobile-image-1",
              sku: "SKU-MOBILE-IMG-1",
              barcode: "5901234123457",
              name: "Mobile Image Product",
              description_text: "product for image url normalization",
              price_minor: 9900,
              currency_code: "RUB",
              image_url: "http://localhost:8080/media/mobile-image.png",
              is_active: true,
              updated_at: "2026-03-02T00:00:00Z",
            },
          ],
          total: 1,
        }),
      ),
    });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "operator");
  await page.goto("/products");

  const mobileImage = page.locator("img.h-12.w-16[alt='Mobile Image Product']");
  await expect(mobileImage).toBeVisible();

  const src = await mobileImage.getAttribute("src");
  const currentHost = new URL(page.url()).hostname;

  expect(src).toBe(`http://${currentHost}:8080/media/mobile-image.png`);
});
