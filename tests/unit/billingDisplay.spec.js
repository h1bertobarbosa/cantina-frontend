import { describe, expect, it } from "vitest";
import {
  currency,
  formatAmount,
  formatDateTimeLabel,
  getBillingStatusMeta,
  getPaymentMethodText,
} from "../../src/utils/billingDisplay";

// toLocaleString separa "R$" do valor com espaço não separável
const plain = (text) => text.replace(/\u00a0/g, " ");

describe("billingDisplay", () => {
  it("formata moeda e trata valor ausente ou invalido como zero", () => {
    expect(plain(currency(1234.5))).toBe("R$ 1.234,50");
    expect(plain(currency(null))).toBe("R$ 0,00");
    expect(plain(currency("abc"))).toBe("R$ 0,00");
  });

  it("mostra credito como negativo, sem inverter o que ja e negativo", () => {
    expect(plain(formatAmount(10, "CREDIT"))).toBe("-R$ 10,00");
    expect(plain(formatAmount(-10, "CREDIT"))).toBe("-R$ 10,00");
    expect(plain(formatAmount(10, "DEBIT"))).toBe("R$ 10,00");
  });

  it("usa o status da API e, sem ele, deduz pelo pagamento", () => {
    expect(getBillingStatusMeta({ status: "CREDIT_BALANCE" }).label).toBe("Saldo credor");
    expect(getBillingStatusMeta({ status: "OPEN", amountPayed: 5 }).label).toBe("Em aberto");
    expect(getBillingStatusMeta({ payedAt: "2026-12-10" }).label).toBe("Paga");
    expect(getBillingStatusMeta({ amountPayed: 5 }).label).toBe("Parcial");
    expect(getBillingStatusMeta({}).label).toBe("Em aberto");
  });

  it("traduz o metodo de pagamento e mantem o desconhecido", () => {
    expect(getPaymentMethodText("CASH")).toBe("Dinheiro");
    expect(getPaymentMethodText("OUTRO")).toBe("OUTRO");
    expect(getPaymentMethodText(null)).toBe("N/A");
  });

  it("usa o texto alternativo quando nao ha data", () => {
    expect(formatDateTimeLabel(null, "Nao pago")).toBe("Nao pago");
    expect(formatDateTimeLabel(undefined)).toBe("N/A");
  });
});
