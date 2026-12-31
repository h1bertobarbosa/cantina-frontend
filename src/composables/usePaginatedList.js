import { computed, onScopeDispose, ref, watch } from 'vue';
import { apiService } from '../services/apiService';
import { normalizeMessages } from '../utils/normalizeMessages';

const SEARCH_DEBOUNCE_MS = 400;

/**
 * Listagem paginada da API, com busca e ordenacao.
 *
 * @param {string} endpoint ex.: '/products'
 * @param {object} options
 * @param {'orderBy'|'sortBy'} options.sortParam nome que o endpoint espera para o campo de ordenacao
 * @param {string} options.defaultSortField
 * @param {1|-1} [options.defaultSortOrder]
 * @param {string} options.errorMessage usada quando a API nao envia mensagem
 * @param {() => object} [options.getFilters] filtros extras da query; valores vazios sao omitidos.
 *   Quando um deles muda, a lista recarrega da primeira pagina
 * @param {() => string|null} [options.validateFilters] mensagem de erro que impede a requisicao
 */
export function usePaginatedList(endpoint, options) {
  const {
    sortParam,
    defaultSortField,
    defaultSortOrder = 1,
    errorMessage,
    getFilters,
    validateFilters,
  } = options;

  const items = ref([]);
  const loading = ref(false);
  const errorMessages = ref([]);
  const searchQuery = ref('');
  const page = ref(1);
  const perPage = ref(10);
  const total = ref(0);
  const sortField = ref(defaultSortField);
  const sortOrder = ref(defaultSortOrder);

  const firstRecordIndex = computed(() => (page.value - 1) * perPage.value);

  const buildQuery = () => {
    const params = new URLSearchParams({
      page: String(page.value),
      perPage: String(perPage.value),
      [sortParam]: sortField.value,
      orderDir: sortOrder.value === -1 ? 'desc' : 'asc',
    });

    if (searchQuery.value) {
      params.append('search', searchQuery.value);
    }

    Object.entries(getFilters?.() || {}).forEach(([name, value]) => {
      if (value) {
        params.append(name, value);
      }
    });

    return params.toString();
  };

  // linhas antigas nao podem parecer resultado dos filtros atuais
  const failWith = (messages) => {
    items.value = [];
    total.value = 0;
    errorMessages.value = messages;
  };

  // so a resposta da ultima requisicao pode atualizar a lista
  let latestRequest = 0;
  const load = async () => {
    const request = ++latestRequest;

    const invalidFilters = validateFilters?.();
    if (invalidFilters) {
      loading.value = false;
      failWith([invalidFilters]);
      return;
    }

    loading.value = true;
    errorMessages.value = [];

    try {
      const response = await apiService.get(`${endpoint}?${buildQuery()}`);
      const data = await response.json();

      if (request !== latestRequest) {
        return;
      }

      if (!response.ok) {
        console.error(`Erro ao listar ${endpoint}:`, data);
        failWith(normalizeMessages(data, `Erro ${response.status}: ${errorMessage}`));
        return;
      }

      items.value = data.data || [];
      page.value = Number(data.meta?.page || 1);
      perPage.value = Number(data.meta?.perPage || perPage.value);
      total.value = Number(data.meta?.total || 0);
    } catch (error) {
      if (request !== latestRequest) {
        return;
      }

      console.error(`Erro ao listar ${endpoint}:`, error);
      // falha de rede ou resposta invalida: a mensagem original e tecnica e em ingles
      failWith([errorMessage]);
    } finally {
      if (request === latestRequest) {
        loading.value = false;
      }
    }
  };

  const loadFirstPage = () => {
    page.value = 1;
    return load();
  };

  const reloadAfterRemoval = () => {
    // o item removido era o unico da pagina
    if (items.value.length === 1 && page.value > 1) {
      page.value -= 1;
    }

    return load();
  };

  const handlePageChange = (event) => {
    page.value = event.page + 1;
    perPage.value = event.rows;
    return load();
  };

  const handleSort = (event) => {
    sortField.value = event.sortField || defaultSortField;
    sortOrder.value = event.sortOrder || defaultSortOrder;
    return loadFirstPage();
  };

  let searchTimer = null;
  watch(searchQuery, () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(loadFirstPage, SEARCH_DEBOUNCE_MS);
  });

  if (getFilters) {
    watch(getFilters, loadFirstPage);
  }

  onScopeDispose(() => {
    clearTimeout(searchTimer);
    latestRequest += 1;
  });

  return {
    items,
    loading,
    errorMessages,
    searchQuery,
    perPage,
    total,
    sortField,
    sortOrder,
    firstRecordIndex,
    load,
    reloadAfterRemoval,
    handlePageChange,
    handleSort,
  };
}
