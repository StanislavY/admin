import { computed, nextTick, ref } from "vue";

export type ValidationDialogIssue<Field extends string> = {
  field: Field;
  message: string;
};

type ValidationDialogOptions = {
  title?: string;
  intro?: string;
};

type UseValidationDialogConfig = {
  defaultTitle?: string;
  defaultIntro?: string;
};

export function useValidationDialog<Field extends string>(config: UseValidationDialogConfig = {}) {
  const defaultTitle = config.defaultTitle ?? "Проверьте заполнение полей";
  const defaultIntro = config.defaultIntro ?? "Перед сохранением заполните обязательные поля:";

  const isOpen = ref(false);
  const issues = ref<ValidationDialogIssue<Field>[]>([]);
  const firstField = ref<Field | null>(null);
  const title = ref(defaultTitle);
  const intro = ref(defaultIntro);
  const messages = computed(() => issues.value.map((issue) => issue.message));

  function reset(): void {
    isOpen.value = false;
    issues.value = [];
    firstField.value = null;
    title.value = defaultTitle;
    intro.value = defaultIntro;
  }

  function open(nextIssues: ValidationDialogIssue<Field>[], options?: ValidationDialogOptions): void {
    issues.value = nextIssues;
    firstField.value = nextIssues[0]?.field ?? null;
    title.value = options?.title ?? defaultTitle;
    intro.value = options?.intro ?? defaultIntro;
    isOpen.value = true;
  }

  async function close(resolveTarget?: (field: Field) => HTMLElement | null): Promise<void> {
    isOpen.value = false;
    const field = firstField.value;
    firstField.value = null;

    if (!field || !resolveTarget) {
      return;
    }

    await nextTick();
    const target = resolveTarget(field);
    if (!target) {
      return;
    }

    window.setTimeout(() => {
      try {
        target.focus({ preventScroll: true });
      } catch {
        target.focus();
      }
      target.scrollIntoView({ block: "center", inline: "nearest" });
    }, 0);
  }

  return {
    isOpen,
    title,
    intro,
    messages,
    reset,
    open,
    close,
  };
}
