<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  createJSONEditor,
  isContentParseError,
  isContentValidationErrors,
  Mode,
  toJSONContent,
  toTextContent,
  type Content,
  type ContentErrors,
  type JSONEditorPropsOptional,
} from "vanilla-jsoneditor";

export type JsonEditorMode = "tree" | "text" | "table";

type JsonEditorSurfaceMenuPreset = "draft" | "viewer";
type JsonEditorSurfaceValidationResult = { ok: true; message: "" } | { ok: false; message: string };

const props = withDefaults(defineProps<{
  text: string;
  mode: JsonEditorMode;
  readOnly?: boolean;
  menuPreset?: JsonEditorSurfaceMenuPreset;
  mainMenuBar?: boolean;
  navigationBar?: boolean;
  statusBar?: boolean;
  askToFormat?: boolean;
  minHeight?: string;
}>(), {
  readOnly: false,
  menuPreset: "draft",
  mainMenuBar: false,
  navigationBar: true,
  statusBar: true,
  askToFormat: false,
  minHeight: "24rem",
});

const emit = defineEmits<{
  "update:text": [value: string];
  "update:mode": [value: JsonEditorMode];
  "validation-change": [message: string];
}>();

type JsonEditorInstance = ReturnType<typeof createJSONEditor>;

const rootRef = ref<HTMLDivElement | null>(null);
const lastSerializedText = ref(props.text);
const lastValidationMessage = ref("");
let editor: JsonEditorInstance | null = null;

function formatContentErrors(contentErrors: ContentErrors | undefined): string {
  if (!contentErrors) {
    return "";
  }
  if (isContentParseError(contentErrors)) {
    const parts = [contentErrors.parseError.message];
    if (typeof contentErrors.parseError.line === "number" && typeof contentErrors.parseError.column === "number") {
      parts.push(`Строка ${contentErrors.parseError.line}, позиция ${contentErrors.parseError.column}.`);
    }
    return parts.join(" ");
  }
  if (isContentValidationErrors(contentErrors)) {
    if (contentErrors.validationErrors.length === 0) {
      return "";
    }
    return contentErrors.validationErrors
      .map((issue) => {
        const path = issue.path.length > 0 ? issue.path.join(".") : "$";
        return `${path}: ${issue.message}`;
      })
      .join("\n");
  }
  return "JSON содержит ошибки.";
}

function resolveEffectiveMode(text: string, mode: JsonEditorMode): JsonEditorMode {
  if (mode === "text") {
    return "text";
  }
  try {
    JSON.parse(text);
    return mode;
  } catch {
    return "text";
  }
}

function resolveEditorState(text: string, mode: JsonEditorMode): { effectiveMode: JsonEditorMode; content: Content } {
  const effectiveMode = resolveEffectiveMode(text, mode);
  return {
    effectiveMode,
    content: effectiveMode === "text" ? { text } : { json: JSON.parse(text) },
  };
}

function serializeContent(content: Content): string {
  return "text" in content ? content.text : JSON.stringify(content.json, null, 2);
}

function emitValidation(message: string): void {
  if (message === lastValidationMessage.value) {
    return;
  }
  lastValidationMessage.value = message;
  emit("validation-change", message);
}

function buildEditorProps(): JSONEditorPropsOptional {
  const { effectiveMode, content } = resolveEditorState(props.text, props.mode);
  if (effectiveMode !== props.mode) {
    queueMicrotask(() => emit("update:mode", effectiveMode));
  }
  return {
    content,
    readOnly: props.readOnly,
    mode: Mode[effectiveMode],
    mainMenuBar: props.mainMenuBar,
    navigationBar: props.navigationBar,
    statusBar: props.statusBar,
    askToFormat: props.askToFormat,
    onChange: (updatedContent, _previousContent, status) => {
      const serialized = serializeContent(updatedContent);
      lastSerializedText.value = serialized;
      emit("update:text", serialized);
      emitValidation(formatContentErrors(status.contentErrors));
    },
    onChangeMode: (nextMode) => {
      const normalizedMode = nextMode === Mode.text ? "text" : nextMode === Mode.table ? "table" : "tree";
      emit("update:mode", normalizedMode);
    },
    onRenderContextMenu: props.readOnly ? () => false : undefined,
    onError: (error) => {
      emitValidation(error instanceof Error ? error.message : String(error));
    },
  };
}

