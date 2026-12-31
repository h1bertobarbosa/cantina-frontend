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

      <div class="management-header-actions">
        <Button
          label="Nova fatura"
          icon="pi pi-plus"
          @click="openCreateBillingDialog"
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

    <Dialog
      :visible="showManagementDialog"
      modal
      header="Gerenciar fatura"
      :closable="!savingManagement"
      :close-on-escape="!savingManagement"
      :style="{ width: '1000px', maxWidth: '96vw' }"
      @update:visible="setManagementDialogVisibility"
    >
      <Message
        v-if="managementErrors.length"
        severity="error"
      >
        <ul class="message-list">
          <li
            v-for="error in managementErrors"
            :key="error"
          >
            {{ error }}
          </li>
        </ul>
      </Message>
      <Button
        v-if="managementErrors.length"
        label="Atualizar extrato"
        icon="pi pi-refresh"
        text
        :disabled="loadingManagement || savingManagement"
        @click="refreshManagedBilling"
      />
      <p
        v-if="loadingManagement"
        role="status"
      >
        Carregando fatura...
      </p>
      <template v-else-if="managedLedger">
        <div class="management-summary">
          <div><span>Titular financeiro</span><strong>{{ managedLedger.billing.clientName }}</strong></div>
          <div>
            <span>Status</span><Tag
              :value="getBillingStatusMeta(managedLedger.billing).label"
              :severity="getBillingStatusMeta(managedLedger.billing).severity"
            />
          </div>
          <div><span>Saldo aberto</span><strong>{{ currency(Math.max(0, managedLedger.openAmount)) }}</strong></div>
          <div><span>Valor pago</span><strong>{{ currency(managedLedger.billing.amountPayed) }}</strong></div>
        </div>
        <Message
          v-if="managedLedger.creditBalance > 0"
          severity="info"
        >
          Credito do cliente: {{ currency(managedLedger.creditBalance) }}
        </Message>
        <Message
          v-if="Math.abs(Math.max(0, managedLedger.openAmount) - Math.max(0, managedLedger.ledgerTotal)) > 0.009"
          severity="warn"
        >
          Saldo registrado: {{ currency(managedLedger.openAmount) }}. Total do extrato: {{ currency(managedLedger.ledgerTotal) }}.
        </Message>
        <form
          v-if="isManagedBillingMutable"
          class="management-form"
          @submit.prevent="submitManagementAction"
        >
          <SelectButton
            v-model="managementAction"
            :options="managementActions"
            option-label="label"
            option-value="value"
            :allow-empty="false"
            :disabled="savingManagement"
            aria-label="Lancamento"
          />
          <div
            v-if="managementAction !== 'sales'"
            class="management-fields"
          >
            <div class="field-block">
              <label for="management-amount">Valor</label><InputNumber
                v-model="managementForm.amount"
                input-id="management-amount"
                mode="currency"
                currency="BRL"
                locale="pt-BR"
                :min="0.01"
                :min-fraction-digits="2"
                :max-fraction-digits="2"
                :disabled="savingManagement"
                @keydown="handleCurrencyDecimalKey"
              />
            </div>
            <div
              v-if="managementAction === 'credits'"
              class="field-block"
            >
              <label for="management-method">Metodo de pagamento</label><Select
                id="management-method"
                v-model="managementForm.paymentMethod"
                :options="receivedPaymentMethodOptions"
                option-label="label"
                option-value="value"
                :disabled="savingManagement"
              />
            </div>
            <div class="field-block">
              <label for="management-description">Descricao{{ managementAction === 'credits' ? ' (opcional)' : '' }}</label><InputText
                id="management-description"
                v-model="managementForm.description"
                maxlength="150"
                :disabled="savingManagement"
              />
            </div>
            <div
              v-if="managementAction === 'debits'"
              class="field-block"
            >
              <label for="management-date">Data da compra</label><InputText
                id="management-date"
                v-model="managementForm.purchaseDate"
                type="date"
                :disabled="savingManagement"
              />
            </div>
          </div>
          <template v-else>
            <Message
              v-if="productErrors.length"
              severity="error"
            >
              {{ productErrors.join(' ') }}
            </Message>
            <div class="field-block">
              <label for="managed-sale-consumer">Consumidor</label><Select
                id="managed-sale-consumer"
                v-model="selectedBillingConsumerId"
                :options="managedBillingConsumers"
                option-label="name"
                option-value="id"
                :loading="loadingBillingConsumers"
                :disabled="savingManagement || loadingBillingConsumers"
              />
            </div>
            <div
              v-for="(item, index) in managedSaleItems"
              :key="item.key"
              class="management-sale-row"
            >
              <div class="field-block">
                <label :for="`sale-product-${item.key}`">Produto</label><Select
                  :id="`sale-product-${item.key}`"
                  v-model="item.productId"
                  :options="products"
                  option-label="name"
                  option-value="id"
                  filter
                  :loading="loadingProducts"
                  :disabled="savingManagement"
                  @update:model-value="setManagedSalePrice(item)"
                />
              </div>
              <div class="field-block">
                <label :for="`sale-quantity-${item.key}`">Quantidade</label><InputNumber
                  v-model="item.quantity"
                  :input-id="`sale-quantity-${item.key}`"
                  :min="1"
                  :max-fraction-digits="0"
                  :disabled="savingManagement"
                />
              </div>
              <div class="field-block">
                <label :for="`sale-price-${item.key}`">Preco</label><InputNumber
                  v-model="item.price"
                  :input-id="`sale-price-${item.key}`"
                  mode="currency"
                  currency="BRL"
                  locale="pt-BR"
                  :min="0.01"
                  :min-fraction-digits="2"
                  :max-fraction-digits="2"
                  :disabled="savingManagement"
                  @keydown="handleCurrencyDecimalKey"
                />
              </div>
              <Button
                type="button"
                icon="pi pi-trash"
                severity="danger"
                text
                :disabled="savingManagement || managedSaleItems.length === 1"
                :aria-label="`Remover produto ${index + 1}`"
                title="Remover produto"
                @click="managedSaleItems.splice(index, 1)"
              />
            </div>
            <div class="management-sale-footer">
              <Button
                type="button"
                label="Adicionar produto"
                icon="pi pi-plus"
                text
                :disabled="savingManagement"
                @click="addManagedSaleItem"
              /><strong>Total: {{ currency(managedSaleTotal) }}</strong>
            </div>
            <div class="field-block">
              <label for="managed-sale-date">Data da compra</label><InputText
                id="managed-sale-date"
                v-model="managementForm.purchaseDate"
                type="date"
                :disabled="savingManagement"
              />
            </div>
          </template>
          <Message
            v-if="managementFormErrors.length"
            severity="error"
          >
            {{ managementFormErrors.join(' ') }}
          </Message>
          <div class="dialog-actions">
            <Button
              type="submit"
              :label="managementAction === 'credits' ? 'Lancar credito' : managementAction === 'debits' ? 'Lancar debito' : 'Lancar venda'"
              icon="pi pi-check"
              :loading="savingManagement"
              :disabled="savingManagement || loadingManagement"
            />
          </div>
        </form>
        <DataTable
          :value="managedLedger.items"
          data-key="id"
          striped-rows
          scrollable
          class="management-ledger"
        >
          <template #empty>
            Nenhum lancamento.
          </template>
          <Column
            field="clientName"
            header="Consumidor"
          />
          <Column
            field="description"
            header="Descricao"
          />
          <Column header="Data">
            <template #body="{ data }">
              {{ formatDateTimeLabel(data.purchasedAt || data.createdAt) }}
            </template>
          </Column>
          <Column header="Valor">
            <template #body="{ data }">
              {{ formatAmount(data.amount, data.type) }}
            </template>
          </Column>
          <Column header="Situacao">
            <template #body="{ data }">
              <Tag
                v-if="data.reversalOfItemId"
                value="Estorno"
                severity="info"
                :title="data.reversalReason"
              />
              <Tag
                v-else-if="data.reversedByItemId"
                value="Estornado"
                severity="secondary"
              />
              <Tag
                v-else
                :value="data.type === 'CREDIT' ? 'Credito' : 'Debito'"
                :severity="data.type === 'CREDIT' ? 'success' : 'warn'"
              />
              <small
                v-if="data.reversalReason"
                class="reversal-note"
              >{{ data.reversalReason }} · {{ data.reversedByUserName }}</small>
            </template>
          </Column>
          <Column
            v-if="isManagedBillingMutable"
            header="Acoes"
          >
            <template #body="{ data }">
              <Button
                v-if="!data.reversalOfItemId && !data.reversedByItemId"
                icon="pi pi-undo"
                text
                severity="danger"
                aria-label="Estornar lancamento"
                title="Estornar lancamento"
                :disabled="savingManagement"
                @click="openReversalDialog(data)"
              />
            </template>
          </Column>
        </DataTable>
      </template>
      <template #footer>
        <Button
          label="Fechar"
          icon="pi pi-times"
          text
          :disabled="savingManagement"
          @click="closeManagementDialog"
        />
      </template>
    </Dialog>

    <Dialog
      v-model:visible="showCreateBillingDialog"
      header="Nova fatura"
      modal
      :style="{ width: '560px', maxWidth: '96vw' }"
      :closable="!savingCreateBilling"
      :close-on-escape="!savingCreateBilling"
      @after-hide="openPendingManagedBilling"
    >
      <form
        class="management-form"
        @submit.prevent="createManagedBilling"
      >
        <div class="field-block">
          <label for="new-billing-client">Cliente</label><Select
            id="new-billing-client"
            v-model="createBillingForm.clientId"
            :options="clients"
            option-label="name"
            option-value="id"
            filter
            :disabled="savingCreateBilling"
          />
        </div>
        <div class="field-block">
          <label for="new-billing-description">Descricao</label><InputText
            id="new-billing-description"
            v-model="createBillingForm.description"
            maxlength="150"
            :disabled="savingCreateBilling"
          />
        </div>
        <div class="field-block">
          <label for="new-billing-amount">Debito inicial</label><InputNumber
            v-model="createBillingForm.amount"
            input-id="new-billing-amount"
            mode="currency"
            currency="BRL"
            locale="pt-BR"
            :min="0"
            :min-fraction-digits="2"
            :max-fraction-digits="2"
            :disabled="savingCreateBilling"
            @keydown="handleCurrencyDecimalKey"
          />
        </div>
        <Message
          v-if="createBillingErrors.length"
          severity="error"
        >
          {{ createBillingErrors.join(' ') }}
        </Message>
        <div class="dialog-actions">
          <Button
            label="Cancelar"
            icon="pi pi-times"
            text
            :disabled="savingCreateBilling"
            @click="showCreateBillingDialog = false"
          /><Button
            label="Criar fatura"
            icon="pi pi-check"
            type="submit"
            :loading="savingCreateBilling"
            :disabled="savingCreateBilling"
          />
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:visible="showReversalDialog"
      header="Estornar lancamento"
      modal
      :style="{ width: '520px', maxWidth: '96vw' }"
      :closable="!savingManagement"
      :close-on-escape="!savingManagement"
    >
      <form
        class="management-form"
        @submit.prevent="reverseManagedItem"
      >
        <strong>{{ reversalItem?.description }} · {{ currency(reversalItem?.amount) }}</strong>
        <div class="field-block">
          <label for="reversal-reason">Motivo</label><Textarea
            id="reversal-reason"
            v-model="reversalReason"
            rows="3"
            :disabled="savingManagement"
          />
        </div>
        <Message
          v-if="reversalErrors.length"
          severity="error"
        >
          {{ reversalErrors.join(' ') }}
        </Message>
        <div class="dialog-actions">
          <Button
            label="Cancelar"
            icon="pi pi-times"
            text
            :disabled="savingManagement"
            @click="showReversalDialog = false"
          /><Button
            label="Confirmar estorno"
            icon="pi pi-undo"
            severity="danger"
            type="submit"
            :loading="savingManagement"
            :disabled="savingManagement"
          />
        </div>
      </form>
    </Dialog>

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
import { computed, onMounted, reactive, ref, watch } from 'vue';
import Avatar from 'primevue/avatar';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import IconField from 'primevue/iconfield';
import InputIcon from 'primevue/inputicon';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import Tag from 'primevue/tag';
import Textarea from 'primevue/textarea';
import { usePaginatedList } from '../composables/usePaginatedList';
import { apiService } from '../services/apiService';
import {
  currency,
  formatAmount,
  formatDateTimeLabel,
  getBillingStatusKey,
  getBillingStatusMeta,
  getPaymentMethodSeverity,
  getPaymentMethodText,
  paymentMethodOptions,
  receivedPaymentMethodOptions,
} from '../utils/billingDisplay';
import { handleCurrencyDecimalKey } from '../utils/currencyInput';
import { getTodayString } from '../utils/formatDate';
import BillingDeleteDialog from './billings/BillingDeleteDialog.vue';
import BillingDetailsDialog from './billings/BillingDetailsDialog.vue';
import BillingItemsDialog from './billings/BillingItemsDialog.vue';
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

