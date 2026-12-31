import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BillingManagementDialog from "../../../src/components/billings/BillingManagementDialog.vue";
import { apiService } from "../../../src/services/apiService";
import { deferred, findButton, openDialog, reply, setAmount } from "./helpers";

vi.mock("../../../src/services/apiService", () => ({
  apiService: { get: vi.fn(), post: vi.fn() },
}));

enableAutoUnmount(afterEach);

const STALE_MESSAGE =
  "Extrato desatualizado. Atualize antes de fazer outro lançamento.";

const ledgerOf = (openAmount, billing = {}) => ({
  billing: {
    id: "f1",
    clientId: "c1",
    clientName: "Ana",
    status: "OPEN",
    amountPayed: 0,
    ...billing,
  },
  openAmount,
  ledgerTotal: openAmount,
  creditBalance: 0,
  items: [
    {
      id: "i1",
      clientName: "Ana",
      description: "Lanche",
      amount: openAmount,
      type: "DEBIT",
      createdAt: "2026-12-31T12:00:00.000Z",
    },
  ],
});

describe("BillingManagementDialog", () => {
  let wrapper;
  let ledgerReplies;
  let productReplies;

  const open = async () => {
    wrapper = await openDialog(BillingManagementDialog, {
      billing: { id: "f1" },
    });
    await flushPromises();
  };
  const entryForm = () => wrapper.find("form.management-form");
  const typeAmount = (value) => setAmount(wrapper, "management-amount", value);
  const submitEntry = async () => {
    await entryForm().trigger("submit");
    await flushPromises();
  };
  const click = async (label) => {
    await findButton(wrapper, label).trigger("click");
    await flushPromises();
  };

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    ledgerReplies = [reply(ledgerOf(10))];
    productReplies = [];
    apiService.post.mockReset().mockResolvedValue(reply({ id: "i2" }));
    apiService.get.mockReset().mockImplementation(async (url) => {
      if (url === "/billings/f1/ledger") return ledgerReplies.shift();
      if (url === "/clients/c1/dependencies") {
        return reply({ client: { id: "c1", name: "Ana" }, dependents: [] });
      }
      if (url.startsWith("/products?")) return productReplies.shift();
      throw new Error(`Chamada inesperada: ${url}`);
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it("lança o crédito e mostra o extrato atualizado", async () => {
    ledgerReplies.push(reply(ledgerOf(6)));
    await open();
    await typeAmount(4);

    await submitEntry();

    expect(apiService.post.mock.calls).toEqual([
      [
        "/billings/f1/credits",
        { amount: 4, description: undefined, paymentMethod: "PIX" },
      ],
    ]);
    expect(wrapper.find(".management-summary").text()).toMatch(/R\$\s6,00/);
    expect(wrapper.emitted("changed")).toHaveLength(1);
    expect(entryForm().isVisible()).toBe(true);
  });

  it("só lança crédito acima do saldo depois da confirmação", async () => {
    ledgerReplies.push(reply(ledgerOf(0, { status: "PAID" })));
    await open();
    await typeAmount(12);

    await submitEntry();

    expect(apiService.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(
      "Confirme para lançar crédito acima do saldo."
    );

    await wrapper.find("#management-overpayment").setValue(true);
    await submitEntry();

    expect(apiService.post).toHaveBeenCalledTimes(1);
  });

  it("com saldo credor, trata todo o crédito como excedente", async () => {
    ledgerReplies = [reply(ledgerOf(-5, { status: "CREDIT_BALANCE" }))];
    await open();
    await typeAmount(3);

    await submitEntry();

    expect(apiService.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toMatch(/passa do saldo em R\$\s3,00/);
  });

  it("bloqueia novos lançamentos se o extrato não atualizar, até atualizar", async () => {
    ledgerReplies.push(
      reply({ message: "Fora do ar." }, 500),
      reply(ledgerOf(6))
    );
    await open();
    await typeAmount(4);

    await submitEntry();

    expect(wrapper.text()).toContain(STALE_MESSAGE);
    expect(wrapper.text()).toContain("Fora do ar.");
    expect(entryForm().isVisible()).toBe(false);
    expect(findButton(wrapper, "Estornar lançamento")).toBeUndefined();
    expect(wrapper.emitted("changed")).toBeUndefined();

    await click("Atualizar extrato");

    expect(wrapper.text()).not.toContain(STALE_MESSAGE);
    expect(entryForm().isVisible()).toBe(true);
    expect(findButton(wrapper, "Estornar lançamento")).toBeDefined();
    expect(wrapper.emitted("changed")).toHaveLength(1);
    expect(apiService.post).toHaveBeenCalledTimes(1);
  });

  it("não envia o mesmo lançamento duas vezes", async () => {
    const request = deferred();
    apiService.post.mockReturnValue(request.promise);
    ledgerReplies.push(reply(ledgerOf(6)));
    await open();
    await typeAmount(4);

    await submitEntry();
    await submitEntry();
    request.resolve(reply({ id: "i2" }));
    await flushPromises();
    // O formulario foi limpo: enviar de novo nao repete o lancamento
    await submitEntry();

    expect(apiService.post).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("Informe um valor maior que zero.");
  });

  it("mostra o erro do lançamento sem recarregar o extrato", async () => {
    apiService.post.mockResolvedValue(
      reply({ message: "Esta fatura não aceita novos lançamentos." }, 409)
    );
    await open();
    await typeAmount(4);

    await submitEntry();

    expect(wrapper.text()).toContain(
      "Esta fatura não aceita novos lançamentos."
    );
    expect(wrapper.text()).not.toContain(STALE_MESSAGE);
    expect(entryForm().isVisible()).toBe(true);
    expect(wrapper.emitted("changed")).toBeUndefined();
  });

  it("estorna com motivo e atualiza o extrato", async () => {
    ledgerReplies.push(reply(ledgerOf(0)));
    await open();
    await click("Estornar lançamento");
    const reason = wrapper.find("#reversal-reason");
    const submitReversal = async () => {
      await wrapper.findAll("form").at(-1).trigger("submit");
      await flushPromises();
    };

    await submitReversal();
    expect(apiService.post).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Informe o motivo do estorno.");

    await reason.setValue(" Valor errado ");
    await submitReversal();

    expect(apiService.post.mock.calls).toEqual([
      ["/billings/f1/items/i1/reversal", { reason: "Valor errado" }],
    ]);
    expect(wrapper.emitted("changed")).toHaveLength(1);
  });

  it("busca os produtos na aba Venda, tenta de novo após erro e não repete", async () => {
    const productCalls = () =>
      apiService.get.mock.calls.filter(([url]) => url.startsWith("/products?"));
    productReplies = [
      reply({ message: "Fora do ar." }, 500),
      reply({ data: [{ id: "p1", name: "Suco", price: "5.50" }] }),
    ];
    await open();
    expect(productCalls()).toHaveLength(0);

    await click("Venda");
    expect(wrapper.text()).toContain("Fora do ar.");

    await click("Crédito");
    await click("Venda");
    expect(wrapper.text()).not.toContain("Fora do ar.");

    await click("Crédito");
    await click("Venda");
    expect(productCalls()).toHaveLength(2);
  });

  it("não permite lançar em fatura paga", async () => {
    ledgerReplies = [reply(ledgerOf(0, { status: "PAID" }))];
    await open();

    expect(entryForm().isVisible()).toBe(false);
    expect(findButton(wrapper, "Estornar lançamento")).toBeUndefined();
  });
});
