<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from "vue";
import {
  type EntityCardResponse,
  type ProductImageCrop as ProductImageCropPayload,
  type ProductListItem,
  type ProductsResponse,
} from "@postamat/api-client";
import { useRoute, useRouter, type LocationQueryRaw } from "vue-router";
import { adminApi } from "@/app/admin-api";
import { appConfig } from "@/app/config";
import { useSession } from "@/app/session";
import AppShell from "@/components/AppShell.vue";
import EmptyState from "@/components/EmptyState.vue";
import ErrorBanner from "@/components/ErrorBanner.vue";
import LoadingBlock from "@/components/LoadingBlock.vue";
import PageHeader from "@/components/PageHeader.vue";
import TimelineFilmDialog from "@/components/TimelineFilmDialog.vue";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useAsyncState } from "@/composables/useAsyncState";
import { useGlobalRefresh } from "@/composables/useGlobalRefresh";
import { useValidationDialog, type ValidationDialogIssue } from "@/composables/useValidationDialog";
import { formatApiErrorMessage } from "@/lib/api-error";
import { buildEan13Svg, buildEan13SvgDataUrl, extractValidEan13, normalizeEan13OrNull } from "@/lib/ean13";
import { formatDateTime, formatMoneyMinor } from "@/lib/format";
import { entityFieldLabel, localizedScalarLabel } from "@/lib/labels";
import { resolveProductImageUrl } from "@/lib/product-image";
import { clampTimelineEntryNumber, normalizeTimelineEntryNumber } from "@/lib/timeline-film";
import productsPageHelpRaw from "../../../../docs/HELP/pages/PRODUCTS_PAGE.md?raw";
import productCardDialogHelpRaw from "../../../../docs/HELP/dialogs/PRODUCT_CARD_DIALOG.md?raw";
import productJournalDialogHelpRaw from "../../../../docs/HELP/dialogs/PRODUCT_JOURNAL_DIALOG.md?raw";

type HelpSection = {
  title: string;
  paragraphs: string[];
  bullets: string[];
  steps: string[];
};

type ProductValidationField = "sku" | "name" | "price" | "barcode" | "image_url" | "comment";

type ProductValidationIssue = ValidationDialogIssue<ProductValidationField>;

type BarcodeDetectorResult = {
  rawValue?: string;
};

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
};

type BarcodeDetectorCtor = {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
};

type ZxingReaderModule = typeof import("zxing-wasm/reader");
const MAX_PRODUCT_IMAGE_URL_LENGTH = 2048;
const MAX_PRODUCT_IMAGE_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;
const PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO = 4 / 3;
const PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL = "4:3";

const route = useRoute();
const router = useRouter();
const { state } = useSession();
const productDialogModeQueryKey = "product_dialog";
const productDialogIdQueryKey = "product_id";
const productJournalEntryQueryKey = "product_journal_entry";

const filters = reactive({
  search: "",
  active: "all" as "all" | "active" | "inactive",
});

const form = reactive({
  sku: "",
  barcode: "",
  name: "",
  description_text: "",
  price: "",
  image_url: "",
  is_active: true,
});

const productsState = useAsyncState<ProductsResponse>();
const productCardState = useAsyncState<EntityCardResponse>();
const actionError = ref("");
const actionSuccess = ref("");
const saving = ref(false);
const rowActionProductId = ref<string | null>(null);
const productCommentText = ref("");
const productCommentError = ref("");
const savingProductComment = ref(false);

const isProductDialogOpen = ref(false);
const productDialogMode = ref<"view" | "edit" | "create">("view");
const dialogProductId = ref<string | null>(null);
const selectedProductId = ref<string | null>(null);
const syncingDialogFromRoute = ref(false);
const productTimelineMode = ref<"preview" | "all">("preview");
const productTimelineLoadingAll = ref(false);
const isProductJournalDialogOpen = ref(false);
const productJournalEntryNumber = ref(1);

const imageUploadError = ref("");
const imageInputKey = ref(0);
const formImageCrop = ref<ProductImageCropPayload | null>(null);
const productImagePreviewOverride = ref("");
const productImageSourceUrl = ref("");
const isProductImageCropDialogOpen = ref(false);
const productImageCropDialogLoading = ref(false);
const productImageCropDialogError = ref("");
const productImageCropDialogInfo = ref("");
const productImageCanvas = ref<HTMLCanvasElement | null>(null);
const productImageEditorImage = ref<HTMLImageElement | null>(null);
const productImageSelectionActive = ref(false);
const productImageSelection = reactive({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
});
const productImageCanvasSize = reactive({
  width: 0,
  height: 0,
});
const barcodePhotoInputKey = ref(0);
const barcodeScanError = ref("");
const barcodeScanInfo = ref("");
const barcodeScanCanvas = ref<HTMLCanvasElement | null>(null);
const barcodeScanImage = ref<HTMLImageElement | null>(null);
const barcodeSelectionActive = ref(false);
const barcodeRecognizing = ref(false);
const barcodeRecognitionSource = ref<"native" | "zxing" | null>(null);
const isBarcodeScanDialogOpen = ref(false);
const isBarcodeRecognitionDialogOpen = ref(false);
const barcodeRecognitionDialogCode = ref("");
const barcodeRecognitionDialogSource = ref<"native" | "zxing" | null>(null);
const barcodeSelection = reactive({
  x: 0,
  y: 0,
  width: 0,
  height: 0,
});
const barcodeScanCanvasSize = reactive({
  width: 0,
  height: 0,
});
let zxingReaderReadyPromise: Promise<ZxingReaderModule> | null = null;

const productValidation = useValidationDialog<ProductValidationField>({
  defaultTitle: "Не удалось сохранить товар",
  defaultIntro: "Заполните и исправьте поля перед сохранением:",
});
const isProductValidationDialogOpen = productValidation.isOpen;
const productValidationDialogTitle = productValidation.title;
const productValidationDialogIntro = productValidation.intro;
const productValidationIssueMessages = productValidation.messages;
const skuInputRef = ref<HTMLInputElement | null>(null);
const barcodeInputRef = ref<HTMLInputElement | null>(null);
const nameInputRef = ref<HTMLInputElement | null>(null);
const priceInputRef = ref<HTMLInputElement | null>(null);
const imageUrlInputRef = ref<HTMLInputElement | null>(null);
const productCommentInputRef = ref<HTMLTextAreaElement | null>(null);

const isHelpDialogOpen = ref(false);
const helpDialogScope = ref<"page" | "product_dialog" | "product_journal_dialog">("page");

type ProductDialogRouteMode = "view" | "edit" | "create";

function readQueryValue(key: string): string {
  const value = route.query[key];
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value)) {
    return typeof value[0] === "string" ? value[0] : "";
  }
  return "";
}

function readDialogModeFromQuery(): ProductDialogRouteMode | null {
  const mode = readQueryValue(productDialogModeQueryKey);
  if (mode === "view" || mode === "edit" || mode === "create") {
    return mode;
  }
  return null;
}

function normalizeBooleanFilter(): boolean | undefined {
  if (filters.active === "active") {
    return true;
  }
  if (filters.active === "inactive") {
    return false;
  }
  return undefined;
}

async function loadProducts(): Promise<void> {
  await productsState.run(() =>
    adminApi.listProducts({
      search: filters.search || undefined,
      is_active: normalizeBooleanFilter(),
    }),
  );
}

function resetForm(): void {
  actionError.value = "";
  form.sku = "";
  form.barcode = "";
  form.name = "";
  form.description_text = "";
  form.price = "";
  form.image_url = "";
  formImageCrop.value = null;
  form.is_active = true;
  selectedProductId.value = null;
  imageUploadError.value = "";
  productImagePreviewOverride.value = "";
  productImageSourceUrl.value = "";
  isProductImageCropDialogOpen.value = false;
  imageInputKey.value += 1;
  isBarcodeScanDialogOpen.value = false;
  clearBarcodeScanArea();
}

function applyProductToForm(item: ProductListItem): void {
  actionError.value = "";
  form.sku = item.sku;
  form.barcode = item.barcode ?? "";
  form.name = item.name;
  form.description_text = item.description_text;
  form.price = formatMinorToMajor(item.price_minor);
  form.image_url = item.image_url ?? "";
  formImageCrop.value = cloneProductImageCrop(item.image_crop);
  form.is_active = item.is_active;
  selectedProductId.value = item.product_id;
  imageUploadError.value = "";
  productImagePreviewOverride.value = "";
  productImageSourceUrl.value = "";
  isProductImageCropDialogOpen.value = false;
  imageInputKey.value += 1;
  clearBarcodeScanArea();
}