const showManagementDialog = ref(false);
const loadingManagement = ref(false);
const managementErrors = ref([]);
const managedLedger = ref(null);
const managementStale = ref(false);
const managedBillingId = ref(null);
const savingManagement = ref(false);
const managementAction = ref('credits');
const managementActions = [{ label: 'Credito', value: 'credits' }, { label: 'Debito', value: 'debits' }, { label: 'Venda', value: 'sales' }];
const managementForm = reactive({ amount: null, paymentMethod: 'PIX', description: '', purchaseDate: getTodayString() });
const managementFormErrors = ref([]);
const products = ref([]);
const loadingProducts = ref(false);
const productErrors = ref([]);
const managedBillingConsumers = ref([]);
const selectedBillingConsumerId = ref(null);
const loadingBillingConsumers = ref(false);
let saleItemKey = 0;
const managedSaleItems = ref([]);
const addManagedSaleItem = () => managedSaleItems.value.push({ key: ++saleItemKey, productId: null, quantity: 1, price: null });
const setManagedSalePrice = (item) => { item.price = Number(products.value.find(product => product.id === item.productId)?.price || 0); };
const managedSaleTotal = computed(() => managedSaleItems.value.reduce((sum, item) => sum + Math.round(Number(item.price || 0) * Number(item.quantity || 0) * 100), 0) / 100);
const isManagedBillingMutable = computed(() => !managementStale.value && ['OPEN', 'PARTIAL', 'CREDIT_BALANCE'].includes(managedLedger.value?.billing.status));
const showCreateBillingDialog = ref(false);
const pendingManagedBilling = ref(null);
const openPendingManagedBilling = () => {
  const billing = pendingManagedBilling.value;
  pendingManagedBilling.value = null;
  if (!billing) return;

  window.requestAnimationFrame(() => openManagementDialog(billing));
};
const savingCreateBilling = ref(false);
const createBillingForm = reactive({ clientId: null, description: '', amount: 0 });
const createBillingErrors = ref([]);
const showReversalDialog = ref(false);
const reversalItem = ref(null);
const reversalReason = ref('');
const reversalErrors = ref([]);
let managementRequest = 0;
const closeManagementDialog = () => {
  const activeElement = document.activeElement;
  if (activeElement instanceof HTMLElement && activeElement.closest('.p-dialog')) {
    activeElement.blur();
  }
  showManagementDialog.value = false;
};
const setManagementDialogVisibility = (visible) => {
  if (!visible) closeManagementDialog();
};
const loadManagedBillingConsumers = async (billing) => {
  managedBillingConsumers.value = [{ id: billing.clientId, name: billing.clientName }];
  selectedBillingConsumerId.value = billing.clientId;
  loadingBillingConsumers.value = true;
  try {
    const response = await apiService.get(`/clients/${billing.clientId}/dependencies`);
    const data = await response.json();
    if (!response.ok) throw data;
    managedBillingConsumers.value = [data.client, ...(data.dependents || [])].filter(Boolean);
  } catch (error) {
    managementErrors.value = [
      ...managementErrors.value,
      ...normalizeMessages(error, 'Erro ao carregar consumidores da fatura.'),
    ];
  } finally {
    loadingBillingConsumers.value = false;
  }
};
const openManagementDialog = async (billing) => {
  managedBillingId.value = billing.id;
  managementStale.value = false;
  managementAction.value = 'credits';
  managementFormErrors.value = [];
  Object.assign(managementForm, { amount: null, paymentMethod: 'PIX', description: '', purchaseDate: getTodayString() });
  managedSaleItems.value = [];
  addManagedSaleItem();
  managedBillingConsumers.value = [];
  selectedBillingConsumerId.value = billing.clientId;
  showManagementDialog.value = true;
  managedLedger.value = null;
  managementErrors.value = [];
  loadingManagement.value = true;
  const request = ++managementRequest;
  try {
    const response = await apiService.get(`/billings/${billing.id}/ledger`);
    const data = await response.json();
    if (!response.ok) throw data;
    if (request === managementRequest) {
      managedLedger.value = data;
      await loadManagedBillingConsumers(data.billing);
    }
  } catch (error) {
    if (request === managementRequest) managementErrors.value = normalizeMessages(error, 'Erro ao carregar fatura.');
  } finally {
    if (request === managementRequest) loadingManagement.value = false;
  }
};

