import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import InvitesPage from '../../src/components/InvitesPage.vue';
import { apiService } from '../../src/services/apiService';
import { readInviteToken } from '../../src/utils/inviteLink';

vi.mock('../../src/services/apiService', () => ({
  apiService: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

const invites = ['pending', 'used', 'expired'].map((status) => ({
  id: status,
  description: `Convite ${status}`,
  status,
  accountName: status === 'used' ? 'Cantina da Ana' : null,
}));

describe('InvitesPage', () => {
  let wrapper;
  const button = (text) => [...document.querySelectorAll('button')]
    .find((element) => element.textContent.trim() === text);
  const click = async (text) => {
    button(text).click();
    await flushPromises();
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    apiService.get.mockResolvedValue({
      ok: true,
      json: async () => ({ data: invites, meta: { total: invites.length } }),
    });
    wrapper = mount(InvitesPage, { attachTo: document.body, global: { plugins: [PrimeVue] } });
    await flushPromises();
  });
  afterEach(() => {
    wrapper.unmount();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('mostra a situação e só exclui convite não usado', () => {
    const rows = wrapper.findAll('tbody tr');

    expect(rows.map((row) => row.find('.p-tag').text())).toEqual(['Pendente', 'Usado', 'Vencido']);
    expect(rows.map((row) => row.find('[aria-label="Excluir"]').exists())).toEqual([true, false, true]);
    expect(rows[1].text()).toContain('Cantina da Ana');
  });

  it('exige para quem é o convite', async () => {
    await click('Gerar convite');
    document.querySelector('form').dispatchEvent(new Event('submit'));
    await flushPromises();

    expect(document.body.textContent).toContain('Informe para quem é o convite.');
    expect(apiService.post).not.toHaveBeenCalled();
  });

  it('gera o link e copia', async () => {
    const writeText = vi.fn();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    apiService.post.mockResolvedValue({ ok: true, json: async () => ({ token: 'abc' }) });

    await click('Gerar convite');
    const input = document.querySelector('#invite-description');
    input.value = ' Ana ';
    input.dispatchEvent(new Event('input'));
    document.querySelector('form').dispatchEvent(new Event('submit'));
    await flushPromises();
    await click('Copiar link');

    expect(apiService.post).toHaveBeenCalledWith('/signup-invites', { description: 'Ana' });
    const [[link]] = writeText.mock.calls;
    expect(readInviteToken(new URL(link).hash)).toBe('abc');
    expect(new URL(link).pathname).toBe('/signup');
    expect(button('Copiado')).toBeTruthy();
  });

  it('exclui o convite e recarrega a lista', async () => {
    apiService.delete.mockResolvedValue({ ok: true, status: 204 });
    await wrapper.find('[aria-label="Excluir"]').trigger('click');
    await flushPromises();
    await click('Excluir');

    expect(apiService.delete).toHaveBeenCalledWith('/signup-invites/pending');
    expect(apiService.get).toHaveBeenCalledTimes(2);
  });
});
