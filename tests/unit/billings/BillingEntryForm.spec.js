import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import Select from "primevue/select";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BillingEntryForm from "../../../src/components/billings/BillingEntryForm.vue";
import { apiService } from "../../../src/services/apiService";
import { findButton, reply, setAmount } from "./helpers";

vi.mock("../../../src/services/apiService", () => ({
  apiService: { post: vi.fn() },
}));

enableAutoUnmount(afterEach);

const SALE_ERROR =
  "Selecione produto, quantidade inteira e preço maior que zero.";

describe("BillingEntryForm", () => {
  let wrapper;

  const click = (label) => findButton(wrapper, label).trigger("click");
  const submit = async () => {
    await wrapper.find("form").trigger("submit");
    await flushPromises();
  };
  const select = (id, value) =>
    wrapper
      .findAllComponents(Select)
      .find((component) => component.attributes("id") === id)
      .vm.$emit("update:modelValue", value);
  const priceOf = (key) => wrapper.find(`#sale-price-${key}`).element.value;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["Date"],
      now: new Date("2026-12-31T15:00:00Z"),
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
    apiService.post.mockReset().mockResolvedValue(reply({ id: "i1" }));
    wrapper = mount(BillingEntryForm, {
      props: {
        billing: { id: "f1", clientId: "c1" },
        openAmount: 10,
        consumers: [
          { id: "c1", name: "Ana" },
          { id: "c2", name: "Bia" },
        ],
        // O backend devolve o preco como texto
        products: [
          { id: "p1", name: "Suco", price: "5.50" },
          { id: "p2", name: "Bolo", price: "0.10" },
        ],
      },
      global: { plugins: [PrimeVue] },
      attachTo: document.body,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("débito", () => {
    beforeEach(() => click("Débito"));

    it("lança com descrição e data, sem método de pagamento", async () => {
      await setAmount(wrapper, "management-amount", 25);
      await wrapper.find("#management-description").setValue(" Ajuste ");
      await wrapper.find("#management-date").setValue("2026-12-20");

      await submit();

      expect(apiService.post.mock.calls).toEqual([
        [
          "/billings/f1/debits",
          { amount: 25, description: "Ajuste", purchaseDate: "2026-12-20" },
        ],
      ]);
      expect(wrapper.emitted("saved")).toHaveLength(1);
    });

    it("não pede confirmação ao passar do saldo", async () => {
      await setAmount(wrapper, "management-amount", 25);

      expect(wrapper.find("#management-overpayment").exists()).toBe(false);
    });

    it("exige valor e descrição", async () => {
      await wrapper.find("#management-description").setValue("   ");

      await submit();

      expect(apiService.post).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain("Informe um valor maior que zero.");
      expect(wrapper.text()).toContain("Informe a descrição.");
    });
  });

  describe("venda", () => {
    beforeEach(() => click("Venda"));

    it("pede os produtos ao abrir a aba", () => {
      expect(wrapper.emitted("load-products")).toHaveLength(1);
    });

    it("lança os itens para o consumidor escolhido, com a data de hoje", async () => {
      await select("managed-sale-consumer", "c2");
      await select("sale-product-1", "p1");
      await setAmount(wrapper, "sale-quantity-1", 2);
      await click("Adicionar produto");
      await select("sale-product-2", "p2");
      await setAmount(wrapper, "sale-quantity-2", 3);

      expect(priceOf(1)).toMatch(/R\$\s5,50/);
      expect(wrapper.text()).toMatch(/Total: R\$\s11,30/);
      await submit();

      expect(apiService.post.mock.calls).toEqual([
        [
          "/billings/f1/sales",
          {
            clientId: "c2",
            items: [
              { productId: "p1", price: 5.5, quantity: 2 },
              { productId: "p2", price: 0.1, quantity: 3 },
            ],
            buyDate: "2026-12-31",
          },
        ],
      ]);
      expect(wrapper.emitted("saved")).toHaveLength(1);
    });

    it("usa o titular da fatura e aceita alterar o preço", async () => {
      await select("sale-product-1", "p1");
      await setAmount(wrapper, "sale-price-1", 4);

      await submit();

      const [, payload] = apiService.post.mock.calls[0];
      expect(payload.clientId).toBe("c1");
      expect(payload.items).toEqual([
        { productId: "p1", price: 4, quantity: 1 },
      ]);
    });

    it.each([
      ["sem produto", () => setAmount(wrapper, "sale-price-1", 5)],
      ["sem quantidade", () => setAmount(wrapper, "sale-quantity-1", null)],
      ["com preço zero", () => setAmount(wrapper, "sale-price-1", 0)],
    ])("não envia item %s", async (name, change) => {
      if (name !== "sem produto") await select("sale-product-1", "p1");
      await change();

      await submit();

      expect(apiService.post).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain(SALE_ERROR);
    });

    it("não envia se só um dos itens estiver completo", async () => {
      await select("sale-product-1", "p1");
      await click("Adicionar produto");

      await submit();

      expect(apiService.post).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain(SALE_ERROR);
    });

    it("remove o item certo e mantém ao menos um", async () => {
      expect(findButton(wrapper, "Remover produto 1").element.disabled).toBe(
        true
      );
      await select("sale-product-1", "p1");
      await click("Adicionar produto");
      await select("sale-product-2", "p2");

      await click("Remover produto 1");
      await submit();

      const [, payload] = apiService.post.mock.calls[0];
      expect(payload.items).toEqual([
        { productId: "p2", price: 0.1, quantity: 1 },
      ]);
    });

    it("mantém os itens se a API recusar e limpa depois do sucesso", async () => {
      apiService.post.mockResolvedValueOnce(
        reply({ message: "Produto não encontrado." }, 404)
      );
      await select("sale-product-1", "p1");

      await submit();
      expect(wrapper.text()).toContain("Produto não encontrado.");
      expect(wrapper.emitted("saved")).toBeUndefined();
      expect(wrapper.text()).toMatch(/Total: R\$\s5,50/);

      await submit();
      expect(wrapper.emitted("saved")).toHaveLength(1);
      expect(wrapper.text()).toMatch(/Total: R\$\s0,00/);
    });
  });
});
