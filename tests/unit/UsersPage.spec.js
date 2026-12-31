import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UsersPage from '../../src/components/UsersPage.vue';
import { apiService } from '../../src/services/apiService';
import { setAccessToken } from '../../src/services/session';

vi.mock('../../src/services/apiService', () => ({ apiService: { get: vi.fn(), patch: vi.fn() } }));

// Na ordem da tabela, que ordena por nome
const users = ['admin', 'auditor', 'operator'].map((role) => ({
  id: role,
  name: role,
  email: `${role}@email.com`,
  role,
  active: role !== 'operator',
}));

describe('UsersPage', () => {
  let wrapper;

  // Quem entra é o usuário da lista com o mesmo papel
  const openAs = async (role) => {
    const payload = btoa(JSON.stringify({ sub: role, role }));
    setAccessToken(`x.${payload}.x`);
    wrapper = mount(UsersPage, { global: { plugins: [PrimeVue] } });
    await flushPromises();
  };
  const actions = () => Object.fromEntries(
    wrapper.findAll('.actions-row').map((row, index) => [
      users[index].id,
      row.findAll('button').map((button) => button.attributes('aria-label')),
    ]),
  );

  beforeEach(() => {
    vi.clearAllMocks();
    window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    apiService.get.mockResolvedValue({
      ok: true,
      json: async () => ({ data: users, meta: { total: users.length } }),
    });
  });

  afterEach(() => {
    wrapper.unmount();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
    setAccessToken(null);
  });

  const all = ['Detalhes', 'Editar', 'Trocar senha', 'Desativar', 'Excluir'];
  const allInactive = all.map((label) => (label === 'Desativar' ? 'Ativar' : label));

  it('o operador só troca a própria senha', async () => {
    await openAs('operator');

    expect(wrapper.text()).not.toContain('Adicionar usuário');
    expect(actions()).toEqual({
      operator: ['Detalhes', 'Trocar senha'],
      admin: ['Detalhes'],
      auditor: ['Detalhes'],
    });
  });

  it('o administrador gerencia todos, menos o auditor', async () => {
    await openAs('admin');

    expect(wrapper.text()).toContain('Adicionar usuário');
    expect(actions()).toEqual({ operator: allInactive, admin: all, auditor: ['Detalhes'] });
  });

  it('o auditor também gerencia a conta', async () => {
    await openAs('auditor');

    expect(actions()).toEqual({ operator: allInactive, admin: all, auditor: all });
  });

  it('mostra quem está ativo ou inativo', async () => {
    await openAs('admin');

    const labels = wrapper.findAll('tbody tr').map((row) => row.findAll('.p-tag').at(-1).text());
    expect(labels).toEqual(['Ativo', 'Ativo', 'Inativo']);
  });

  it('não deixa desativar a si mesmo', async () => {
    await openAs('admin');

    const [own] = wrapper.findAll('.actions-row');
    expect(own.find('[aria-label="Desativar"]').attributes('disabled')).toBeDefined();
  });

  describe('confirmação', () => {
    const confirmStatus = async (label) => {
      await openAs('auditor');
      await wrapper.find(`[aria-label="${label}"]`).trigger('click');
      await flushPromises();
      [...document.querySelectorAll('[role="dialog"] button')]
        .find((button) => button.textContent.trim() === label)
        .click();
      await flushPromises();
    };

    it.each([
      ['Desativar', 'admin', false],
      ['Ativar', 'operator', true],
    ])('%s salva e recarrega a lista', async (label, id, active) => {
      apiService.patch.mockResolvedValue({ ok: true, json: async () => ({}) });

      await confirmStatus(label);

      expect(apiService.patch).toHaveBeenCalledWith(`/users/${id}/status`, { active });
      expect(apiService.get).toHaveBeenCalledTimes(2);
    });

    it('mostra o erro e não recarrega se falhar', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      apiService.patch.mockResolvedValue({ ok: false, json: async () => ({ message: 'Sem permissão' }) });

      await confirmStatus('Desativar');

      expect(document.querySelector('[role="dialog"]').textContent).toContain('Sem permissão');
      expect(apiService.get).toHaveBeenCalledTimes(1);
    });
  });
});