async function openCreateDialog(): Promise<void> {
  const activeMode = readDialogModeFromQuery();
  const activeProductId = readQueryValue(productDialogIdQueryKey);

  if (activeMode === "create" && activeProductId.length === 0) {
    if (!isProductDialogOpen.value) {
      await syncDialogFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [productDialogModeQueryKey]: "create",
  };
  delete nextQuery[productDialogIdQueryKey];
  delete nextQuery[productJournalEntryQueryKey];
  await router.replace({ query: nextQuery });
}

async function openEditDialog(item: ProductListItem): Promise<void> {
  const activeMode = readDialogModeFromQuery();
  const activeProductId = readQueryValue(productDialogIdQueryKey);

  if (activeMode === "edit" && activeProductId === item.product_id) {
    if (!isProductDialogOpen.value) {
      await syncDialogFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [productDialogModeQueryKey]: "edit",
    [productDialogIdQueryKey]: item.product_id,
  };
  delete nextQuery[productJournalEntryQueryKey];
  await router.replace({ query: nextQuery });
}

function resetProductTimelineState(): void {
  productTimelineMode.value = "preview";
  productTimelineLoadingAll.value = false;
}

async function loadProductCard(productId: string, timelineMode: "preview" | "all" = productTimelineMode.value): Promise<void> {
  productTimelineMode.value = timelineMode;
  await productCardState.run(() => adminApi.getEntityCard("product", productId, { timeline_mode: timelineMode }));
}

function readProductJournalEntryFromQuery(): number | null {
  return normalizeTimelineEntryNumber(readQueryValue(productJournalEntryQueryKey));
}

function clearProductJournalDialogState(): void {
  isProductJournalDialogOpen.value = false;
  productJournalEntryNumber.value = 1;
  if (helpDialogScope.value === "product_journal_dialog") {
    isHelpDialogOpen.value = false;
  }
}

async function openProductJournalDialog(entryNumber = 1): Promise<void> {
  if (!dialogProductId.value || (productCard.value?.timeline_total ?? 0) === 0) {
    return;
  }

  await router.replace({
    query: {
      ...route.query,
      [productJournalEntryQueryKey]: String(entryNumber),
    },
  });
}

function closeProductJournalDialog(): void {
  const activeEntry = readQueryValue(productJournalEntryQueryKey);
  if (activeEntry.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[productJournalEntryQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }

  clearProductJournalDialogState();
}

function navigateProductJournal(offset: -1 | 1): void {
  const total = productCard.value?.timeline_total ?? productTimeline.value.length;
  const nextEntry = clampTimelineEntryNumber(productJournalEntryNumber.value + offset, total);
  if (nextEntry === null || nextEntry === productJournalEntryNumber.value) {
    return;
  }

  void router.replace({
    query: {
      ...route.query,
      [productJournalEntryQueryKey]: String(nextEntry),
    },
  });
}

async function syncProductJournalDialogFromRoute(
  productId: string,
  requestedEntryNumber: number | null,
): Promise<void> {
  if (!requestedEntryNumber) {
    clearProductJournalDialogState();
    return;
  }

  isProductJournalDialogOpen.value = true;

  const timelineTotal = productCard.value?.timeline_total ?? 0;
  const displayedEventsCount = productTimeline.value.length;
  const needsFullTimeline = timelineTotal > displayedEventsCount;

  if (needsFullTimeline && productTimelineMode.value !== "all" && !productTimelineLoadingAll.value) {
    productTimelineLoadingAll.value = true;
    try {
      await loadProductCard(productId, "all");
    } finally {
      productTimelineLoadingAll.value = false;
    }
  }

  const resolvedTotal = productCard.value?.timeline_total ?? 0;
  const resolvedEntryNumber = clampTimelineEntryNumber(requestedEntryNumber, resolvedTotal);

  if (resolvedEntryNumber === null) {
    clearProductJournalDialogState();
    const nextQuery = { ...route.query };
    delete nextQuery[productJournalEntryQueryKey];
    await router.replace({ query: nextQuery });
    return;
  }

  productJournalEntryNumber.value = resolvedEntryNumber;
  if (resolvedEntryNumber !== requestedEntryNumber) {
    await router.replace({
      query: {
        ...route.query,
        [productJournalEntryQueryKey]: String(resolvedEntryNumber),
      },
    });
  }
}

async function openViewDialog(item: ProductListItem): Promise<void> {
  const activeMode = readDialogModeFromQuery();
  const activeProductId = readQueryValue(productDialogIdQueryKey);

  if (activeMode === "view" && activeProductId === item.product_id) {
    if (!isProductDialogOpen.value) {
      await syncDialogFromRoute();
    }
    return;
  }

  const nextQuery: LocationQueryRaw = {
    ...route.query,
    [productDialogModeQueryKey]: "view",
    [productDialogIdQueryKey]: item.product_id,
  };
  delete nextQuery[productJournalEntryQueryKey];
  await router.replace({ query: nextQuery });
}

function closeProductDialog(): void {
  const activeMode = readDialogModeFromQuery();
  const activeProductId = readQueryValue(productDialogIdQueryKey);

  if (activeMode || activeProductId.length > 0) {
    const nextQuery = { ...route.query };
    delete nextQuery[productDialogModeQueryKey];
    delete nextQuery[productDialogIdQueryKey];
    delete nextQuery[productJournalEntryQueryKey];
    void router.replace({ query: nextQuery });
    return;
  }

  clearProductDialogState();
}

function clearProductDialogState(): void {
  clearProductJournalDialogState();
  isProductDialogOpen.value = false;
  isBarcodeScanDialogOpen.value = false;
  isProductImageCropDialogOpen.value = false;
  productDialogMode.value = "view";
  dialogProductId.value = null;
  actionError.value = "";
  productCommentText.value = "";
  productCommentError.value = "";
  resetProductTimelineState();
  productCardState.data.value = null;
  productCardState.error.value = null;
  productValidation.reset();
  clearBarcodeScanArea();
  if (helpDialogScope.value === "product_dialog" || helpDialogScope.value === "product_journal_dialog") {
    isHelpDialogOpen.value = false;
  }
  if (selectedProductId.value) {
    resetForm();
  }
}

function collectProductValidationIssues(
  sku: string,
  name: string,
  priceMinor: number | null,
  barcode: string,
  normalizedBarcode: string | null,
  imageUrl: string,
): ProductValidationIssue[] {
  const issues: ProductValidationIssue[] = [];
  if (!sku) {
    issues.push({ field: "sku", message: "Поле SKU обязательно для заполнения." });
  }
  if (!name) {
    issues.push({ field: "name", message: "Поле «Название» обязательно для заполнения." });
  }
  if (priceMinor === null) {
    issues.push({ field: "price", message: "Поле «Цена» заполнено в неверном формате. Используйте пример 159,02." });
  }
  if (barcode.length > 0 && !normalizedBarcode) {
    issues.push({ field: "barcode", message: "Поле «Штрихкод» должно содержать корректный EAN-13 (13 цифр)." });
  }
  if (imageUrl.length > MAX_PRODUCT_IMAGE_URL_LENGTH) {
    issues.push({
      field: "image_url",
      message: "Поле «Ссылка на изображение» превышает лимит 2048 символов. Используйте более короткий URL.",
    });
  }
  return issues;
}

function openProductValidationDialog(
  issues: ProductValidationIssue[],
  options?: {
    title?: string;
    intro?: string;
  },
): void {
  productValidation.open(issues, options);
}

async function closeProductValidationDialog(): Promise<void> {
  const inputByField: Record<ProductValidationField, HTMLInputElement | HTMLTextAreaElement | null> = {
    sku: skuInputRef.value,
    barcode: barcodeInputRef.value,
    name: nameInputRef.value,
    price: priceInputRef.value,
    image_url: imageUrlInputRef.value,
    comment: productCommentInputRef.value,
  };
  await productValidation.close((field) => inputByField[field]);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("Не удалось прочитать файл изображения."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => {
      reject(new Error("Не удалось прочитать файл изображения."));
    };
    reader.readAsDataURL(file);
  });
}

function openBarcodeRecognitionDialog(code: string, source: "native" | "zxing"): void {
  barcodeRecognitionDialogCode.value = code;
  barcodeRecognitionDialogSource.value = source;
  isBarcodeRecognitionDialogOpen.value = true;
}

function closeBarcodeRecognitionDialog(): void {
  isBarcodeRecognitionDialogOpen.value = false;
  barcodeRecognitionDialogCode.value = "";
  barcodeRecognitionDialogSource.value = null;
}

async function openBarcodeScanDialog(): Promise<void> {
  isBarcodeScanDialogOpen.value = true;
  await nextTick();
  syncBarcodeScanCanvasElement();
}

function closeBarcodeScanDialog(): void {
  barcodeSelectionActive.value = false;
  isBarcodeScanDialogOpen.value = false;
}

function cloneProductImageCrop(crop: ProductImageCropPayload | null | undefined): ProductImageCropPayload | null {
  if (!crop) {
    return null;
  }

  return {
    x: crop.x,
    y: crop.y,
    width: crop.width,
    height: crop.height,
    aspect_ratio: crop.aspect_ratio,
  };
}

function buildDefaultProductImageCropForImage(image: HTMLImageElement): ProductImageCropPayload {
  const imageAspectRatio = image.naturalHeight > 0 ? image.naturalWidth / image.naturalHeight : PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO;
  if (imageAspectRatio >= PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO) {
    const width = PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO / imageAspectRatio;
    return {
      x: (1 - width) / 2,
      y: 0,
      width,
      height: 1,
      aspect_ratio: PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO,
    };
  }

  const height = imageAspectRatio / PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO;
  return {
    x: 0,
    y: (1 - height) / 2,
    width: 1,
    height,
    aspect_ratio: PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO,
  };
}

function resolveProductImageOriginalUrl(imageUrl: string): string {
  return resolveProductImageUrl(imageUrl, {
    coreApiBaseUrl: appConfig.coreApiBaseUrl,
    variant: "original",
  });
}

function clearProductImageSelection(): void {
  productImageSelection.x = 0;
  productImageSelection.y = 0;
  productImageSelection.width = 0;
  productImageSelection.height = 0;
  drawProductImageCanvas();
}

function syncProductImageSelectionFromCrop(crop: ProductImageCropPayload | null): void {
  const canvas = productImageCanvas.value;
  if (!canvas) {
    return;
  }

  const normalizedCrop = crop ?? buildDefaultProductImageCropForImage(productImageEditorImage.value as HTMLImageElement);
  productImageSelection.x = normalizedCrop.x * canvas.width;
  productImageSelection.y = normalizedCrop.y * canvas.height;
  productImageSelection.width = normalizedCrop.width * canvas.width;
  productImageSelection.height = normalizedCrop.height * canvas.height;
  drawProductImageCanvas();
}

function drawProductImageCanvas(): void {
  const canvas = productImageCanvas.value;
  const image = productImageEditorImage.value;
  if (!canvas || !image) {
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const width = Math.abs(productImageSelection.width);
  const height = Math.abs(productImageSelection.height);
  if (width < 4 || height < 4) {
    return;
  }

  const x = productImageSelection.width >= 0 ? productImageSelection.x : productImageSelection.x + productImageSelection.width;
  const y = productImageSelection.height >= 0 ? productImageSelection.y : productImageSelection.y + productImageSelection.height;

  context.save();
  context.fillStyle = "rgba(15, 23, 42, 0.42)";
  context.beginPath();
  context.rect(0, 0, canvas.width, canvas.height);
  context.rect(x, y, width, height);
  context.fill("evenodd");
  context.strokeStyle = "rgba(13, 148, 136, 0.95)";
  context.lineWidth = 2;
  context.strokeRect(x, y, width, height);
  context.restore();
}

function getNormalizedProductImageSelection():
  | {
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | null {
  const canvas = productImageCanvas.value;
  if (!canvas) {
    return null;
  }

  const width = Math.abs(productImageSelection.width);
  const height = Math.abs(productImageSelection.height);
  if (width < 8 || height < 8) {
    return null;
  }

  const x = productImageSelection.width >= 0 ? productImageSelection.x : productImageSelection.x + productImageSelection.width;
  const y = productImageSelection.height >= 0 ? productImageSelection.y : productImageSelection.y + productImageSelection.height;

  return {
    x: Math.max(0, Math.min(canvas.width, x)),
    y: Math.max(0, Math.min(canvas.height, y)),
    width: Math.min(canvas.width - Math.max(0, Math.min(canvas.width, x)), width),
    height: Math.min(canvas.height - Math.max(0, Math.min(canvas.height, y)), height),
  };
}

function buildProductImageCropFromSelection(): ProductImageCropPayload | null {
  const canvas = productImageCanvas.value;
  const selection = getNormalizedProductImageSelection();
  if (!canvas || !selection) {
    return null;
  }

  return {
    x: Number((selection.x / canvas.width).toFixed(6)),
    y: Number((selection.y / canvas.height).toFixed(6)),
    width: Number((selection.width / canvas.width).toFixed(6)),
    height: Number((selection.height / canvas.height).toFixed(6)),
    aspect_ratio: PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO,
  };
}

function renderProductImagePreview(image: HTMLImageElement, crop: ProductImageCropPayload | null): string {
  const normalizedCrop = crop ?? buildDefaultProductImageCropForImage(image);
  const left = Math.max(0, Math.min(image.naturalWidth - 1, Math.round(normalizedCrop.x * image.naturalWidth)));
  const top = Math.max(0, Math.min(image.naturalHeight - 1, Math.round(normalizedCrop.y * image.naturalHeight)));
  const width = Math.max(1, Math.round(normalizedCrop.width * image.naturalWidth));
  const height = Math.max(1, Math.round(normalizedCrop.height * image.naturalHeight));
  const boundedWidth = Math.max(1, Math.min(image.naturalWidth - left, width));
  const boundedHeight = Math.max(1, Math.min(image.naturalHeight - top, height));
  const previewCanvas = document.createElement("canvas");
  previewCanvas.width = 1200;
  previewCanvas.height = Math.round(previewCanvas.width / PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO);
  const context = previewCanvas.getContext("2d");
  if (!context) {
    return "";
  }

  context.drawImage(
    image,
    left,
    top,
    boundedWidth,
    boundedHeight,
    0,
    0,
    previewCanvas.width,
    previewCanvas.height,
  );
  return previewCanvas.toDataURL("image/jpeg", 0.92);
}

async function prepareProductImageEditor(source: string, crop: ProductImageCropPayload | null): Promise<void> {
  const image = await loadImageFromSource(source);
  productImageEditorImage.value = image;
  productImageCanvasSize.width = Math.max(260, Math.min(720, image.naturalWidth));
  productImageCanvasSize.height = Math.max(195, Math.round(productImageCanvasSize.width / (image.naturalWidth / image.naturalHeight)));
  let canvas: HTMLCanvasElement | null = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await nextTick();
    canvas = productImageCanvas.value;
    if (canvas) {
      break;
    }
  }
  if (!canvas) {
    throw new Error("Редактор изображения не инициализирован.");
  }

  canvas.width = productImageCanvasSize.width;
  canvas.height = productImageCanvasSize.height;
  syncProductImageSelectionFromCrop(crop);
  productImageCropDialogInfo.value = `Фиксированный crop для витрины: ${PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL}.`;
}

async function openProductImageCropDialog(): Promise<void> {
  if (!form.image_url.trim()) {
    productImageCropDialogError.value = "Сначала загрузите фото товара.";
    return;
  }

  isProductImageCropDialogOpen.value = true;
  productImageCropDialogLoading.value = true;
  productImageCropDialogError.value = "";
  await nextTick();

  try {
    const source = productImageSourceUrl.value || resolveProductImageOriginalUrl(form.image_url);
    await prepareProductImageEditor(source, formImageCrop.value);
  } catch (error) {
    productImageCropDialogError.value = error instanceof Error ? error.message : "Не удалось открыть редактор изображения.";
  } finally {
    productImageCropDialogLoading.value = false;
  }
}

function closeProductImageCropDialog(): void {
  productImageSelectionActive.value = false;
  isProductImageCropDialogOpen.value = false;
  productImageCropDialogError.value = "";
}

function productImageCanvasPoint(event: PointerEvent): { x: number; y: number } | null {
  const canvas = productImageCanvas.value;
  if (!canvas) {
    return null;
  }

  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  return {
    x: Math.max(0, Math.min(canvas.width, (event.clientX - rect.left) * scaleX)),
    y: Math.max(0, Math.min(canvas.height, (event.clientY - rect.top) * scaleY)),
  };
}

function startProductImageSelection(event: PointerEvent): void {
  if (!productImageEditorImage.value) {
    return;
  }

  const point = productImageCanvasPoint(event);
  if (!point) {
    return;
  }

  productImageSelectionActive.value = true;
  productImageSelection.x = point.x;
  productImageSelection.y = point.y;
  productImageSelection.width = 0;
  productImageSelection.height = 0;
  const target = event.target as HTMLElement | null;
  target?.setPointerCapture?.(event.pointerId);
  drawProductImageCanvas();
}

function updateProductImageSelection(event: PointerEvent): void {
  if (!productImageSelectionActive.value) {
    return;
  }

  const point = productImageCanvasPoint(event);
  if (!point) {
    return;
  }

  const deltaX = point.x - productImageSelection.x;
  const deltaY = point.y - productImageSelection.y;
  const directionX = deltaX >= 0 ? 1 : -1;
  const directionY = deltaY >= 0 ? 1 : -1;
  let width = Math.abs(deltaX);
  let height = width / PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO;
  if (Math.abs(deltaY) > 0 && height > Math.abs(deltaY)) {
    height = Math.abs(deltaY);
    width = height * PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO;
  }

  productImageSelection.width = width * directionX;
  productImageSelection.height = height * directionY;
  drawProductImageCanvas();
}

function finishProductImageSelection(event: PointerEvent): void {
  if (!productImageSelectionActive.value) {
    return;
  }

  const target = event.target as HTMLElement | null;
  target?.releasePointerCapture?.(event.pointerId);
  productImageSelectionActive.value = false;
  if (!getNormalizedProductImageSelection()) {
    clearProductImageSelection();
    return;
  }
  drawProductImageCanvas();
}

function applyProductImageCrop(): void {
  const image = productImageEditorImage.value;
  const crop = buildProductImageCropFromSelection();
  if (!image || !crop) {
    productImageCropDialogError.value = "Выделите область изображения перед сохранением crop.";
    return;
  }

  formImageCrop.value = crop;
  productImagePreviewOverride.value = renderProductImagePreview(image, crop);
  productImageCropDialogError.value = "";
  productImageCropDialogInfo.value = `Кроп ${PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL} подготовлен. Он сохранится вместе с товаром, а оригинал останется в media.`;
  isProductImageCropDialogOpen.value = false;
}

function resetProductImageCrop(): void {
  const image = productImageEditorImage.value;
  if (!image) {
    return;
  }

  formImageCrop.value = null;
  productImagePreviewOverride.value = renderProductImagePreview(image, null);
  syncProductImageSelectionFromCrop(null);
  productImageCropDialogError.value = "";
  productImageCropDialogInfo.value = `Возврат к базовому crop ${PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL} по центру изображения.`;
}

async function handleImageUpload(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement | null;
  const file = target?.files?.[0];
  imageUploadError.value = "";

  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    imageUploadError.value = "Можно загружать только изображения.";
    if (target) {
      target.value = "";
    }
    return;
  }
  if (file.size > MAX_PRODUCT_IMAGE_UPLOAD_SIZE_BYTES) {
    imageUploadError.value = `Размер файла должен быть не больше ${MAX_PRODUCT_IMAGE_UPLOAD_SIZE_BYTES / (1024 * 1024)} МБ.`;
    if (target) {
      target.value = "";
    }
    return;
  }

  try {
    const sourceDataUrl = await fileToDataUrl(file);
    const uploadedImage = await adminApi.uploadProductImage(file);
    form.image_url = uploadedImage.image_url;
    formImageCrop.value = null;
    productImageSourceUrl.value = sourceDataUrl;
    productImagePreviewOverride.value = "";
    await openProductImageCropDialog();
  } catch (error) {
    imageUploadError.value = formatApiErrorMessage(error, "Не удалось загрузить изображение.");
  } finally {
    if (target) {
      target.value = "";
    }
  }
}

function getBarcodeDetectorCtor(): BarcodeDetectorCtor | null {
  const detectorCtor = (window as Window & { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
  return typeof detectorCtor === "function" ? detectorCtor : null;
}

function loadImageFromSource(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (!source.startsWith("data:") && !source.startsWith("blob:")) {
      image.crossOrigin = "anonymous";
    }
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Не удалось подготовить изображение."));
    image.src = source;
  });
}

function getNormalizedBarcodeSelection():
  | {
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | null {
  const canvas = barcodeScanCanvas.value;
  if (!canvas) {
    return null;
  }

  const width = Math.abs(barcodeSelection.width);
  const height = Math.abs(barcodeSelection.height);
  if (width < 8 || height < 8) {
    return null;
  }

  const x = barcodeSelection.width >= 0 ? barcodeSelection.x : barcodeSelection.x + barcodeSelection.width;
  const y = barcodeSelection.height >= 0 ? barcodeSelection.y : barcodeSelection.y + barcodeSelection.height;

  const boundedX = Math.max(0, Math.min(canvas.width, x));
  const boundedY = Math.max(0, Math.min(canvas.height, y));
  const boundedWidth = Math.min(canvas.width - boundedX, width);
  const boundedHeight = Math.min(canvas.height - boundedY, height);

  if (boundedWidth < 8 || boundedHeight < 8) {
    return null;
  }

  return {
    x: boundedX,
    y: boundedY,
    width: boundedWidth,
    height: boundedHeight,
  };
}

function drawBarcodeScanCanvas(): void {
  const canvas = barcodeScanCanvas.value;
  const image = barcodeScanImage.value;
  if (!canvas || !image) {
    return;
  }

  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }

  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);

  const selection = getNormalizedBarcodeSelection();
  if (!selection) {
    return;
  }

  context.save();
  context.fillStyle = "rgba(15, 23, 42, 0.42)";
  context.beginPath();
  context.rect(0, 0, canvas.width, canvas.height);
  context.rect(selection.x, selection.y, selection.width, selection.height);
  context.fill("evenodd");
  context.strokeStyle = "rgba(13, 148, 136, 0.95)";
  context.lineWidth = 2;
  context.strokeRect(selection.x, selection.y, selection.width, selection.height);
  context.restore();
}

function syncBarcodeScanCanvasElement(): void {
  const canvas = barcodeScanCanvas.value;
  if (!canvas) {
    return;
  }

  if (barcodeScanCanvasSize.width > 0 && barcodeScanCanvasSize.height > 0) {
    canvas.width = barcodeScanCanvasSize.width;
    canvas.height = barcodeScanCanvasSize.height;
  }

  drawBarcodeScanCanvas();
}

function clearBarcodeSelection(): void {
  barcodeSelection.x = 0;
  barcodeSelection.y = 0;
  barcodeSelection.width = 0;
  barcodeSelection.height = 0;
  drawBarcodeScanCanvas();
}

function clearBarcodeScanArea(): void {
  closeBarcodeRecognitionDialog();
  barcodeScanImage.value = null;
  barcodeScanError.value = "";
  barcodeScanInfo.value = "";
  barcodeRecognitionSource.value = null;
  barcodeScanCanvasSize.width = 0;
  barcodeScanCanvasSize.height = 0;
  barcodePhotoInputKey.value += 1;
  clearBarcodeSelection();
}

function canvasPointFromPointerEvent(event: PointerEvent): { x: number; y: number } | null {
  const canvas = barcodeScanCanvas.value;
  if (!canvas) {
    return null;
  }

  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return null;
  }

  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;
  return {
    x: Math.max(0, Math.min(canvas.width, x)),
    y: Math.max(0, Math.min(canvas.height, y)),
  };
}

