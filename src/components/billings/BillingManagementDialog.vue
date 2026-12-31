<template>
  <Dialog
    :visible="visible"
    modal
    header="Gerenciar fatura"
    :closable="!saving"
    :close-on-escape="!saving"
    :style="{ width: '1000px', maxWidth: '96vw' }"
    @update:visible="setVisibility"
  >
    <Message
      v-if="errorMessages.length"
      severity="error"
    >
      <ul class="message-list">
        <li
          v-for="error in errorMessages"
          :key="error"
        >
          {{ error }}
        </li>
      </ul>
    </Message>
    <Button
      v-if="errorMessages.length"
      label="Atualizar extrato"
      icon="pi pi-refresh"
      text
      :disabled="loading || saving"
      @click="refreshLedger"
    />
    <p
      v-if="loading"
      role="status"
    >
      Carregando fatura...
    </p>
    <template v-if="ledger && !loading">
      <div class="management-summary">
        <div><span>Titular financeiro</span><strong>{{ ledger.billing.clientName }}</strong></div>
        <div>
          <span>Status</span><Tag
            :value="getBillingStatusMeta(ledger.billing).label"
            :severity="getBillingStatusMeta(ledger.billing).severity"
          />
        </div>
        <div><span>Saldo aberto</span><strong>{{ currency(Math.max(0, ledger.openAmount)) }}</strong></div>
        <div><span>Valor pago</span><strong>{{ currency(ledger.billing.amountPayed) }}</strong></div>
      </div>
      <Message
        v-if="ledger.creditBalance > 0"
        severity="info"
      >
        Crédito do cliente: {{ currency(ledger.creditBalance) }}
      </Message>
      <Message
        v-if="Math.abs(Math.max(0, ledger.openAmount) - Math.max(0, ledger.ledgerTotal)) > 0.009"
        severity="warn"
      >
        Saldo registrado: {{ currency(ledger.openAmount) }}. Total do extrato: {{ currency(ledger.ledgerTotal) }}.
      </Message>
    </template>
    <!-- Escondido, e nao desmontado, para manter a aba e os campos enquanto o extrato e atualizado -->
    <BillingEntryForm
      v-if="ledger"
      v-show="isMutable && !loading"
      v-model:saving="saving"
      :billing="ledger.billing"
      :open-amount="ledger.openAmount"
      :consumers="consumers"
      :products="products"
      :loading-products="loadingProducts"
      :product-errors="productErrors"
      @load-products="loadProducts"
      @saved="refreshAfterChange"
    />
    <DataTable
      v-if="ledger && !loading"
      :value="ledger.items"
      data-key="id"
      striped-rows
      scrollable
      class="management-ledger"
    >
      <template #empty>
        Nenhum lançamento.
      </template>
      <Column
        field="clientName"
        header="Consumidor"
      />
      <Column
        field="description"
        header="Descrição"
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
      <Column header="Situação">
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
            :value="data.type === 'CREDIT' ? 'Crédito' : 'Débito'"
            :severity="data.type === 'CREDIT' ? 'success' : 'warn'"
          />
          <small
            v-if="data.reversalReason"
            class="reversal-note"
          >{{ data.reversalReason }} · {{ data.reversedByUserName }}</small>
        </template>
      </Column>
      <Column
        v-if="isMutable"
        header="Ações"
      >
        <template #body="{ data }">
          <Button
            v-if="!data.reversalOfItemId && !data.reversedByItemId"
            icon="pi pi-undo"
            text
            severity="danger"
            aria-label="Estornar lançamento"
            title="Estornar lançamento"
            :disabled="saving"
            @click="openReversalDialog(data)"
          />
        </template>
      </Column>
    </DataTable>
    <template #footer>
      <Button
        label="Fechar"
        icon="pi pi-times"
        text
        :disabled="saving"
        @click="closeDialog"
      />
    </template>
  </Dialog>

  <BillingReversalDialog
    v-if="ledger"
    v-model:visible="showReversalDialog"
    v-model:saving="saving"
    :billing-id="ledger.billing.id"
    :item="reversalItem"
    @reversed="refreshAfterChange"
  />
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import Tag from 'primevue/tag';
import { apiService } from '../../services/apiService';
import {
  formatAmount,
  getBillingStatusMeta,
} from '../../utils/billingDisplay';
import { currency } from '../../utils/currency';
import { formatDateTimeLabel } from '../../utils/formatDate';
import { normalizeMessages } from '../../utils/normalizeMessages';
import BillingEntryForm from './BillingEntryForm.vue';
import BillingReversalDialog from './BillingReversalDialog.vue';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
});