const refreshManagedBilling = async () => {
  loadingManagement.value = true;
  managementStale.value = true;
  managementErrors.value = [];
  try {
    const response = await apiService.get(`/billings/${managedBillingId.value}/ledger`);
    const data = await response.json();
    if (!response.ok) throw data;
    managedLedger.value = data;
    managementStale.value = false;
    await fetchBillings();
  } catch (error) {
    managementErrors.value = ['Extrato desatualizado. Atualize antes de fazer outro lancamento.', ...normalizeMessages(error, 'Erro ao atualizar extrato.')];
  } finally { loadingManagement.value = false; }
};
const submitManagementAction = async () => {
  if (savingManagement.value || !isManagedBillingMutable.value) return;
  managementFormErrors.value = [];
  const action = managementAction.value;
  let payload;
  if (action === 'sales') {
    if (!selectedBillingConsumerId.value) {
      managementFormErrors.value = ['Selecione o consumidor.']; return;
    }
    if (!managedSaleItems.value.length || managedSaleItems.value.some(item => !item.productId || !Number.isInteger(item.quantity) || item.quantity < 1 || !(item.price > 0))) {
      managementFormErrors.value = ['Selecione produto, quantidade inteira e preco maior que zero.']; return;
    }
    payload = {
      clientId: selectedBillingConsumerId.value,
      items: managedSaleItems.value.map(({ productId, price, quantity }) => ({ productId, price, quantity })),
      buyDate: managementForm.purchaseDate || undefined,
    };
  } else {
    if (!(managementForm.amount > 0)) managementFormErrors.value.push('Informe um valor maior que zero.');
    if (action === 'credits' && !managementForm.paymentMethod) managementFormErrors.value.push('Selecione o metodo de pagamento.');
    if (action === 'debits' && !managementForm.description.trim()) managementFormErrors.value.push('Informe a descricao.');
    if (managementFormErrors.value.length) return;
    payload = { amount: managementForm.amount, description: managementForm.description.trim() || undefined,
      ...(action === 'credits' ? { paymentMethod: managementForm.paymentMethod } : { purchaseDate: managementForm.purchaseDate || undefined }) };
  }
  savingManagement.value = true;
  try {
    const response = await apiService.post(`/billings/${managedLedger.value.billing.id}/${action}`, payload);
    const data = await response.json();
    if (!response.ok) throw data;
    managementForm.amount = null; managementForm.description = '';
    managedSaleItems.value = []; addManagedSaleItem();
    await refreshManagedBilling();
  } catch (error) { managementFormErrors.value = normalizeMessages(error, 'Erro ao lancar operacao.'); }
  finally { savingManagement.value = false; }
};
const openCreateBillingDialog = () => {
  pendingManagedBilling.value = null;
  Object.assign(createBillingForm, { clientId: filters.clientId, description: '', amount: 0 });
  createBillingErrors.value = [];
  showCreateBillingDialog.value = true;
};
const createManagedBilling = async () => {
  if (savingCreateBilling.value) return;
  createBillingErrors.value = [];
  if (!createBillingForm.clientId) createBillingErrors.value.push('Selecione o cliente.');
  if (!createBillingForm.description.trim()) createBillingErrors.value.push('Informe a descricao.');
  if (createBillingForm.amount < 0) createBillingErrors.value.push('Valor inicial nao pode ser negativo.');
  if (createBillingErrors.value.length) return;
  savingCreateBilling.value = true;
  try {
    const response = await apiService.post('/billings', { ...createBillingForm, description: createBillingForm.description.trim(), amount: createBillingForm.amount || 0 });
    const data = await response.json();
    if (response.status === 409 && data.activeBillingId) {
      pendingManagedBilling.value = { id: data.activeBillingId };
      showCreateBillingDialog.value = false;
      return;
    }
    if (!response.ok) throw data;
    await fetchBillings();
    pendingManagedBilling.value = data;
    showCreateBillingDialog.value = false;
  } catch (error) { createBillingErrors.value = normalizeMessages(error, 'Erro ao criar fatura.'); }
  finally { savingCreateBilling.value = false; }
};
const openReversalDialog = (item) => { reversalItem.value = item; reversalReason.value = ''; reversalErrors.value = []; showReversalDialog.value = true; };
const reverseManagedItem = async () => {
  if (savingManagement.value || !isManagedBillingMutable.value) return;
  reversalErrors.value = [];
  if (!reversalReason.value.trim()) { reversalErrors.value = ['Informe o motivo do estorno.']; return; }
  savingManagement.value = true;
  try {
    const response = await apiService.post(`/billings/${managedLedger.value.billing.id}/items/${reversalItem.value.id}/reversal`, { reason: reversalReason.value.trim() });
    const data = await response.json();
    if (!response.ok) throw data;
    showReversalDialog.value = false;
    await refreshManagedBilling();
  } catch (error) { reversalErrors.value = normalizeMessages(error, 'Erro ao estornar lancamento.'); }
  finally { savingManagement.value = false; }
};
watch(managementAction, async (action) => {
  managementFormErrors.value = [];
  if (action !== 'sales' || products.value.length) return;
  loadingProducts.value = true; productErrors.value = [];
  try {
    const response = await apiService.get('/products?perPage=500&orderBy=name&orderDir=asc');
    const data = await response.json(); if (!response.ok) throw data;
    products.value = data.data || [];
  } catch (error) { productErrors.value = normalizeMessages(error, 'Erro ao carregar produtos.'); }
  finally { loadingProducts.value = false; }
});