function startBarcodeSelection(event: PointerEvent): void {
  if (!barcodeScanImage.value) {
    return;
  }

  const point = canvasPointFromPointerEvent(event);
  if (!point) {
    return;
  }

  barcodeSelectionActive.value = true;
  barcodeSelection.x = point.x;
  barcodeSelection.y = point.y;
  barcodeSelection.width = 0;
  barcodeSelection.height = 0;

  const target = event.target as HTMLElement | null;
  target?.setPointerCapture?.(event.pointerId);
  drawBarcodeScanCanvas();
}

function updateBarcodeSelection(event: PointerEvent): void {
  if (!barcodeSelectionActive.value) {
    return;
  }

  const point = canvasPointFromPointerEvent(event);
  if (!point) {
    return;
  }

  barcodeSelection.width = point.x - barcodeSelection.x;
  barcodeSelection.height = point.y - barcodeSelection.y;
  drawBarcodeScanCanvas();
}

function finishBarcodeSelection(event: PointerEvent): void {
  if (!barcodeSelectionActive.value) {
    return;
  }

  const target = event.target as HTMLElement | null;
  target?.releasePointerCapture?.(event.pointerId);
  barcodeSelectionActive.value = false;

  if (!getNormalizedBarcodeSelection()) {
    clearBarcodeSelection();
    return;
  }
  drawBarcodeScanCanvas();
}

