import { mount } from "@vue/test-utils";
import PrimeVue from "primevue/config";
import InputNumber from "primevue/inputnumber";

export const reply = (body, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => body,
});

export function deferred() {
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  return { promise, resolve };
}

// Monta fechado e abre depois, como a pagina faz: os dialogos carregam os dados ao abrir
export async function openDialog(component, props) {
  const wrapper = mount(component, {
    props: { visible: false, ...props },
    // Sem o teleport, o conteudo do dialogo fica ao alcance do wrapper
    global: { plugins: [PrimeVue], stubs: { teleport: true } },
    attachTo: document.body,
  });
  await wrapper.setProps({ visible: true });
  return wrapper;
}

export const findButton = (wrapper, label) =>
  wrapper
    .findAll("button")
    .find(
      (button) =>
        button.text() === label || button.attributes("aria-label") === label
    );

export async function setAmount(wrapper, id, value) {
  const input = wrapper
    .findAllComponents(InputNumber)
    .find((component) => component.find(`#${id}`).exists());
  await input.vm.$emit("update:modelValue", value);
}
