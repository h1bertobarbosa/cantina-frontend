import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { reactive } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SignUp from '../../src/components/SignUp.vue';
import { apiService } from '../../src/services/apiService';

vi.mock('../../src/services/apiService', () => ({ apiService: { post: vi.fn() } }));

describe('SignUp', () => {
  let wrapper;
  let $route;
  const open = async (hash) => {
    $route = reactive({ hash });
    wrapper = mount(SignUp, {
      global: {
        plugins: [PrimeVue],
        mocks: { $route, $router: { push: vi.fn() }, $toast: { add: vi.fn() } },
      },
    });
    await flushPromises();
  };
  const refuse = (message) => ({ ok: false, json: async () => ({ message }) });

  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  });
  afterEach(() => {
    wrapper.unmount();
    vi.restoreAllMocks();
  });

  it('sem convite, não mostra o formulário nem chama a API', async () => {
    await open('');

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).toContain('só é feito com um link de convite');
    expect(apiService.post).not.toHaveBeenCalled();
  });

  it('com convite recusado, mostra o motivo', async () => {
    apiService.post.mockResolvedValue(refuse('Este convite venceu.'));
    await open('#convite=abc');

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).toContain('Este convite venceu.');
  });

  it('sem conexão, não libera o formulário', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    apiService.post.mockRejectedValue(new Error('offline'));
    await open('#convite=abc');

    expect(wrapper.find('form').exists()).toBe(false);
    expect(wrapper.text()).toContain('Verifique sua conexão');
  });

  it('com convite válido, libera o formulário e envia o código', async () => {
    apiService.post.mockResolvedValueOnce({ ok: true });
    await open('#convite=abc');
    expect(apiService.post).toHaveBeenCalledWith('/signup/check-invite', { inviteToken: 'abc' });

    await wrapper.setData({
      companyName: 'Cantina',
      companyEmail: 'c@email.com',
      companyDocument: '1',
      name: 'Ana',
      email: 'ana@email.com',
      password: 'Senha1234',
    });
    apiService.post.mockResolvedValueOnce(refuse('E-mail já cadastrado.'));
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    const [endpoint, payload] = apiService.post.mock.calls[1];
    expect(endpoint).toBe('/signup');
    expect(payload.inviteToken).toBe('abc');
    expect(wrapper.text()).toContain('E-mail já cadastrado.');
    expect(wrapper.find('form').exists()).toBe(true);
  });

  it('confere de novo quando outro convite é aberto na mesma aba', async () => {
    apiService.post.mockResolvedValueOnce({ ok: true });
    await open('#convite=abc');
    apiService.post.mockResolvedValueOnce(refuse('Este convite venceu.'));
    $route.hash = '#convite=def';
    await flushPromises();

    expect(wrapper.find('form').exists()).toBe(false);
  });
});