async function handleBarcodePhotoUpload(event: Event): Promise<void> {
  const target = event.target as HTMLInputElement | null;
  const file = target?.files?.[0];
  barcodeScanError.value = "";
  barcodeScanInfo.value = "";
  barcodeRecognitionSource.value = null;
  if (!isBarcodeScanDialogOpen.value) {
    await openBarcodeScanDialog();
  }

  if (!file) {
    return;
  }
  if (!file.type.startsWith("image/")) {
    barcodeScanError.value = "Для распознавания нужен файл изображения.";
    if (target) {
      target.value = "";
    }
    return;
  }
  if (file.size > 6 * 1024 * 1024) {
    barcodeScanError.value = "Размер файла для распознавания не должен превышать 6 МБ.";
    if (target) {
      target.value = "";
    }
    return;
  }

  try {
    const dataUrl = await fileToDataUrl(file);
    const image = await loadImageFromSource(dataUrl);
    const maxWidth = 640;
    const scale = Math.min(1, maxWidth / image.width);
    barcodeScanCanvasSize.width = Math.max(240, Math.round(image.width * scale));
    barcodeScanCanvasSize.height = Math.max(160, Math.round(image.height * scale));
    barcodeScanImage.value = image;
    await nextTick();
    const canvas = barcodeScanCanvas.value;
    if (!canvas) {
      throw new Error("Холст распознавания не инициализирован.");
    }
    canvas.width = barcodeScanCanvasSize.width;
    canvas.height = barcodeScanCanvasSize.height;
    clearBarcodeSelection();
    drawBarcodeScanCanvas();
    barcodeScanInfo.value = "Пробуем автоматически распознать штрихкод...";
    await detectBarcodeFromSelection("auto");
  } catch (error) {
    barcodeScanError.value = error instanceof Error ? error.message : "Не удалось подготовить фото для распознавания.";
    barcodeScanImage.value = null;
    clearBarcodeSelection();
  } finally {
    if (target) {
      target.value = "";
    }
  }
}

function buildBarcodeDetectionCanvas(sourceImage: HTMLImageElement, sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const selection = getNormalizedBarcodeSelection();
  const cropX = selection ? selection.x : 0;
  const cropY = selection ? selection.y : 0;
  const cropWidth = selection ? selection.width : sourceCanvas.width;
  const cropHeight = selection ? selection.height : sourceCanvas.height;

  const sourceScaleX = sourceImage.width / sourceCanvas.width;
  const sourceScaleY = sourceImage.height / sourceCanvas.height;
  const sourceCropX = Math.max(0, Math.min(sourceImage.width - 1, Math.round(cropX * sourceScaleX)));
  const sourceCropY = Math.max(0, Math.min(sourceImage.height - 1, Math.round(cropY * sourceScaleY)));
  const sourceCropWidth = Math.max(1, Math.round(cropWidth * sourceScaleX));
  const sourceCropHeight = Math.max(1, Math.round(cropHeight * sourceScaleY));
  const boundedSourceCropWidth = Math.max(1, Math.min(sourceImage.width - sourceCropX, sourceCropWidth));
  const boundedSourceCropHeight = Math.max(1, Math.min(sourceImage.height - sourceCropY, sourceCropHeight));

  const detectionCanvas = document.createElement("canvas");
  detectionCanvas.width = boundedSourceCropWidth;
  detectionCanvas.height = boundedSourceCropHeight;
  const context = detectionCanvas.getContext("2d");
  if (!context) {
    throw new Error("Не удалось подготовить область распознавания.");
  }

  context.drawImage(
    sourceImage,
    sourceCropX,
    sourceCropY,
    boundedSourceCropWidth,
    boundedSourceCropHeight,
    0,
    0,
    boundedSourceCropWidth,
    boundedSourceCropHeight,
  );

  return detectionCanvas;
}

async function ensureZxingReaderReady(): Promise<ZxingReaderModule> {
  if (!zxingReaderReadyPromise) {
    zxingReaderReadyPromise = (async () => {
      const [readerModule, readerWasmModule] = await Promise.all([
        import("zxing-wasm/reader"),
        import("zxing-wasm/reader/zxing_reader.wasm?url"),
      ]);

      await readerModule.prepareZXingModule({
        overrides: {
          locateFile: (path: string, prefix: string) => {
            if (path.endsWith(".wasm")) {
              return readerWasmModule.default;
            }
            return `${prefix}${path}`;
          },
        },
        fireImmediately: true,
      });

      return readerModule;
    })().catch((error) => {
      zxingReaderReadyPromise = null;
      throw error;
    });
  }

  return zxingReaderReadyPromise;
}

async function detectBarcodeWithNativeDetector(detectionCanvas: HTMLCanvasElement): Promise<string | null> {
  const detectorCtor = getBarcodeDetectorCtor();
  if (!detectorCtor) {
    return null;
  }

  if (typeof detectorCtor.getSupportedFormats === "function") {
    const formats = await detectorCtor.getSupportedFormats();
    if (!formats.includes("ean_13")) {
      return null;
    }
  }

  const detector = new detectorCtor({ formats: ["ean_13"] });
  const detected = await detector.detect(detectionCanvas);
  return (
    detected.map((item) => extractValidEan13(item.rawValue)).find((value): value is string => Boolean(value)) ?? null
  );
}

async function detectBarcodeWithZxingWasm(detectionCanvas: HTMLCanvasElement): Promise<string | null> {
  const readerModule = await ensureZxingReaderReady();
  const context = detectionCanvas.getContext("2d");
  if (!context) {
    throw new Error("Не удалось подготовить область распознавания.");
  }

  const imageData = context.getImageData(0, 0, detectionCanvas.width, detectionCanvas.height);
  const detected = await readerModule.readBarcodes(imageData, {
    formats: ["EAN13"],
    tryHarder: true,
    maxNumberOfSymbols: 8,
  });
  return detected.map((item) => extractValidEan13(item.text)).find((value): value is string => Boolean(value)) ?? null;
}

async function detectBarcodeFromSelection(mode: "auto" | "manual" = "manual"): Promise<void> {
  if (barcodeRecognizing.value) {
    return;
  }

  const sourceImage = barcodeScanImage.value;
  const sourceCanvas = barcodeScanCanvas.value;
  barcodeScanError.value = "";
  barcodeScanInfo.value = mode === "auto" ? "Пробуем автоматически распознать штрихкод..." : "";
  barcodeRecognitionSource.value = null;

  if (!sourceImage || !sourceCanvas) {
    barcodeScanError.value = "Сначала загрузите фото со штрихкодом.";
    return;
  }

  barcodeRecognizing.value = true;
  try {
    const detectionCanvas = buildBarcodeDetectionCanvas(sourceImage, sourceCanvas);
    let parsed: string | null = null;
    let recognitionSource: "native" | "zxing" = "zxing";

    try {
      parsed = await detectBarcodeWithNativeDetector(detectionCanvas);
      if (parsed) {
        recognitionSource = "native";
      }
    } catch {
      parsed = null;
    }

    if (!parsed) {
      parsed = await detectBarcodeWithZxingWasm(detectionCanvas);
      recognitionSource = "zxing";
    }

    if (!parsed) {
      barcodeScanError.value =
        mode === "auto"
          ? "Автораспознавание не дало результата. Выделите область со штрихкодом и нажмите «Распознать штрихкод» или загрузите фото повторно."
          : "Штрихкод не распознан. Выделите область точнее или загрузите фото повторно и повторите распознавание.";
      return;
    }

    form.barcode = parsed;
    barcodeRecognitionSource.value = recognitionSource;
    const sourceLabel = recognitionSource === "zxing" ? "ZXing WASM" : "Barcode Detection API";
    barcodeScanInfo.value = `Код успешно распознан: ${parsed}. Проверьте значение перед сохранением (${sourceLabel}).`;
    isBarcodeScanDialogOpen.value = false;
    openBarcodeRecognitionDialog(parsed, recognitionSource);
  } catch (error) {
    barcodeScanError.value =
      mode === "auto"
        ? "Не удалось автоматически распознать штрихкод. Выделите область со штрихкодом и повторите распознавание."
        : error instanceof Error
          ? error.message
          : "Не удалось распознать штрихкод.";
  } finally {
    barcodeRecognizing.value = false;
  }
}

function clearImage(): void {
  form.image_url = "";
  formImageCrop.value = null;
  imageUploadError.value = "";
  productImagePreviewOverride.value = "";
  productImageSourceUrl.value = "";
  productImageEditorImage.value = null;
  closeProductImageCropDialog();
  imageInputKey.value += 1;
}

function formatMinorToMajor(priceMinor: number): string {
  const major = priceMinor / 100;
  return major.toFixed(2).replace(".", ",");
}

function parseMajorToMinor(priceText: string): number | null {
  const normalized = priceText.trim().replace(",", ".");

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [majorPart, fractionPart = ""] = normalized.split(".");
  const major = Number(majorPart);
  const fraction = Number((fractionPart + "00").slice(0, 2));

  if (!Number.isFinite(major) || major < 0 || !Number.isFinite(fraction) || fraction < 0) {
    return null;
  }

  return major * 100 + fraction;
}