async function mountEditor(): Promise<void> {
  if (!rootRef.value) {
    return;
  }
  editor = createJSONEditor({
    target: rootRef.value,
    props: buildEditorProps(),
  });
}

function updateEditorProps(): void {
  if (!editor) {
    return;
  }
  editor.updateProps(buildEditorProps());
}

watch(
  () => props.text,
  (nextText) => {
    if (nextText === lastSerializedText.value) {
      return;
    }
    lastSerializedText.value = nextText;
    updateEditorProps();
  },
);

watch(
  () => [props.mode, props.readOnly, props.mainMenuBar, props.navigationBar, props.statusBar, props.askToFormat] as const,
  () => {
    updateEditorProps();
  },
);

onMounted(async () => {
  await mountEditor();
});

onBeforeUnmount(async () => {
  if (!editor) {
    return;
  }
  await editor.destroy();
  editor = null;
});

function validateDocument(): JsonEditorSurfaceValidationResult {
  if (!editor) {
    return { ok: false, message: "Редактор еще не инициализирован." };
  }
  try {
    const validationMessage = formatContentErrors(editor.validate());
    emitValidation(validationMessage);
    if (validationMessage.length > 0) {
      return { ok: false, message: validationMessage };
    }
    return { ok: true, message: "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    emitValidation(message);
    return { ok: false, message };
  }
}

function formatDocument(): JsonEditorSurfaceValidationResult {
  if (!editor) {
    return { ok: false, message: "Редактор еще не инициализирован." };
  }
  try {
    const currentContent = editor.get();
    const jsonContent = toJSONContent(currentContent);
    const formattedText = toTextContent(jsonContent, 2).text;
    lastSerializedText.value = formattedText;
    editor.set(props.mode === "text" ? { text: formattedText } : jsonContent);
    emit("update:text", formattedText);
    emitValidation("");
    return { ok: true, message: "" };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    emitValidation(message);
    return { ok: false, message };
  }
}

function focusEditor(): void {
  editor?.focus();
}

defineExpose({
  formatDocument,
  validateDocument,
  focusEditor,
});

const surfaceStyle = computed(() => ({
  "--json-editor-min-height": props.minHeight,
}));
</script>

<template>
  <div
    class="hardware-json-surface"
    :class="{
      'hardware-json-surface--readonly': readOnly,
      'hardware-json-surface--viewer': menuPreset === 'viewer',
      'hardware-json-surface--tree': mode === 'tree',
      'hardware-json-surface--text': mode === 'text',
    }"
    :style="surfaceStyle"
  >
    <div ref="rootRef" class="hardware-json-surface__mount"></div>
  </div>
</template>

