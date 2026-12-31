import { enableAutoUnmount, flushPromises } from "@vue/test-utils";
import Select from "primevue/select";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BillingPayDialog from "../../../src/components/billings/BillingPayDialog.vue";
import { apiService } from "../../../src/services/apiService";
import { deferred, findButton, openDialog, reply, setAmount } from "./helpers";

vi.mock("../../../src/services/apiService", () => ({
  apiService: { patch: vi.fn() },
}));

enableAutoUnmount(afterEach);

const billing = { id: "f1", description: "Fatura mês: 12/2026", amount: 10 };
const CONFIRM_ERROR = "Confirme para pagar acima do saldo.";

describe("BillingPayDialog", () => {
  let wrapper;
  const choosePix = () =>
    wrapper.findComponent(Select).vm.$emit("update:modelValue", "PIX");
  const typeAmount = (value) => setAmount(wrapper, "billing-pay-amount", value);
  const confirmation = () => wrapper.find("#billing-pay-overpayment");
  const submit = async () => {
    await wrapper.find("form").trigger("submit");
    await flushPromises();
  };

  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    apiService.patch.mockReset().mockResolvedValue(reply({ id: "f1" }));
    wrapper = await openDialog(BillingPayDialog, { billing });
  });

  afterEach(() => vi.restoreAllMocks());

  it("paga o saldo sem pedir confirmação e avisa a página", async () => {
    await choosePix();
    expect(confirmation().exists()).toBe(false);

    await submit();

    expect(apiService.patch.mock.calls).toEqual([
      ["/billings/f1/pay", { amount: 10, paymentMethod: "PIX" }],
    ]);
    expect(wrapper.emitted("paid")).toHaveLength(1);
    expect(wrapper.emitted("update:visible")).toEqual([[false]]);
  });

  it("não envia sem método de pagamento ou com valor zero", async () => {
    await typeAmount(0);

    await submit();

    expect(apiService.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Método de pagamento é obrigatório.");
    expect(wrapper.text()).toContain("Informe um valor maior que zero.");
  });

  it("só paga acima do saldo depois da confirmação", async () => {
    await choosePix();
    await typeAmount(15);

    await submit();

    expect(apiService.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toMatch(/passa do saldo em R\$\s5,00/);
    expect(wrapper.text()).toContain(CONFIRM_ERROR);

    await confirmation().setValue(true);
    await submit();

    expect(apiService.patch.mock.calls).toEqual([
      ["/billings/f1/pay", { amount: 15, paymentMethod: "PIX" }],
    ]);
  });

  it("pede nova confirmação quando o valor muda", async () => {
    await choosePix();
    await typeAmount(15);
    await confirmation().setValue(true);
    await typeAmount(150);

    expect(confirmation().element.checked).toBe(false);
    await submit();

    expect(apiService.patch).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(CONFIRM_ERROR);
  });

  it("esquece a confirmação ao reabrir", async () => {
    await choosePix();
    await typeAmount(15);
    await confirmation().setValue(true);

    await wrapper.setProps({ visible: false });
    await wrapper.setProps({ visible: true });
    await choosePix();
    await typeAmount(15);
    await submit();

    expect(apiService.patch).not.toHaveBeenCalled();
  });

  it("mostra o erro da API e continua aberto", async () => {
    apiService.patch.mockResolvedValue(
      reply({ message: "Fatura não encontrada." }, 404)
    );
    await choosePix();

    await submit();

    expect(wrapper.text()).toContain("Fatura não encontrada.");
    expect(wrapper.emitted("paid")).toBeUndefined();
    expect(wrapper.emitted("update:visible")).toBeUndefined();
  });

  it("bloqueia o botão enquanto o pagamento é enviado", async () => {
    const request = deferred();
    apiService.patch.mockReturnValue(request.promise);
    await choosePix();

    await submit();
    const button = () => findButton(wrapper, "Confirmar pagamento");
    expect(button().element.disabled).toBe(true);

    request.resolve(reply({ message: "Falhou." }, 500));
    await flushPromises();
    expect(button().element.disabled).toBe(false);
  });
});