function sanitizeHelpInline(value: string): string {
  return value.replace(/`/g, "").replace(/\*\*/g, "").trim();
}

function parseHelpSections(raw: string): HelpSection[] {
  const lines = raw.split("\n").map((line) => line.trim());
  const sections: HelpSection[] = [];
  let current: HelpSection | null = null;

  for (const line of lines) {
    if (line.length === 0) {
      continue;
    }

    if (
      line.startsWith("Дата:") ||
      line.startsWith("Статус:") ||
      line.startsWith("Фаза:") ||
      line.startsWith("Связанные документы:") ||
      line.startsWith("## Сноски") ||
      line.startsWith("Разделы ") ||
      line.startsWith("[^")
    ) {
      continue;
    }

    if (line.startsWith("# ")) {
      continue;
    }

    if (line.startsWith("## ")) {
      if (current) {
        sections.push(current);
      }
      current = {
        title: sanitizeHelpInline(line.replace(/^##\s+/, "")),
        paragraphs: [],
        bullets: [],
        steps: [],
      };
      continue;
    }

    if (!current) {
      current = {
        title: "Общее",
        paragraphs: [],
        bullets: [],
        steps: [],
      };
    }

    if (/^\d+\.\s+/.test(line)) {
      current.steps.push(sanitizeHelpInline(line.replace(/^\d+\.\s+/, "")));
      continue;
    }

    if (line.startsWith("- ")) {
      current.bullets.push(sanitizeHelpInline(line.replace(/^- /, "")));
      continue;
    }

    current.paragraphs.push(sanitizeHelpInline(line));
  }

  if (current) {
    sections.push(current);
  }

  return sections;
}

function openPageHelpDialog(): void {
  helpDialogScope.value = "page";
  isHelpDialogOpen.value = true;
}

function openProductDialogHelpDialog(): void {
  helpDialogScope.value = "product_dialog";
  isHelpDialogOpen.value = true;
}

function openProductJournalHelpDialog(): void {
  helpDialogScope.value = "product_journal_dialog";
  isHelpDialogOpen.value = true;
}

function closeHelpDialog(): void {
  isHelpDialogOpen.value = false;
}

function printProductBarcode(item: ProductListItem): void {
  const barcode = normalizeEan13OrNull(item.barcode);
  if (!barcode) {
    actionError.value = "Для печати у товара должен быть валидный EAN-13.";
    return;
  }

  const barcodeSvgMarkup = buildEan13Svg(barcode);
  const printWindow = window.open("about:blank", "_blank", "width=480,height=520");
  if (!printWindow) {
    actionError.value = "Браузер заблокировал окно печати. Разрешите всплывающие окна и повторите.";
    return;
  }

  const title = item.name.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const sku = item.sku.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const printHtml = `<!doctype html>
<html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Печать штрихкода</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
      .wrap { max-width: 360px; margin: 0 auto; text-align: center; }
      .title { font-weight: 700; font-size: 16px; margin-bottom: 4px; }
      .meta { color: #475569; font-size: 12px; margin-bottom: 16px; }
      .code { border: 1px solid #e2e8f0; padding: 8px; border-radius: 8px; background: #ffffff; }
      .code svg { width: 100%; height: auto; display: block; }
      .barcode { margin-top: 10px; font-size: 18px; letter-spacing: 2px; font-family: monospace; }
    </style>
  </head>
  <body>
    <div class="wrap">
      <div class="title">${title}</div>
      <div class="meta">SKU: ${sku}</div>
      <div class="code">${barcodeSvgMarkup}</div>
      <div class="barcode">${barcode}</div>
    </div>
  </body>
</html>`;

  try {
    printWindow.document.open();
    printWindow.document.write(printHtml);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => {
      try {
        printWindow.print();
      } catch {
        actionError.value = "Не удалось автоматически открыть печать. Используйте Ctrl/Cmd+P в окне штрихкода.";
      }
    }, 180);
  } catch {
    actionError.value = "Не удалось сформировать окно печати в текущем браузере.";
  }
}

async function saveProduct(): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";

  const sku = form.sku.trim();
  const name = form.name.trim();
  const priceMinor = parseMajorToMinor(form.price);
  const barcode = form.barcode.trim();
  const normalizedBarcode = normalizeEan13OrNull(barcode);
  const imageUrl = form.image_url.trim();
  const imageCrop = imageUrl ? cloneProductImageCrop(formImageCrop.value) : null;

  const issues = collectProductValidationIssues(sku, name, priceMinor, barcode, normalizedBarcode, imageUrl);
  if (issues.length > 0) {
    openProductValidationDialog(issues);
    return;
  }
  if (priceMinor === null) {
    return;
  }

  saving.value = true;

  try {
    const basePayload = {
      sku,
      name,
      description_text: form.description_text.trim(),
      price_minor: priceMinor,
      currency_code: appConfig.defaultCurrencyCode,
      image_url: imageUrl || undefined,
      image_crop: imageCrop,
      is_active: form.is_active,
    };

    if (selectedProductId.value) {
      await adminApi.updateProduct(selectedProductId.value, {
        ...basePayload,
        barcode: normalizedBarcode,
      });
      actionSuccess.value = "Товар обновлен.";
    } else {
      await adminApi.createProduct({
        ...basePayload,
        barcode: normalizedBarcode ?? undefined,
      });
      actionSuccess.value = "Товар создан.";
    }

    await loadProducts();
    closeProductDialog();
  } catch (error) {
    actionError.value = formatApiErrorMessage(error, "Не удалось сохранить товар");
  } finally {
    saving.value = false;
  }
}

async function toggleProductStatus(item: ProductListItem): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";
  rowActionProductId.value = item.product_id;

  try {
    const nextStatus = !item.is_active;
    await adminApi.updateProduct(item.product_id, { is_active: nextStatus });

    if (selectedProductId.value === item.product_id) {
      form.is_active = nextStatus;
    }

    actionSuccess.value = nextStatus
      ? `Товар ${item.sku} опубликован.`
      : `Товар ${item.sku} снят с публикации.`;
    await loadProducts();
  } catch (error) {
    actionError.value = formatApiErrorMessage(error, "Не удалось изменить статус товара.");
  } finally {
    rowActionProductId.value = null;
  }
}

async function removeProduct(item: ProductListItem): Promise<void> {
  if (state.role !== "admin") {
    return;
  }

  if (!window.confirm(`Удалить товар ${item.sku}?`)) {
    return;
  }

  actionError.value = "";
  actionSuccess.value = "";
  rowActionProductId.value = item.product_id;

  try {
    await adminApi.deleteProduct(item.product_id);

    if (dialogProductId.value === item.product_id) {
      closeProductDialog();
    }

    actionSuccess.value = `Товар ${item.sku} удален.`;
    await loadProducts();
  } catch (error) {
    actionError.value = formatApiErrorMessage(error, "Не удалось удалить товар.");
  } finally {
    rowActionProductId.value = null;
  }
}

onMounted(async () => {
  await loadProducts();
  await syncDialogFromRoute();
});

useGlobalRefresh(async () => {
  await loadProducts();
  await syncDialogFromRoute();
  if (
    isProductDialogOpen.value &&
    (productDialogMode.value === "view" || productDialogMode.value === "edit") &&
    dialogProductId.value
  ) {
    await loadProductCard(dialogProductId.value, isProductJournalDialogOpen.value ? "all" : "preview");
  }
});

watch(
  () => [filters.search, filters.active],
  () => {
    void loadProducts();
  },
);

watch(
  () => [route.query[productDialogModeQueryKey], route.query[productDialogIdQueryKey], route.query[productJournalEntryQueryKey]],
  () => {
    void syncDialogFromRoute();
  },
);

const products = computed(() => productsState.data.value?.items ?? []);
const hasItems = computed(() => products.value.length > 0);

const dialogProduct = computed(() => {
  if (!dialogProductId.value) {
    return null;
  }

  return products.value.find((item) => item.product_id === dialogProductId.value) ?? null;
});

const imagePreview = computed(() =>
  productImagePreviewOverride.value ||
  resolveProductImageUrl(form.image_url, {
    coreApiBaseUrl: appConfig.coreApiBaseUrl,
    variant: "large",
  }),
);
const formBarcodeNormalized = computed(() => normalizeEan13OrNull(form.barcode));
const formBarcodeSvg = computed(() =>
  formBarcodeNormalized.value ? buildEan13SvgDataUrl(formBarcodeNormalized.value) : "",
);
const barcodeRecognitionSourceLabel = computed(() => {
  if (barcodeRecognitionSource.value === "native") {
    return "Источник распознавания: Barcode Detection API";
  }
  if (barcodeRecognitionSource.value === "zxing") {
    return "Источник распознавания: ZXing WASM (fallback)";
  }
  return "";
});
const barcodeRecognitionDialogSourceLabel = computed(() => {
  if (barcodeRecognitionDialogSource.value === "native") {
    return "Источник распознавания: Barcode Detection API";
  }
  if (barcodeRecognitionDialogSource.value === "zxing") {
    return "Источник распознавания: ZXing WASM";
  }
  return "";
});
const productCard = computed(() => productCardState.data.value?.card ?? null);
const productCardFieldEntries = computed(() => {
  if (!productCard.value) {
    return [];
  }

  return Object.entries(productCard.value.fields).map(([key, value]) => ({
    key,
    label: entityFieldLabel(key),
    value: localizedScalarLabel(value),
  }));
});
const productTimeline = computed(() => productCard.value?.timeline ?? []);
const productTimelineTotal = computed(() => productCard.value?.timeline_total ?? productTimeline.value.length);
const latestProductTimelineEvent = computed(() => productTimeline.value[0] ?? null);
const productJournalSummaryText = computed(() => {
  if (productTimelineTotal.value === 0) {
    return "История изменений пока не накоплена.";
  }
  if (productTimelineLoadingAll.value && isProductJournalDialogOpen.value) {
    return "Подготавливаем полную ленту журнала для покадрового просмотра.";
  }
  if (!latestProductTimelineEvent.value) {
    return `Всего записей: ${productTimelineTotal.value}.`;
  }
  return `Последняя запись: ${formatDateTime(latestProductTimelineEvent.value.created_at)}. Откройте журнал, чтобы листать события по одному.`;
});
const dialogProductBarcode = computed(() => normalizeEan13OrNull(dialogProduct.value?.barcode));
const dialogProductBarcodeSvg = computed(() =>
  dialogProductBarcode.value ? buildEan13SvgDataUrl(dialogProductBarcode.value) : "",
);
const helpDialogTitle = computed(() =>
  helpDialogScope.value === "page"
    ? "Справка по странице Каталог товаров"
    : helpDialogScope.value === "product_dialog"
      ? "Справка по диалогу Карточка товара"
      : "Справка по диалогу Журнал изменений товара",
);
const helpRaw = computed(() =>
  helpDialogScope.value === "page"
    ? productsPageHelpRaw
    : helpDialogScope.value === "product_dialog"
      ? productCardDialogHelpRaw
      : productJournalDialogHelpRaw,
);
const helpSections = computed(() => parseHelpSections(helpRaw.value));

const productDialogTitle = computed(() => {
  if (productDialogMode.value === "create") {
    return "Создание товара";
  }
  if (productDialogMode.value === "edit") {
    return selectedProductId.value ? `Редактирование · ${form.sku}` : "Редактирование товара";
  }

  return dialogProduct.value ? `Карточка товара · ${dialogProduct.value.sku}` : "Карточка товара";
});

async function syncDialogFromRoute(): Promise<void> {
  if (syncingDialogFromRoute.value) {
    return;
  }

  syncingDialogFromRoute.value = true;

  try {
    const routeMode = readDialogModeFromQuery();
    const routeProductId = readQueryValue(productDialogIdQueryKey);
    const rawJournalEntry = readQueryValue(productJournalEntryQueryKey);
    const routeJournalEntry = readProductJournalEntryFromQuery();

    if (rawJournalEntry.length > 0 && !routeJournalEntry) {
      const nextQuery = { ...route.query };
      delete nextQuery[productJournalEntryQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    if (!routeMode) {
      if (routeProductId.length > 0 || routeJournalEntry) {
        const nextQuery = { ...route.query };
        delete nextQuery[productDialogIdQueryKey];
        delete nextQuery[productJournalEntryQueryKey];
        await router.replace({ query: nextQuery });
        return;
      }
      clearProductDialogState();
      return;
    }

    if (routeMode === "create") {
      if (!(isProductDialogOpen.value && productDialogMode.value === "create")) {
        resetForm();
        resetProductTimelineState();
        clearProductJournalDialogState();
        productDialogMode.value = "create";
        dialogProductId.value = null;
        isProductDialogOpen.value = true;
      }

      if (routeProductId.length > 0 || routeJournalEntry) {
        const nextQuery = { ...route.query };
        delete nextQuery[productDialogIdQueryKey];
        delete nextQuery[productJournalEntryQueryKey];
        await router.replace({ query: nextQuery });
      }
      return;
    }

    if (routeProductId.length === 0) {
      clearProductDialogState();
      const nextQuery = { ...route.query };
      delete nextQuery[productDialogModeQueryKey];
      delete nextQuery[productJournalEntryQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    if (routeMode === "view") {
      const desiredTimelineMode: "preview" | "all" = routeJournalEntry ? "all" : "preview";
      if (!(isProductDialogOpen.value && productDialogMode.value === "view" && dialogProductId.value === routeProductId)) {
        resetProductTimelineState();
        clearProductJournalDialogState();
        dialogProductId.value = routeProductId;
        productDialogMode.value = "view";
        productCommentText.value = "";
        productCommentError.value = "";
        isProductDialogOpen.value = true;
        await loadProductCard(routeProductId, desiredTimelineMode);
        await syncProductJournalDialogFromRoute(routeProductId, routeJournalEntry);
        return;
      }

      if (!productCardState.data.value && !productCardState.loading.value) {
        await loadProductCard(routeProductId, desiredTimelineMode);
      }
      await syncProductJournalDialogFromRoute(routeProductId, routeJournalEntry);
      return;
    }

    const targetProduct = products.value.find((item) => item.product_id === routeProductId);
    if (!targetProduct) {
      clearProductDialogState();
      actionError.value = "Товар не найден или недоступен для редактирования.";
      const nextQuery = { ...route.query };
      delete nextQuery[productDialogModeQueryKey];
      delete nextQuery[productDialogIdQueryKey];
      delete nextQuery[productJournalEntryQueryKey];
      await router.replace({ query: nextQuery });
      return;
    }

    const desiredTimelineMode: "preview" | "all" = routeJournalEntry ? "all" : "preview";
    if (!(isProductDialogOpen.value && productDialogMode.value === "edit" && dialogProductId.value === routeProductId)) {
      applyProductToForm(targetProduct);
      resetProductTimelineState();
      clearProductJournalDialogState();
      dialogProductId.value = routeProductId;
      productDialogMode.value = "edit";
      isProductDialogOpen.value = true;
      productCommentText.value = "";
      productCommentError.value = "";
      productCardState.data.value = null;
      productCardState.error.value = null;
      await loadProductCard(routeProductId, desiredTimelineMode);
      await syncProductJournalDialogFromRoute(routeProductId, routeJournalEntry);
      return;
    }

    if (!productCardState.data.value && !productCardState.loading.value) {
      await loadProductCard(routeProductId, desiredTimelineMode);
    }
    await syncProductJournalDialogFromRoute(routeProductId, routeJournalEntry);
  } finally {
    syncingDialogFromRoute.value = false;
  }
}

async function submitProductComment(): Promise<void> {
  if (!dialogProductId.value) {
    return;
  }

  const commentText = productCommentText.value.trim();
  if (commentText.length === 0) {
    openProductValidationDialog(
      [{ field: "comment", message: "Поле «Комментарий оператора» обязательно для сохранения комментария." }],
      {
        title: "Не удалось сохранить комментарий",
        intro: "Заполните обязательное поле перед сохранением комментария:",
      },
    );
    return;
  }

  savingProductComment.value = true;
  productCommentError.value = "";

  try {
    await adminApi.addComment({
      entity_type: "product",
      entity_id: dialogProductId.value,
      comment_text: commentText,
    });
    productCommentText.value = "";
    await loadProductCard(dialogProductId.value, isProductJournalDialogOpen.value ? "all" : "preview");
  } catch (error) {
    productCommentError.value = formatApiErrorMessage(error, "Не удалось сохранить комментарий");
  } finally {
    savingProductComment.value = false;
  }
}
</script>

<template>
  <AppShell @open-help="openPageHelpDialog">
    <PageHeader
      title="AD-07 · Каталог товаров"
      subtitle="Управление SKU, EAN-13, ценой и активностью ассортимента"
    >
      <template #actions>
        <button
          v-if="state.role === 'admin'"
          type="button"
          class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300 active:translate-y-px active:scale-[0.99]"
          @click="openCreateDialog"
        >
          Новый товар
        </button>
      </template>
    </PageHeader>

    <ErrorBanner v-if="productsState.error.value" :message="productsState.error.value" />
    <ErrorBanner v-if="actionError && !isProductDialogOpen" :message="actionError" />

    <section class="glass-panel mb-4 p-4">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Поиск</span>
          <input
            v-model="filters.search"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
            placeholder="SKU, EAN-13, название, описание"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Активность</span>
          <select
            v-model="filters.active"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="all">Все</option>
            <option value="active">Только активные</option>
            <option value="inactive">Только неактивные</option>
          </select>
        </label>
      </div>
    </section>

    <p v-if="actionSuccess" class="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
      {{ actionSuccess }}
    </p>

    <LoadingBlock v-if="productsState.loading.value && !productsState.data.value" />

    <section v-else class="grid gap-4">
      <article class="glass-panel overflow-hidden">
        <div class="border-b border-slate-200 px-4 py-3">
          <p class="text-sm font-semibold text-slate-800">Найдено товаров: {{ productsState.data.value?.total ?? 0 }}</p>
        </div>

        <div class="hidden overflow-x-auto md:block">
          <table class="min-w-full border-collapse text-sm">
            <thead class="bg-slate-100/80 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th class="px-4 py-3">Фото</th>
                <th class="px-4 py-3">SKU</th>
                <th class="px-4 py-3">Название</th>
                <th class="px-4 py-3">Цена</th>
                <th class="px-4 py-3">Статус</th>
                <th class="px-4 py-3 text-right">Действия</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="item in products"
                :key="item.product_id"
                class="ui-clickable border-b border-slate-100 transition hover:bg-slate-50"
                @click="openViewDialog(item)"
              >
                <td class="px-4 py-3">
                  <img
                    v-if="item.image_url"
                    :src="resolveProductImageUrl(item.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'thumb' })"
                    :alt="item.name"
                    class="aspect-[4/3] w-16 rounded-md border border-slate-200 object-cover"
                    loading="lazy"
                  />
                  <div v-else class="flex aspect-[4/3] w-16 items-center justify-center rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400">
                    Нет фото
                  </div>
                </td>
                <td class="px-4 py-3">
                  <p class="font-semibold text-slate-900">{{ item.sku }}</p>
                  <p v-if="item.barcode" class="mono mt-0.5 text-[11px] text-slate-500">{{ item.barcode }}</p>
                </td>
                <td class="px-4 py-3 text-slate-700">{{ item.name }}</td>
                <td class="px-4 py-3 text-slate-700">{{ formatMoneyMinor(item.price_minor, appConfig.defaultCurrencyCode) }}</td>
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      role="switch"
                      :aria-checked="item.is_active"
                      class="relative inline-flex h-6 w-11 items-center rounded-full transition disabled:opacity-50"
                      :class="item.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                      :disabled="state.role !== 'admin' || rowActionProductId === item.product_id"
                      @click.stop="toggleProductStatus(item)"
                    >
                      <span class="sr-only">Переключить статус товара</span>
                      <span
                        class="inline-block h-4 w-4 transform rounded-full bg-white transition"
                        :class="item.is_active ? 'translate-x-6' : 'translate-x-1'"
                      />
                    </button>
                    <span class="text-xs font-medium" :class="item.is_active ? 'text-emerald-700' : 'text-slate-500'">
                      {{ item.is_active ? "Активен" : "Неактивен" }}
                    </span>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <div class="flex justify-end gap-1.5">
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-800"
                      aria-label="Открыть карточку товара"
                      @click.stop="openViewDialog(item)"
                    >
                      <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                        <path d="M1.5 10s3-5.5 8.5-5.5S18.5 10 18.5 10s-3 5.5-8.5 5.5S1.5 10 1.5 10Z" stroke="currentColor" stroke-width="1.6" />
                        <circle cx="10" cy="10" r="2.7" stroke="currentColor" stroke-width="1.6" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:text-slate-800 disabled:opacity-40"
                      :disabled="state.role !== 'admin'"
                      aria-label="Редактировать товар"
                      @click.stop="openEditDialog(item)"
                    >
                      <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                        <path d="M13.6 3.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4l-8.9 8.9-3.5.8.8-3.5 8.4-8.4Z" stroke="currentColor" stroke-width="1.6" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:border-rose-300 hover:text-rose-700 disabled:opacity-40"
                      :disabled="state.role !== 'admin' || rowActionProductId === item.product_id"
                      aria-label="Удалить товар"
                      @click.stop="removeProduct(item)"
                    >
                      <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                        <path d="M3.5 5.5h13M8 2.8h4M6.3 5.5l.7 10.2h6l.7-10.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                      </svg>
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="space-y-3 p-3 md:hidden">
          <article
            v-for="item in products"
            :key="item.product_id"
            class="rounded-xl border border-slate-200 bg-white p-3"
          >
            <div class="flex items-start justify-between gap-2">
              <div>
                <p class="text-sm font-semibold text-slate-900">{{ item.sku }}</p>
                <p v-if="item.barcode" class="mono mt-0.5 text-[11px] text-slate-500">{{ item.barcode }}</p>
                <p class="mt-0.5 text-sm text-slate-800">{{ item.name }}</p>
              </div>
              <img
                v-if="item.image_url"
                :src="resolveProductImageUrl(item.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'thumb' })"
                :alt="item.name"
                class="h-12 w-16 rounded-md border border-slate-200 object-cover"
                loading="lazy"
              />
              <div v-else class="flex h-12 w-16 items-center justify-center rounded-md border border-dashed border-slate-300 text-[10px] text-slate-400">
                Нет фото
              </div>
            </div>

            <p class="mt-2 text-xs text-slate-600">{{ formatMoneyMinor(item.price_minor, appConfig.defaultCurrencyCode) }}</p>

            <div class="mt-2 flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  :aria-checked="item.is_active"
                  class="relative inline-flex h-6 w-11 items-center rounded-full transition disabled:opacity-50"
                  :class="item.is_active ? 'bg-emerald-500' : 'bg-slate-300'"
                  :disabled="state.role !== 'admin' || rowActionProductId === item.product_id"
                  @click="toggleProductStatus(item)"
                >
                  <span class="sr-only">Переключить статус товара</span>
                  <span
                    class="inline-block h-4 w-4 transform rounded-full bg-white transition"
                    :class="item.is_active ? 'translate-x-6' : 'translate-x-1'"
                  />
                </button>
                <span class="text-xs font-medium" :class="item.is_active ? 'text-emerald-700' : 'text-slate-500'">
                  {{ item.is_active ? "Активен" : "Неактивен" }}
                </span>
              </div>

              <div class="flex gap-1.5">
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600"
                  aria-label="Открыть карточку товара"
                  @click="openViewDialog(item)"
                >
                  <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                    <path d="M1.5 10s3-5.5 8.5-5.5S18.5 10 18.5 10s-3 5.5-8.5 5.5S1.5 10 1.5 10Z" stroke="currentColor" stroke-width="1.6" />
                    <circle cx="10" cy="10" r="2.7" stroke="currentColor" stroke-width="1.6" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 disabled:opacity-40"
                  :disabled="state.role !== 'admin'"
                  aria-label="Редактировать товар"
                  @click="openEditDialog(item)"
                >
                  <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                    <path d="M13.6 3.2a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4l-8.9 8.9-3.5.8.8-3.5 8.4-8.4Z" stroke="currentColor" stroke-width="1.6" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 disabled:opacity-40"
                  :disabled="state.role !== 'admin' || rowActionProductId === item.product_id"
                  aria-label="Удалить товар"
                  @click="removeProduct(item)"
                >
                  <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" aria-hidden="true">
                    <path d="M3.5 5.5h13M8 2.8h4M6.3 5.5l.7 10.2h6l.7-10.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                  </svg>
                </button>
              </div>
            </div>
          </article>
        </div>

        <div v-if="!hasItems" class="p-4">
          <EmptyState title="Товары не найдены" description="Измените фильтры и повторите поиск." />
        </div>
      </article>
    </section>

    <div
      v-if="isProductDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-50 overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-dialog-title"
      @click.self="closeProductDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-2xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 id="product-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            {{ productDialogTitle }}
          </h3>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-800"
              @click="openProductDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              aria-label="Закрыть диалог"
              @click="closeProductDialog"
            >
              ×
            </button>
          </div>
        </div>

        <template v-if="productDialogMode === 'view'">
          <ErrorBanner v-if="productCardState.error.value" class="mt-3" :message="productCardState.error.value" />
          <ErrorBanner v-if="productCommentError" class="mt-3" :message="productCommentError" />
          <LoadingBlock v-if="productCardState.loading.value && !productCard" class="mt-3" />

          <template v-if="dialogProduct">
            <div class="mt-4 grid gap-4 sm:grid-cols-[220px_minmax(0,1fr)]">
              <div>
                <img
                  v-if="dialogProduct.image_url"
                  :src="resolveProductImageUrl(dialogProduct.image_url, { coreApiBaseUrl: appConfig.coreApiBaseUrl, variant: 'large' })"
                  :alt="dialogProduct.name"
                  class="aspect-[4/3] w-full rounded-xl border border-slate-200 object-cover"
                />
                <div v-else class="flex aspect-[4/3] w-full items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-400">
                  Нет фото
                </div>
              </div>

              <dl class="grid gap-2">
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">SKU</dt>
                  <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ dialogProduct.sku }}</dd>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">Штрихкод (EAN-13)</dt>
                  <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ dialogProductBarcode ?? "Не задан" }}</dd>
                  <div v-if="dialogProductBarcodeSvg" class="mt-2 rounded-lg border border-slate-200 bg-white p-2">
                    <img :src="dialogProductBarcodeSvg" :alt="`EAN-13 ${dialogProductBarcode}`" class="mx-auto h-16 w-full object-contain" />
                  </div>
                  <button
                    v-if="dialogProductBarcode"
                    type="button"
                    class="mt-2 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                    @click="printProductBarcode(dialogProduct)"
                  >
                    Печать штрихкода
                  </button>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">Название</dt>
                  <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ dialogProduct.name }}</dd>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">Цена</dt>
                  <dd class="mt-0.5 text-sm font-semibold text-slate-900">
                    {{ formatMoneyMinor(dialogProduct.price_minor, appConfig.defaultCurrencyCode) }}
                  </dd>
                </div>
                <div class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">Статус</dt>
                  <dd class="mt-0.5 text-sm font-semibold" :class="dialogProduct.is_active ? 'text-emerald-700' : 'text-slate-500'">
                    {{ dialogProduct.is_active ? "Активен" : "Неактивен" }}
                  </dd>
                </div>
              </dl>
            </div>

            <div class="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
              <p class="text-[11px] uppercase tracking-wide text-slate-500">Описание</p>
              <p class="mt-1 text-sm text-slate-800">{{ dialogProduct.description_text || "Описание не заполнено." }}</p>
            </div>

            <section v-if="productCard" class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <h4 class="text-sm font-semibold text-slate-800">Параметры товара</h4>
              <dl class="mt-2 grid gap-2 sm:grid-cols-2">
                <div
                  v-for="entry in productCardFieldEntries"
                  :key="entry.key"
                  class="rounded-lg border border-slate-200 bg-white px-3 py-2"
                >
                  <dt class="text-[11px] uppercase tracking-wide text-slate-500">{{ entry.label }}</dt>
                  <dd class="mt-0.5 text-sm font-semibold text-slate-900">{{ entry.value }}</dd>
                </div>
              </dl>
            </section>

            <section v-if="productCard" class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 class="text-sm font-semibold text-slate-800">Журнал изменений ({{ productTimelineTotal }})</h4>
                  <p class="mt-1 text-xs text-slate-500">{{ productJournalSummaryText }}</p>
                </div>
                <button
                  type="button"
                  class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                  :disabled="productTimelineTotal === 0"
                  @click="openProductJournalDialog()"
                >
                  Открыть журнал
                </button>
              </div>
            </section>

            <section v-if="productCard" class="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <h4 class="text-sm font-semibold text-slate-800">Комментарий оператора <span class="text-rose-600">*</span></h4>
              <p class="mt-1 text-xs text-slate-600">Для сохранения комментария поле обязательно.</p>
              <div class="mt-2 flex flex-col gap-2 sm:flex-row">
                <textarea
                  ref="productCommentInputRef"
                  v-model="productCommentText"
                  rows="3"
                  class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none ring-teal-200 transition focus:ring-2"
                  placeholder="Добавьте комментарий к товару"
                />
                <button
                  type="button"
                  class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                  :disabled="savingProductComment"
                  @click="submitProductComment"
                >
                  {{ savingProductComment ? "Сохраняю..." : "Сохранить" }}
                </button>
              </div>
            </section>

            <div class="mt-4 flex flex-wrap justify-end gap-2">
              <button
                v-if="state.role === 'admin'"
                type="button"
                class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-sm font-semibold text-rose-700 transition hover:border-rose-300 hover:text-rose-800 disabled:opacity-40"
                :disabled="rowActionProductId === dialogProduct.product_id"
                @click="removeProduct(dialogProduct)"
              >
                Удалить
              </button>
              <button
                v-if="state.role === 'admin'"
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="openEditDialog(dialogProduct)"
              >
                Редактировать
              </button>
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="closeProductDialog"
              >
                Закрыть
              </button>
            </div>
          </template>

          <template v-else>
            <div class="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
              Товар не найден или был удален.
            </div>
          </template>
        </template>

        <template v-else>
          <p v-if="state.role !== 'admin'" class="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            Редактирование доступно только роли администратора.
          </p>

          <form class="mt-3 space-y-3" @submit.prevent="saveProduct">
            <p class="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              Поля, отмеченные <span class="font-bold text-rose-600">*</span>, обязательны для сохранения.
            </p>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">SKU <span class="text-rose-600">*</span></span>
              <input
                ref="skuInputRef"
                v-model="form.sku"
                type="text"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                :disabled="state.role !== 'admin'"
              />
            </label>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Штрихкод (EAN-13)</span>
              <input
                ref="barcodeInputRef"
                v-model="form.barcode"
                type="text"
                inputmode="numeric"
                maxlength="13"
                class="mono w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                placeholder="5901234123457"
                :disabled="state.role !== 'admin'"
              />
              <p class="mt-1 text-xs text-slate-500">13 цифр с корректной контрольной суммой.</p>
              <p v-if="form.barcode.trim().length > 0 && !formBarcodeNormalized" class="mt-1 text-xs text-rose-600">
                Указанный код не проходит проверку EAN-13.
              </p>
              <div v-if="formBarcodeSvg" class="mt-2 rounded-lg border border-slate-200 bg-white p-2">
                <img :src="formBarcodeSvg" :alt="`EAN-13 ${formBarcodeNormalized}`" class="mx-auto h-16 w-full object-contain" />
              </div>
            </label>

            <section class="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <p class="text-xs font-semibold uppercase tracking-wide text-slate-500">Распознать штрихкод по фото</p>
                  <p class="mt-1 text-xs text-slate-500">
                    Фото штрихкода и выделение нужного фрагмента открываются в отдельном окне. Если распознавание не
                    получится, можно закрыть окно и ввести код вручную.
                  </p>
                </div>
                <button
                  type="button"
                  class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                  :disabled="state.role !== 'admin'"
                  @click="openBarcodeScanDialog"
                >
                  {{ barcodeScanImage ? "Открыть фото штрихкода" : "Загрузить фото штрихкода" }}
                </button>
              </div>
              <p v-if="barcodeScanImage" class="mt-2 text-xs text-slate-600">
                Фото подготовлено. В рабочем окне можно переснять снимок, выделить область и повторить распознавание.
              </p>
              <p v-if="barcodeScanInfo" class="mt-2 text-xs text-emerald-700">{{ barcodeScanInfo }}</p>
              <p v-if="barcodeRecognitionSourceLabel" class="mt-1 text-xs text-slate-600">{{ barcodeRecognitionSourceLabel }}</p>
              <p v-if="barcodeScanError" class="mt-2 text-xs text-rose-600">{{ barcodeScanError }}</p>
            </section>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Название <span class="text-rose-600">*</span></span>
              <input
                ref="nameInputRef"
                v-model="form.name"
                type="text"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                :disabled="state.role !== 'admin'"
              />
            </label>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Описание</span>
              <textarea v-model="form.description_text" rows="3" class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" :disabled="state.role !== 'admin'" />
            </label>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Цена <span class="text-rose-600">*</span></span>
              <input
                ref="priceInputRef"
                v-model="form.price"
                type="text"
                inputmode="decimal"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                placeholder="159,02"
                :disabled="state.role !== 'admin'"
              />
            </label>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Ссылка на изображение</span>
              <input
                ref="imageUrlInputRef"
                v-model="form.image_url"
                type="text"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                :disabled="state.role !== 'admin'"
              />
            </label>

            <label class="block">
              <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Загрузить фото с устройства</span>
              <input
                :key="imageInputKey"
                type="file"
                accept="image/*"
                capture="environment"
                class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                :disabled="state.role !== 'admin'"
                @change="handleImageUpload"
              />
              <p class="mt-1 text-xs text-slate-500">
                Поддерживаются изображения до 10 МБ. После загрузки откроется редактор crop с фиксированным форматом
                {{ PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL }}. Оригинал сохраняется отдельно, а в `image_url` остается короткий адрес.
              </p>
              <p v-if="imageUploadError" class="mt-1 text-xs text-rose-600">{{ imageUploadError }}</p>
            </label>

            <div v-if="imagePreview" class="rounded-xl border border-slate-200 bg-slate-50 p-2">
              <p class="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Превью</p>
              <img :src="imagePreview" alt="Предпросмотр изображения товара" class="aspect-[4/3] w-full rounded-lg border border-slate-200 object-cover" />
              <p class="mt-2 text-xs text-slate-600">
                Кроп для витрины: {{ PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL }}. Оригинал сохраняется, crop можно изменить при следующем редактировании.
              </p>
              <div class="mt-2 flex flex-wrap gap-2">
                <button
                  v-if="state.role === 'admin'"
                  type="button"
                  class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                  @click="openProductImageCropDialog"
                >
                  Редактировать crop
                </button>
                <button
                  v-if="state.role === 'admin'"
                  type="button"
                  class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
                  @click="clearImage"
                >
                  Удалить фото
                </button>
              </div>
            </div>

            <label class="inline-flex items-center gap-2 text-sm text-slate-700">
              <input v-model="form.is_active" type="checkbox" class="h-4 w-4 rounded border-slate-300" :disabled="state.role !== 'admin'" />
              Активен для загрузки и продажи
            </label>

            <p v-if="actionError" class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {{ actionError }}
            </p>

            <div class="flex items-center justify-end gap-2">
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
                @click="closeProductDialog"
              >
                Отмена
              </button>
              <button
                type="submit"
                class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
                :disabled="state.role !== 'admin' || saving"
              >
                {{ saving ? "Сохраняю..." : (productDialogMode === "edit" ? "Сохранить" : "Создать") }}
              </button>
            </div>
          </form>

          <section v-if="productDialogMode === 'edit' && productCard" class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 class="text-sm font-semibold text-slate-800">Журнал изменений ({{ productTimelineTotal }})</h4>
                <p class="mt-1 text-xs text-slate-500">{{ productJournalSummaryText }}</p>
              </div>
              <button
                type="button"
                class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:opacity-40"
                :disabled="productTimelineTotal === 0"
                @click="openProductJournalDialog()"
              >
                Открыть журнал
              </button>
            </div>
          </section>
        </template>
      </section>
    </div>

    <ValidationIssuesDialog
      :open="isProductValidationDialogOpen"
      :title="productValidationDialogTitle"
      :intro="productValidationDialogIntro"
      :issues="productValidationIssueMessages"
      confirm-text="К форме"
      @close="closeProductValidationDialog"
    />

    <TimelineFilmDialog
      :open="isProductJournalDialogOpen"
      title="Журнал изменений товара"
      :events="productTimeline"
      :total="productTimelineTotal"
      :current-entry="productJournalEntryNumber"
      :loading="productTimelineLoadingAll"
      @close="closeProductJournalDialog"
      @previous="navigateProductJournal(1)"
      @next="navigateProductJournal(-1)"
      @open-help="openProductJournalHelpDialog"
    />

    <div
      v-if="isProductImageCropDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[56] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-image-crop-dialog-title"
      @click.self="closeProductImageCropDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="product-image-crop-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Crop фото товара
            </h3>
            <p class="mt-1 text-sm text-slate-600">
              Для витрины фиксируем формат {{ PRODUCT_IMAGE_CANONICAL_ASPECT_RATIO_LABEL }}. Оригинал изображения остается в media и
              будет доступен для повторного редактирования.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="openProductDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              aria-label="Закрыть редактор изображения товара"
              @click="closeProductImageCropDialog"
            >
              ×
            </button>
          </div>
        </div>

        <div v-if="productImageCropDialogLoading" class="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-5 text-sm text-slate-600">
          Загружаем оригинал изображения для редактирования...
        </div>

        <div :class="productImageCropDialogLoading ? 'pointer-events-none opacity-50' : ''">
          <div v-if="productImageCropDialogError" class="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {{ productImageCropDialogError }}
          </div>

          <p v-if="productImageCropDialogInfo" class="mt-4 text-xs text-slate-600">
            {{ productImageCropDialogInfo }}
          </p>

          <div class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <canvas
              ref="productImageCanvas"
              class="w-full touch-none rounded-md border border-slate-200 bg-white"
              @pointerdown="startProductImageSelection"
              @pointermove="updateProductImageSelection"
              @pointerup="finishProductImageSelection"
              @pointercancel="finishProductImageSelection"
            />
          </div>

          <div class="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="resetProductImageCrop"
            >
              Сбросить crop
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="clearImage"
            >
              Удалить фото
            </button>
            <button
              type="button"
              class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="closeProductImageCropDialog"
            >
              Закрыть
            </button>
            <button
              type="button"
              class="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
              @click="applyProductImageCrop"
            >
              Применить crop
            </button>
          </div>
        </div>
      </section>
    </div>

    <div
      v-if="isBarcodeScanDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[57] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-scan-dialog-title"
      @click.self="closeBarcodeScanDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-2xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="barcode-scan-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
              Фото штрихкода и выделение области
            </h3>
            <p class="mt-1 text-sm text-slate-600">
              Загрузите фото, дождитесь автопопытки распознавания или выделите нужный фрагмент и повторите распознавание.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="openProductDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              aria-label="Закрыть окно распознавания штрихкода"
              @click="closeBarcodeScanDialog"
            >
              ×
            </button>
          </div>
        </div>

        <label class="mt-4 block">
          <span class="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">Фото штрихкода</span>
          <input
            :key="barcodePhotoInputKey"
            type="file"
            accept="image/*"
            capture="environment"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            :disabled="state.role !== 'admin' || barcodeRecognizing"
            @change="handleBarcodePhotoUpload"
          />
          <p class="mt-1 text-xs text-slate-500">
            Можно выбрать снимок из галереи или сразу сфотографировать товар камерой телефона.
          </p>
        </label>

        <div v-if="barcodeScanError" class="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {{ barcodeScanError }}
        </div>

        <div v-if="barcodeScanInfo" class="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
          {{ barcodeScanInfo }}
        </div>

        <p v-if="barcodeRecognitionSourceLabel" class="mt-2 text-xs text-slate-600">
          {{ barcodeRecognitionSourceLabel }}
        </p>

        <div v-if="barcodeScanImage" class="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <canvas
            ref="barcodeScanCanvas"
            class="w-full touch-none rounded-md border border-slate-200 bg-white"
            @pointerdown="startBarcodeSelection"
            @pointermove="updateBarcodeSelection"
            @pointerup="finishBarcodeSelection"
            @pointercancel="finishBarcodeSelection"
          />
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
              :disabled="state.role !== 'admin' || barcodeRecognizing"
              @click="detectBarcodeFromSelection('manual')"
            >
              {{ barcodeRecognizing ? "Распознаём..." : "Распознать штрихкод" }}
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              :disabled="state.role !== 'admin' || barcodeRecognizing"
              @click="clearBarcodeSelection"
            >
              Сбросить выделение
            </button>
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              :disabled="state.role !== 'admin' || barcodeRecognizing"
              @click="clearBarcodeScanArea"
            >
              Удалить фото
            </button>
          </div>
        </div>
        <div v-else class="mt-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm text-slate-500">
          После загрузки здесь появится фото. Если автопоиск не найдёт код, выделите штрихкод пальцем и запустите распознавание ещё раз.
        </div>

        <div class="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
            @click="closeBarcodeScanDialog"
          >
            Заполню вручную
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isBarcodeRecognitionDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[58] overflow-y-auto bg-slate-950/45 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="barcode-recognition-dialog-title"
      @click.self="closeBarcodeRecognitionDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-md rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 id="barcode-recognition-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">
            Штрихкод успешно распознан
          </h3>
          <div class="flex items-center gap-2">
            <button
              type="button"
              class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              @click="openProductDialogHelpDialog"
            >
              Справка
            </button>
            <button
              type="button"
              class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
              aria-label="Закрыть сообщение"
              @click="closeBarcodeRecognitionDialog"
            >
              ×
            </button>
          </div>
        </div>

        <p class="mt-3 text-sm text-slate-700">
          Код успешно распознан. Проверьте его перед сохранением товара.
        </p>
        <p class="mono mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-base font-bold text-emerald-800">
          {{ barcodeRecognitionDialogCode }}
        </p>
        <p v-if="barcodeRecognitionDialogSourceLabel" class="mt-2 text-xs text-slate-600">
          {{ barcodeRecognitionDialogSourceLabel }}
        </p>

        <div class="mt-4 flex justify-end">
          <button
            type="button"
            class="rounded-xl bg-teal-700 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-teal-800"
            @click="closeBarcodeRecognitionDialog"
          >
            Понятно
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="isHelpDialogOpen"
      class="ios-dialog-safe-bottom fixed inset-0 z-[60] overflow-y-auto bg-slate-950/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-dialog-title"
      @click.self="closeHelpDialog"
    >
      <section class="glass-panel mx-auto my-0 w-full max-w-3xl rounded-2xl border-slate-200 bg-white p-4 sm:my-4 sm:p-5">
        <div class="flex items-start justify-between gap-3">
          <h3 id="help-dialog-title" class="text-base font-extrabold text-slate-900 sm:text-lg">{{ helpDialogTitle }}</h3>
          <button
            type="button"
            class="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-500 transition hover:border-slate-300 hover:text-slate-700"
            aria-label="Закрыть справку"
            @click="closeHelpDialog"
          >
            ×
          </button>
        </div>

        <div class="mt-3 max-h-[72vh] space-y-4 overflow-y-auto pr-1">
          <section
            v-for="(section, index) in helpSections"
            :key="`help-section-${helpDialogScope}-${index}`"
            class="rounded-xl border border-slate-200 bg-slate-50 p-3"
          >
            <h4 class="text-sm font-bold text-slate-900">{{ section.title }}</h4>
            <p
              v-for="(paragraph, paragraphIndex) in section.paragraphs"
              :key="`help-paragraph-${helpDialogScope}-${index}-${paragraphIndex}`"
              class="mt-2 text-sm text-slate-700"
            >
              {{ paragraph }}
            </p>
            <ol v-if="section.steps.length > 0" class="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-700">
              <li v-for="(step, stepIndex) in section.steps" :key="`help-step-${helpDialogScope}-${index}-${stepIndex}`">
                {{ step }}
              </li>
            </ol>
            <ul v-if="section.bullets.length > 0" class="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              <li
                v-for="(bullet, bulletIndex) in section.bullets"
                :key="`help-bullet-${helpDialogScope}-${index}-${bulletIndex}`"
              >
                {{ bullet }}
              </li>
            </ul>
          </section>
        </div>
      </section>
    </div>
  </AppShell>
</template>