const clients = ref([]);

const selectedBilling = ref({});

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

const normalizeMessages = (errorData, fallbackMessage = 'Ocorreu um erro.') => {
  if (!errorData) {
    return [fallbackMessage];
  }

  if (errorData.message) {
    return Array.isArray(errorData.message) ? errorData.message : [errorData.message];
  }

  if (typeof errorData === 'string') {
    return [errorData];
  }

  return [fallbackMessage];
};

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
.management-header-actions, .management-sale-footer { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
.management-form { display: grid; gap: 16px; margin: 20px 0; }
.management-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
.management-sale-row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 40px; gap: 12px; align-items: end; }
.management-sale-row .field-block, .management-fields .field-block { min-width: 0; }
.management-sale-row :deep(.p-inputnumber), .management-fields :deep(.p-inputnumber) { width: 100%; }
@media (max-width: 640px) {
  .management-fields { grid-template-columns: minmax(0, 1fr); }
  .management-sale-row { grid-template-columns: minmax(0, 1fr) 40px; }
  .management-sale-row .field-block:first-child { grid-column: 1 / -1; }
}
.management-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}
.management-summary > div { display: grid; gap: 8px; min-width: 0; }
.management-summary span, .reversal-note { color: var(--app-text-muted); }
.management-summary strong, .reversal-note { overflow-wrap: anywhere; }
.reversal-note { display: block; margin-top: 6px; }
.management-ledger { margin-top: 20px; }
@media (max-width: 640px) {
  .management-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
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

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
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
