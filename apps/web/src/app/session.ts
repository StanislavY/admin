import { computed, reactive } from "vue";
import type { UserRole } from "@postamat/api-client";

const STORAGE_KEY = "postamat.admin-web.session.v1";

interface SessionState {
  name: string;
  role: UserRole | null;
}

const state = reactive<SessionState>({
  name: "",
  role: null,
});

function restoreState(): void {
  if (typeof window === "undefined") {
    return;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    state.name = typeof parsed.name === "string" ? parsed.name : "";
    state.role = parsed.role === "admin" || parsed.role === "operator" ? parsed.role : null;
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }
}

restoreState();

function persistState(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function clearState(): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(STORAGE_KEY);
}

export function useSession() {
  const isAuthenticated = computed(() => state.role !== null && state.name.trim().length > 0);

  function login(name: string, role: UserRole): void {
    state.name = name.trim();
    state.role = role;
    persistState();
  }

  function logout(): void {
    state.name = "";
    state.role = null;
    clearState();
  }

  return {
    state,
    isAuthenticated,
    login,
    logout,
  };
}

export function hasSession(): boolean {
  return state.role !== null && state.name.trim().length > 0;
}
