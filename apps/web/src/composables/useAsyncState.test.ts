import { describe, expect, it } from "vitest";
import { useAsyncState } from "./useAsyncState";

describe("useAsyncState", () => {
  it("marks state as settled after successful load", async () => {
    const state = useAsyncState<number>();

    expect(state.hasSettledOnce.value).toBe(false);

    await state.run(async () => 42);

    expect(state.data.value).toBe(42);
    expect(state.error.value).toBeNull();
    expect(state.loading.value).toBe(false);
    expect(state.hasSettledOnce.value).toBe(true);
  });

  it("marks state as settled after failed load", async () => {
    const state = useAsyncState<number>();

    await state.run(async () => {
      throw new Error("boom");
    });

    expect(state.data.value).toBeNull();
    expect(state.error.value).toBe("boom");
    expect(state.loading.value).toBe(false);
    expect(state.hasSettledOnce.value).toBe(true);
  });

  it("resets data and settled flag", async () => {
    const state = useAsyncState<number>();

    await state.run(async () => 7);
    state.reset();

    expect(state.data.value).toBeNull();
    expect(state.error.value).toBeNull();
    expect(state.loading.value).toBe(false);
    expect(state.hasSettledOnce.value).toBe(false);
  });
});
