<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import type { UserRole } from "@postamat/api-client";
import { useSession } from "@/app/session";
import ValidationIssuesDialog from "@/components/ValidationIssuesDialog.vue";
import { useValidationDialog } from "@/composables/useValidationDialog";

const router = useRouter();
const { login } = useSession();

const name = ref("");
const role = ref<UserRole>("operator");
const nameInputRef = ref<HTMLInputElement | null>(null);
const loginValidation = useValidationDialog<"name">({
  defaultTitle: "Не удалось войти",
  defaultIntro: "Исправьте поле перед продолжением:",
});
const isLoginValidationDialogOpen = loginValidation.isOpen;
const loginValidationDialogTitle = loginValidation.title;
const loginValidationDialogIntro = loginValidation.intro;
const loginValidationMessages = loginValidation.messages;

async function submit(): Promise<void> {
  if (name.value.trim().length < 2) {
    loginValidation.open([{ field: "name", message: "Введите имя не короче 2 символов." }]);
    return;
  }

  loginValidation.reset();
  login(name.value, role.value);
  await router.replace({ name: "dashboard" });
}

async function closeLoginValidationDialog(): Promise<void> {
  await loginValidation.close(() => nameInputRef.value);
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center px-4 py-10">
    <section class="glass-panel w-full max-w-md p-6 page-enter md:p-8">
      <p class="text-xs uppercase tracking-[0.24em] text-teal-700">AD-01</p>
      <h1 class="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">Вход в Admin Panel</h1>
      <p class="mt-2 text-sm text-slate-600">
        Режим оператора и администратора. Все write-действия ограничиваются ролью.
      </p>

      <form class="mt-6 space-y-4" @submit.prevent="submit">
        <label class="block">
          <span class="mb-1 block text-sm font-semibold text-slate-700">Имя сотрудника</span>
          <input
            ref="nameInputRef"
            v-model="name"
            type="text"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
            placeholder="Например, Анна"
          />
        </label>

        <label class="block">
          <span class="mb-1 block text-sm font-semibold text-slate-700">Роль</span>
          <select
            v-model="role"
            class="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none ring-teal-200 transition focus:ring-2"
          >
            <option value="operator">Оператор</option>
            <option value="admin">Администратор</option>
          </select>
        </label>

        <button
          type="submit"
          class="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Войти
        </button>
      </form>
    </section>

    <ValidationIssuesDialog
      :open="isLoginValidationDialogOpen"
      :title="loginValidationDialogTitle"
      :intro="loginValidationDialogIntro"
      :issues="loginValidationMessages"
      @close="closeLoginValidationDialog"
    />
  </main>
</template>
