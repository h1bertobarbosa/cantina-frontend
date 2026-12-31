<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Resumo da fatura"
    :style="{ width: '52rem' }"
    :breakpoints="{ '960px': '95vw' }"
  >
    <Message
      v-if="errorMessages.length"
      severity="error"
      class="dialog-message"
    >
      <ul class="message-list">
        <li
          v-for="(error, index) in errorMessages"
          :key="`billing-receipt-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <div
      v-if="loading"
      class="loading-state"
    >
      <i class="pi pi-spin pi-spinner" />
      <span>Carregando resumo...</span>
    </div>

    <div
      v-else-if="receipt.client"
      class="receipt-grid"
    >
      <div class="receipt-client">
        <h3 class="receipt-title">
          Titular financeiro
        </h3>
        <p><strong>Nome:</strong> {{ receipt.client.name || 'N/A' }}</p>
        <p><strong>Email:</strong> {{ receipt.client.email || 'N/A' }}</p>
        <p><strong>Telefone:</strong> {{ receipt.client.phone || 'N/A' }}</p>
      </div>

      <Divider />

      <div class="receipt-items">
        <h3 class="receipt-title">
          Itens inclusos
        </h3>

        <DataTable
          :value="receipt.items || []"
          data-key="id"
          class="dialog-table"
        >
          <template #empty>
            <div class="empty-state">
              <i class="pi pi-inbox" />
              <span>Nenhum item encontrado.</span>
            </div>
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
              {{ formatDateLabel(data.purchasedAt) }}
            </template>
          </Column>

          <Column header="Valor">
            <template #body="{ data }">
              {{ currency(getReceiptItemAmount(data)) }}
            </template>
          </Column>
        </DataTable>
      </div>

      <div class="receipt-total">
        <span>Total</span>
        <strong>{{ currency(receiptTotal) }}</strong>
      </div>
    </div>

    <template #footer>
      <Button
        label="Fechar"
        severity="secondary"
        variant="text"
        @click="visible = false"
      />
    </template>
  </Dialog>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import Divider from 'primevue/divider';
import Message from 'primevue/message';
import { apiService } from '../../services/apiService';
import { currency } from '../../utils/billingDisplay';
import { formatDate } from '../../utils/formatDate';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
});

const receipt = ref({ client: null, items: [] });
const loading = ref(false);
const errorMessages = ref([]);

const isCreditReceiptItem = (item) => item?.type === 'CREDIT';

const getReceiptItemAmount = (item) => {
  const amount = Number(item?.amount) || 0;
  return isCreditReceiptItem(item) ? -Math.abs(amount) : amount;
};

const receiptTotal = computed(() => (receipt.value.items || []).reduce((sum, item) => {
  return sum + getReceiptItemAmount(item);
}, 0));

const formatDateLabel = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  try {
    return formatDate(value);
  } catch (error) {
    return fallback;
  }
};

const fetchReceipt = async () => {
  receipt.value = { client: null, items: [] };
  errorMessages.value = [];
  loading.value = true;

  try {
    const response = await apiService.get(`/billings/${props.billing.id}/receipt-details`);
    const data = await response.json();

    if (!response.ok) {
      errorMessages.value = normalizeMessages(data, 'Erro ao buscar resumo da fatura.');
      throw new Error(errorMessages.value[0]);
    }

    receipt.value = data;
  } catch (error) {
    console.error('Receipt Details Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao carregar o resumo da fatura.'];
    }
  } finally {
    loading.value = false;
  }
};

watch(visible, (isVisible) => {
  if (isVisible) fetchReceipt();
});
</script>

<style scoped>
.dialog-message {
  margin: 0;
}

.message-list {
  margin: 0;
  padding-left: 18px;
}

.receipt-grid {
  display: grid;
  gap: 18px;
}

.receipt-title {
  margin: 0 0 10px;
  color: var(--app-text);
  font-size: 1.02rem;
}

.receipt-client p {
  margin: 0 0 8px;
  color: var(--app-text);
}

.receipt-total {
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 16px;
  color: var(--app-text);
  font-size: 1.05rem;
}

.dialog-table {
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 22px;
}

.empty-state,
.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 12px;
  color: var(--app-text-muted);
}
</style>