<style scoped>
.hardware-json-surface {
  --jse-theme-color: #0f766e;
  --jse-theme-color-highlight: #0d9488;
  --jse-font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  --jse-font-family-mono: "SFMono-Regular", "Consolas", "Liberation Mono", monospace;
  --jse-font-size: 14px;
  --jse-font-size-main-menu: 13px;
  --jse-font-size-mono: 13px;
  --jse-line-height: 1.35;
  --jse-indent-size: 1.1rem;
  --jse-padding: 6px;
  --jse-main-border: 1px solid #cbd5e1;
  --jse-background-color: #ffffff;
  --jse-contents-background-color: #ffffff;
  --jse-panel-background: #f8fafc;
  --jse-panel-border: 1px solid #e2e8f0;
  --jse-panel-color: #334155;
  --jse-panel-color-readonly: #64748b;
  --jse-navigation-bar-background: #f8fafc;
  --jse-navigation-bar-background-highlight: #f1f5f9;
  --jse-context-menu-background: #ffffff;
  --jse-context-menu-color: #0f172a;
  --jse-context-menu-background-highlight: #eff6ff;
  --jse-input-border: 1px solid #cbd5e1;
  --jse-input-border-focus: 1px solid #0f766e;
  --jse-input-background: #ffffff;
  --jse-input-background-readonly: #f8fafc;
  --jse-input-radius: 8px;
  --jse-button-background: #ffffff;
  --jse-button-background-highlight: #f8fafc;
  --jse-button-color: #334155;
  --jse-button-primary-background: #0f766e;
  --jse-button-primary-background-highlight: #0d9488;
  --jse-button-primary-color: #ffffff;
  --jse-button-secondary-background: #ffffff;
  --jse-button-secondary-background-highlight: #f8fafc;
  --jse-button-secondary-color: #334155;
  --jse-text-color: #0f172a;
  --jse-text-readonly: #334155;
  --jse-delimiter-color: #64748b;
  --jse-key-color: #0f172a;
  --jse-value-color-string: #0f766e;
  --jse-value-color-number: #7c3aed;
  --jse-value-color-boolean: #0369a1;
  --jse-value-color-null: #64748b;
  --jse-selection-background-color: rgba(13, 148, 136, 0.12);
  --jse-selection-background-inactive-color: rgba(148, 163, 184, 0.18);
  --jse-hover-background-color: rgba(15, 118, 110, 0.08);
  --jse-message-error-background: #fff1f2;
  --jse-message-error-color: #be123c;
  --jse-message-warning-background: #fffbeb;
  --jse-message-warning-color: #b45309;
  --jse-message-info-background: #f0fdfa;
  --jse-message-info-color: #0f766e;
  --jse-tooltip-background: #ffffff;
  --jse-tooltip-color: #0f172a;
  --jse-tooltip-border: 1px solid #cbd5e1;
}

.hardware-json-surface--readonly {
  --jse-background-color: #f8fafc;
  --jse-contents-background-color: #f8fafc;
}

.hardware-json-surface__mount {
  min-height: var(--json-editor-min-height);
}

.hardware-json-surface :deep(.jse-main) {
  min-height: var(--json-editor-min-height);
  border: 1px solid #cbd5e1;
  border-radius: 0;
  overflow: hidden;
}

.hardware-json-surface :deep(.jse-main > .jse-text-mode),
.hardware-json-surface :deep(.jse-main > .jse-tree-mode) {
  min-height: calc(var(--json-editor-min-height) - 2px);
}

.hardware-json-surface :deep(.jse-main > .jse-text-mode .cm-editor) {
  min-height: calc(var(--json-editor-min-height) - 2px);
}

.hardware-json-surface--tree :deep(.jse-main > .jse-tree-mode) {
  min-height: 0;
}

.hardware-json-surface--tree :deep(.jse-main .jse-contents) {
  min-height: auto;
}

.hardware-json-surface--tree :deep(.jse-main .jse-value) {
  line-height: 1.3;
}

.hardware-json-surface--tree :deep(.jse-main button) {
  min-height: 1.5rem;
}

.hardware-json-surface :deep(.jse-main button),
.hardware-json-surface :deep(.jse-main select),
.hardware-json-surface :deep(.jse-main input) {
  font: inherit;
}

.hardware-json-surface :deep(.jse-main .jse-menu) {
  border-bottom: 1px solid #e2e8f0;
}

.hardware-json-surface :deep(.jse-main .jse-navigation-bar) {
  border-bottom: 1px solid #e2e8f0;
}

.hardware-json-surface :deep(.jse-main .jse-navigation-bar),
.hardware-json-surface :deep(.jse-main .jse-context-menu),
.hardware-json-surface :deep(.jse-main .jse-menu) {
  font-size: 12px;
}
</style>
