<!-- eslint-disable vue/multi-word-component-names -->
<template>
  <section class="billings-page">
    <header class="page-header">
      <div>
        <p class="page-eyebrow">
          Financeiro
        </p>
        <h1 class="page-title">
          Gerenciar faturas
        </h1>
        <p class="page-subtitle">
          Acompanhe cobrancas, pagamentos, itens vinculados e historico manual em um unico lugar.
        </p>
      </div>

      <div class="page-actions">
        <Button
          label="Nova fatura"
          icon="pi pi-plus"
          @click="showCreateBillingDialog = true"
        />
        <Button
          label="Historico de cobranca"
          icon="pi pi-plus"
          @click="showManualBillingDialog = true"
        />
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
          :key="`billing-page-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <Card class="billings-card">
      <template #content>
        <div class="card-toolbar">
          <div>
            <h2 class="card-title">
              Lista principal
            </h2>
            <p class="card-subtitle">
              Filtre por cliente, status, metodo ou texto para localizar faturas rapidamente.
            </p>
          </div>
        </div>

        <div class="filters-grid">
          <IconField class="billing-search">
            <InputIcon class="pi pi-search" />
            <InputText
              v-model="searchQuery"
              placeholder="Buscar por cliente ou descricao"
            />
          </IconField>

          <div class="field-block">
            <label
              class="field-label"
              for="billings-client-filter"
            >Cliente</label>
            <Select
              id="billings-client-filter"
              v-model="filters.clientId"
              :options="clients"
              option-label="name"
              option-value="id"
              placeholder="Todos os clientes"
              filter
              show-clear
            />
          </div>

          <div class="field-block">
            <label
              class="field-label"
              for="billings-method-filter"
            >Metodo de pagamento</label>
            <Select
              id="billings-method-filter"
              v-model="filters.paymentMethod"
              :options="paymentMethodOptions"
              option-label="label"
              option-value="value"
              placeholder="Todos os metodos"
              show-clear
            />
          </div>

          <div class="field-block">
            <label
              class="field-label"
              for="billings-status-filter"
            >Status</label>
            <Select
              id="billings-status-filter"
              v-model="filters.status"
              :options="billingStatusOptions"
              option-label="label"
              option-value="value"
              placeholder="Todos os status"
              show-clear
            />
          </div>
        </div>

        <DataTable
          :value="billings"
          :loading="loading"
          data-key="id"
          striped-rows
          removable-sort
          :sort-field="sortField"
          :sort-order="sortOrder"
          class="billings-table"
          @sort="handleSort"
        >
          <template #empty>
            <div class="empty-state">
              <i class="pi pi-inbox" />
              <span>Nenhuma informacao para ser exibida.</span>
            </div>
          </template>

          <Column
            field="client_name"
            header="Cliente"
            sortable
            sort-field="client_name"
          >
            <template #body="{ data }">
              <div class="billing-client">
                <Avatar
                  :label="getInitials(data.clientName)"
                  shape="circle"
                  class="billing-client__avatar"
                />
                <div>
                  <strong class="billing-client__name">{{ data.clientName }}</strong>
                  <small class="billing-client__meta">ID {{ data.id }}</small>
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
            header="Valor em aberto"
            sortable
          >
            <template #body="{ data }">
              {{ currency(data.amount) }}
            </template>
          </Column>

          <Column
            field="amount_payed"
            header="Valor pago"
            sortable
            sort-field="amount_payed"
          >
            <template #body="{ data }">
              {{ currency(data.amountPayed) }}
            </template>
          </Column>

          <Column header="Status">
            <template #body="{ data }">
              <Tag
                :value="getBillingStatusMeta(data).label"
                :severity="getBillingStatusMeta(data).severity"
              />
            </template>
          </Column>

          <Column
            field="payment_method"
            header="Metodo"
            sortable
            sort-field="payment_method"
          >
            <template #body="{ data }">
              <Tag
                :value="getPaymentMethodText(data.paymentMethod)"
                :severity="getPaymentMethodSeverity(data.paymentMethod)"
              />
            </template>
          </Column>

          <Column
            field="payed_at"
            header="Pago em"
            sortable
            sort-field="payed_at"
          >
            <template #body="{ data }">
              {{ formatDateTimeLabel(data.payedAt, 'Nao pago') }}
            </template>
          </Column>

          <Column
            header="Acoes"
            class="actions-column"
          >
            <template #body="{ data }">
              <div class="actions-row">
                <Button
                  icon="pi pi-sliders-h"
                  text
                  severity="info"
                  aria-label="Gerenciar fatura"
                  title="Gerenciar fatura"
                  @click="openManagementDialog(data)"
                />
                <Button
                  icon="pi pi-eye"
                  text
                  rounded
                  severity="info"
                  aria-label="Detalhes"
                  @click="openDetailsDialog(data)"
                />
                <Button
                  v-if="isBillingPayable(data)"
                  icon="pi pi-wallet"
                  text
                  rounded
                  severity="success"
                  aria-label="Pagar"
                  @click="openPayDialog(data)"
                />
                <Button
                  icon="pi pi-list"
                  text
                  rounded
                  severity="secondary"
                  aria-label="Itens"
                  @click="openItemsDialog(data)"
                />
                <Button
                  icon="pi pi-receipt"
                  text
                  rounded
                  severity="contrast"
                  aria-label="Resumo"
                  @click="openReceiptDialog(data)"
                />
                <Button
                  icon="pi pi-trash"
                  text
                  rounded
                  severity="danger"
                  aria-label="Excluir"
                  @click="openDeleteDialog(data)"
                />
              </div>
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

    <BillingManagementDialog
      v-model:visible="showManagementDialog"
      :billing="selectedBilling"
      @changed="fetchBillings"
    />

    <BillingCreateDialog
      v-model:visible="showCreateBillingDialog"
      :clients="clients"
      :default-client-id="filters.clientId"
      @created="fetchBillings"
      @manage="openManagementDialog"
    />

    <BillingDetailsDialog
      v-model:visible="showDetailsDialog"
      :billing="selectedBilling"
    />

    <BillingPayDialog
      v-model:visible="showPayDialog"
      :billing="selectedBilling"
      @paid="fetchBillings"
    />

    <BillingItemsDialog
      v-model:visible="showItemsDialog"
      :billing="selectedBilling"
    />

    <BillingReceiptDialog
      v-model:visible="showReceiptDialog"
      :billing="selectedBilling"
    />

    <BillingDeleteDialog
      v-model:visible="showDeleteDialog"
      :billing="selectedBilling"
      @deleted="reloadAfterRemoval"
    />

    <ManualChargeDialog
      v-model:visible="showManualBillingDialog"
      :clients="clients"
      @saved="fetchBillings"
    />
  </section>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue';
