<template>
  <section class="charge-history-page">
    <header class="page-header">
      <div>
        <p class="page-eyebrow">
          Financeiro
        </p>
        <h1 class="page-title">
          Historico de lancamentos
        </h1>
        <p class="page-subtitle">
          Consulte as cobrancas manuais registradas por cliente, descricao, valor e data de ocorrencia.
        </p>
      </div>
    </header>

    <Message
      v-if="errorMessages.length"
      severity="error"
      class="page-message"
    >
      <ul class="message-list">
        <li
          v-for="(error, index) in errorMessages"
          :key="`charge-history-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <Card class="history-card">
      <template #content>
        <div class="card-toolbar">
          <div>
            <h2 class="card-title">
              Filtros e historico
            </h2>
            <p class="card-subtitle">
              Refine a consulta por cliente, descricao e periodo de ocorrencia.
            </p>
          </div>
        </div>

        <div class="filters-grid">
          <div class="field-block">
            <label
              class="field-label"
              for="history-client-filter"
            >Cliente</label>
            <Select
              id="history-client-filter"
              v-model="filters.clientId"
              :options="clients"
              option-label="name"
              option-value="id"
              placeholder="Todos os clientes"
              filter
              show-clear
            />
          </div>

          <IconField class="history-search">
            <InputIcon class="pi pi-search" />
            <InputText
              v-model="searchQuery"
              placeholder="Buscar por descricao"
            />
          </IconField>

          <div class="field-block">
            <label
              class="field-label"
              for="history-start-date"
            >Data inicial</label>
            <InputText
              id="history-start-date"
              v-model="filters.startDate"
              type="date"
            />
          </div>

          <div class="field-block">
            <label
              class="field-label"
              for="history-end-date"
            >Data final</label>
            <InputText
              id="history-end-date"
              v-model="filters.endDate"
              type="date"
            />
          </div>
        </div>

        <DataTable
          :value="records"
          :loading="loading"
          data-key="id"
          striped-rows
          removable-sort
          :sort-field="sortField"
          :sort-order="sortOrder"
          class="history-table"
          @sort="handleSort"
        >
          <template #empty>
            <div class="empty-state">
              <i class="pi pi-inbox" />
              <span>Nenhum registro encontrado.</span>
            </div>
          </template>

          <Column
            field="client_name"
            header="Cliente"
            sortable
            sort-field="client_name"
          >
            <template #body="{ data }">
              <div class="history-client">
                <Avatar
                  :label="getInitials(data.client?.name)"
                  shape="circle"
                  class="history-client__avatar"
                />
                <div>
                  <strong class="history-client__name">{{ data.client?.name || 'N/A' }}</strong>
                  <small class="history-client__meta">ID {{ data.client?.id || 'N/A' }}</small>
                </div>
              </div>
            </template>
          </Column>

          <Column
            field="description"
            header="Descricao"
            sortable
          />

          <Column
            field="amount"
            header="Valor"
            sortable
          >
            <template #body="{ data }">
              {{ currency(data.amount) }}
            </template>
          </Column>

          <Column
            field="created_at"
            header="Data do lancamento"
            sortable
            sort-field="created_at"
          >
            <template #body="{ data }">
              {{ formatDateLabel(data.created_at) }}
            </template>
          </Column>
        </DataTable>

        <Paginator
          v-if="total > 0"
          :rows="perPage"
          :total-records="total"
          :first="firstRecordIndex"
          :rows-per-page-options="[10, 20, 50]"
          template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown"
          @page="handlePageChange"
        />
      </template>
    </Card>
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import Avatar from 'primevue/avatar';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import { usePaginatedList } from '../composables/usePaginatedList';
import { apiService } from '../services/apiService';
import { formatDateHour } from '../utils/formatDate';

const clients = ref([]);
const filters = reactive({
  clientId: null,
  startDate: '',
  endDate: '',
});

const {
  items: records,
  loading,
  errorMessages,
  searchQuery,
  perPage,
  total,
  sortField,
  sortOrder,
  firstRecordIndex,
  load: fetchRecords,
  handlePageChange,
  handleSort,
} = usePaginatedList('/clients/charge-logs', {
  sortParam: 'sortBy',
  defaultSortField: 'created_at',
  defaultSortOrder: -1,
  errorMessage: 'Nao foi possivel buscar o historico.',
  getFilters: () => ({ ...filters }),
  validateFilters: () => (
    filters.startDate && filters.endDate && filters.startDate > filters.endDate
      ? 'A data inicial nao pode ser maior que a data final.'
      : null
  ),
});

const currency = (value) => (
  new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value || 0))
);

const formatDateLabel = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  try {
    return formatDateHour(value);
  } catch (error) {
    return fallback;
  }
};

const getInitials = (value) => (
  String(value || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'HC'
);

const fetchClients = async () => {
  try {
    const response = await apiService.get('/clients?perPage=500&sortBy=name&orderDir=asc');

    if (!response.ok) {
      throw new Error('Erro ao buscar clientes');
    }

    const data = await response.json();
    clients.value = data.data || [];
  } catch (error) {
    console.error('Fetch Clients Error:', error);
    errorMessages.value.push('Erro ao carregar lista de clientes.');
  }
};

onMounted(() => {
  fetchClients();
  fetchRecords();
});
</script>

<style scoped>
.charge-history-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.page-eyebrow {
  margin: 0 0 6px;
  color: var(--app-text-muted);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.page-title {
  margin: 0;
  color: var(--app-text);
  font-size: 2rem;
}

.page-subtitle {
  margin: 10px 0 0;
  color: var(--app-text-muted);
}

.page-message {
  margin: 0;
}

.message-list {
  margin: 0;
  padding-left: 18px;
}

.history-card {
  border: 1px solid var(--app-border);
}

.card-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 18px;
  margin-bottom: 20px;
}

.card-title {
  margin: 0;
  color: var(--app-text);
  font-size: 1.1rem;
}

.card-subtitle {
  margin: 8px 0 0;
  color: var(--app-text-muted);
}

.filters-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.field-block {
  display: grid;
  gap: 8px;
}

.field-label {
  color: var(--app-text);
  font-size: 0.92rem;
  font-weight: 600;
}

.history-search {
  width: 100%;
  align-self: end;
}

.history-table {
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 22px;
}

.history-client {
  display: flex;
  align-items: center;
  gap: 12px;
}

.history-client__avatar {
  background: var(--app-primary-soft);
  color: var(--app-primary-dark);
  font-weight: 700;
}

.history-client__name {
  display: block;
}

.history-client__meta {
  color: var(--app-text-muted);
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 12px;
  color: var(--app-text-muted);
}

@media (max-width: 959px) {
  .page-header,
  .card-toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .filters-grid {
    grid-template-columns: 1fr;
  }
}
</style>