const emit = defineEmits(['changed']);

const ledger = ref(null);
const loading = ref(false);
const saving = ref(false);
const stale = ref(false);
const errorMessages = ref([]);
let latestRequest = 0;

const consumers = ref([]);

const products = ref([]);
const loadingProducts = ref(false);
const productErrors = ref([]);

const showReversalDialog = ref(false);
const reversalItem = ref(null);

// Com o extrato desatualizado, novos lancamentos ficam bloqueados ate atualizar
const isMutable = computed(() => (
  !stale.value && ['OPEN', 'PARTIAL', 'CREDIT_BALANCE'].includes(ledger.value?.billing.status)
));

const fetchLedger = async () => {
  const response = await apiService.get(`/billings/${props.billing.id}/ledger`);
  const data = await response.json();
  if (!response.ok) throw data;
  return data;
};

const loadConsumers = async (billing) => {
  consumers.value = [{ id: billing.clientId, name: billing.clientName }];

  try {
    const response = await apiService.get(`/clients/${billing.clientId}/dependencies`);
    const data = await response.json();
    if (!response.ok) throw data;
    consumers.value = [data.client, ...(data.dependents || [])].filter(Boolean);
  } catch (error) {
    console.error('Fetch Billing Consumers Error:', error);
    errorMessages.value = [
      ...errorMessages.value,
      ...normalizeMessages(error, 'Erro ao carregar consumidores da fatura.'),
    ];
  }
};

const loadLedger = async () => {
  const request = ++latestRequest;
  ledger.value = null;
  stale.value = false;
  errorMessages.value = [];
  loading.value = true;

  try {
    const data = await fetchLedger();
    if (request !== latestRequest) return;
    ledger.value = data;
    await loadConsumers(data.billing);
  } catch (error) {
    console.error('Fetch Billing Ledger Error:', error);
    if (request === latestRequest) errorMessages.value = normalizeMessages(error, 'Erro ao carregar fatura.');
  } finally {
    if (request === latestRequest) loading.value = false;
  }
};

const refreshLedger = async () => {
  loading.value = true;
  stale.value = true;
  errorMessages.value = [];

  try {
    ledger.value = await fetchLedger();
    stale.value = false;
    emit('changed');
  } catch (error) {
    console.error('Refresh Billing Ledger Error:', error);
    errorMessages.value = [
      'Extrato desatualizado. Atualize antes de fazer outro lançamento.',
      ...normalizeMessages(error, 'Erro ao atualizar extrato.'),
    ];
  } finally {
    loading.value = false;
  }
};

// Mantem o dialogo bloqueado ate o extrato refletir o lancamento ou estorno
const refreshAfterChange = async () => {
  saving.value = true;
  await refreshLedger();
  saving.value = false;
};

const loadProducts = async () => {
  if (products.value.length) return;

  loadingProducts.value = true;
  productErrors.value = [];

  try {
    const response = await apiService.get('/products?perPage=500&orderBy=name&orderDir=asc');
    const data = await response.json();
    if (!response.ok) throw data;
    products.value = data.data || [];
  } catch (error) {
    console.error('Fetch Products Error:', error);
    productErrors.value = normalizeMessages(error, 'Erro ao carregar produtos.');
  } finally {
    loadingProducts.value = false;
  }
};

const openReversalDialog = (item) => {
  reversalItem.value = item;
  showReversalDialog.value = true;
};

const closeDialog = () => {
  const activeElement = document.activeElement;
  if (activeElement instanceof HTMLElement && activeElement.closest('.p-dialog')) {
    activeElement.blur();
  }
  visible.value = false;
};

const setVisibility = (isVisible) => {
  if (!isVisible) closeDialog();
};

watch(visible, (isVisible) => {
  if (isVisible) loadLedger();
});
</script>

<style scoped>
.message-list {
  margin: 0;
  padding-left: 18px;
}

.management-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.management-summary > div {
  display: grid;
  gap: 8px;
  justify-items: start;
  align-content: start;
  min-width: 0;
}

.management-summary span:not(.p-tag),
.reversal-note {
  color: var(--app-text-muted);
}

.management-summary strong,
.reversal-note {
  overflow-wrap: anywhere;
}

.reversal-note {
  display: block;
  margin-top: 6px;
}

.management-ledger {
  margin-top: 20px;
}

@media (max-width: 640px) {
  .management-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
