import { flushPromises, mount } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import UsersPage from '../../src/components/UsersPage.vue';
import { apiService } from '../../src/services/apiService';
import { setAccessToken } from '../../src/services/session';

vi.mock('../../src/services/apiService', () => ({ apiService: { get: vi.fn() } }));

// Na ordem da tabela, que ordena por nome
const users = ['admin', 'auditor', 'operator'].map((role) => ({
  id: role,
  name: role,
  email: `${role}@email.com`,
  role,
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
    window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    apiService.get.mockResolvedValue({
      ok: true,
      json: async () => ({ data: users, meta: { total: users.length } }),
    });
  });

  afterEach(() => {
    wrapper.unmount();
    setAccessToken(null);
  });

  const all = ['Detalhes', 'Editar', 'Trocar senha', 'Excluir'];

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
    expect(actions()).toEqual({ operator: all, admin: all, auditor: ['Detalhes'] });
  });

  it('o auditor também gerencia a conta', async () => {
    await openAs('auditor');

    expect(actions()).toEqual({ operator: all, admin: all, auditor: all });
  });
});