import Avatar from 'primevue/avatar';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import { usePaginatedList } from '../composables/usePaginatedList';
import { apiService } from '../services/apiService';
import {
  currency,
  formatDateTimeLabel,
  getBillingStatusKey,
  getBillingStatusMeta,
  getPaymentMethodSeverity,
  getPaymentMethodText,
  paymentMethodOptions,
} from '../utils/billingDisplay';
import BillingCreateDialog from './billings/BillingCreateDialog.vue';
import BillingDeleteDialog from './billings/BillingDeleteDialog.vue';
import BillingDetailsDialog from './billings/BillingDetailsDialog.vue';
import BillingItemsDialog from './billings/BillingItemsDialog.vue';
import BillingManagementDialog from './billings/BillingManagementDialog.vue';
import BillingPayDialog from './billings/BillingPayDialog.vue';
import BillingReceiptDialog from './billings/BillingReceiptDialog.vue';
import ManualChargeDialog from './billings/ManualChargeDialog.vue';

defineOptions({
  name: 'BillingsPage',
});

const billingStatusOptions = [
  { label: 'Em aberto', value: 'open' },
  { label: 'Parcial', value: 'partial' },
  { label: 'Paga', value: 'paid' },
  { label: 'Saldo credor', value: 'credit_balance' },
];

const clients = ref([]);

const selectedBilling = ref({});

const showManagementDialog = ref(false);
const showCreateBillingDialog = ref(false);
const showDetailsDialog = ref(false);
const showPayDialog = ref(false);
const showItemsDialog = ref(false);
const showReceiptDialog = ref(false);
const showDeleteDialog = ref(false);
const showManualBillingDialog = ref(false);

const filters = reactive({
  clientId: null,
  paymentMethod: null,
  status: null,
});

const {
  items: billings,
  loading,
  errorMessages,
  searchQuery,
  perPage,
  total,
  sortField,
  sortOrder,
  firstRecordIndex,
  load: fetchBillings,
  reloadAfterRemoval,
  handlePageChange,
  handleSort,
} = usePaginatedList('/billings', {
  sortParam: 'orderBy',
  defaultSortField: 'created_at',
  defaultSortOrder: -1,
  errorMessage: 'Nao foi possivel buscar as faturas.',
  getFilters: () => ({ ...filters }),
});

const getInitials = (value) => (
  String(value || '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'FT'
);

const isBillingPayable = (billing) => (
  ['open', 'partial'].includes(getBillingStatusKey(billing)) && Number(billing?.amount || 0) > 0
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

const openManagementDialog = (billing) => {
  selectedBilling.value = billing;
  showManagementDialog.value = true;
};

const openPayDialog = (billing) => {
  selectedBilling.value = billing;
  showPayDialog.value = true;
};

const openDeleteDialog = (billing) => {
  selectedBilling.value = billing;
  showDeleteDialog.value = true;
};

const openDetailsDialog = (billing) => {
  selectedBilling.value = billing;
  showDetailsDialog.value = true;
};

const openItemsDialog = (billing) => {
  selectedBilling.value = billing;
  showItemsDialog.value = true;
};

const openReceiptDialog = (billing) => {
  selectedBilling.value = billing;
  showReceiptDialog.value = true;
};

onMounted(() => {
  fetchBillings();
  fetchClients();
});
</script>

<style scoped>
.billings-page {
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

.page-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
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

.billings-card {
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
  grid-template-columns: minmax(0, 1.7fr) repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.billing-search {
  width: 100%;
  align-self: end;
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

.billings-table {
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 22px;
}

.billing-client {
  display: flex;
  align-items: center;
  gap: 12px;
}

.billing-client__avatar {
  background: var(--app-primary-soft);
  color: var(--app-primary-dark);
  font-weight: 700;
}

.billing-client__name {
  display: block;
}

.billing-client__meta {
  color: var(--app-text-muted);
}

.actions-column {
  width: 220px;
}

.actions-row {
  display: flex;
  justify-content: center;
  gap: 2px;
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
