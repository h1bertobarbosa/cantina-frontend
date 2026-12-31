import { describe, expect, it, vi } from "vitest";
import { handleCurrencyDecimalKey } from "../../src/utils/currencyInput";

function press(key, value, start, end = start) {
  const input = document.createElement("input");
  input.value = value;
  input.setSelectionRange(start, end);
  const onInput = vi.fn();
  input.addEventListener("input", onInput);
  input.addEventListener("keydown", handleCurrencyDecimalKey);
  const event = new KeyboardEvent("keydown", { key, cancelable: true });
  input.dispatchEvent(event);
  return { value: input.value, prevented: event.defaultPrevented, onInput };
}

describe("handleCurrencyDecimalKey", () => {
  it.each([".", "Decimal"])("troca a tecla %s por virgula na posicao do cursor", (key) => {
    const result = press(key, "1250", 2);

    expect(result.value).toBe("12,50");
    expect(result.prevented).toBe(true);
    expect(result.onInput).toHaveBeenCalledTimes(1);
  });

  it("substitui o texto selecionado", () => {
    expect(press(".", "12990", 2, 3).value).toBe("12,90");
  });

  it("nao interfere nas outras teclas", () => {
    const result = press("5", "12", 2);

    expect(result.value).toBe("12");
    expect(result.prevented).toBe(false);
    expect(result.onInput).not.toHaveBeenCalled();
  });
});
