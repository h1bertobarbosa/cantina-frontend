<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Itens da fatura"
    :style="{ width: '60rem' }"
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
          :key="`billing-items-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <div class="dialog-header-copy">
      <strong>Titular financeiro: {{ billing.clientName || 'Cliente' }}</strong>
      <span>{{ billing.description || 'Sem descricao' }}</span>
    </div>

    <DataTable
      :value="items"
      :loading="loading"
      data-key="id"
      class="dialog-table"
    >
      <template #empty>
        <div class="empty-state">
          <i class="pi pi-list" />
          <span>Nenhum item encontrado para esta fatura.</span>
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

      <Column
        field="amount"
        header="Valor"
      >
        <template #body="{ data }">
          {{ formatAmount(data.amount, data.type) }}
        </template>
      </Column>

      <Column
        field="paymentMethod"
        header="Metodo"
      >
        <template #body="{ data }">
          {{ getPaymentMethodText(data.paymentMethod) }}
        </template>
      </Column>

      <Column header="Data da compra">
        <template #body="{ data }">
          <InputText
            type="date"
            :model-value="formatInputDate(data.purchasedAt || data.createdAt)"
            @change="event => updatePurchaseDate(data, event.target.value)"
          />
        </template>
      </Column>
    </DataTable>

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
import { ref, watch } from 'vue';
import Button from 'primevue/button';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import { apiService } from '../../services/apiService';
import { formatAmount, getPaymentMethodText } from '../../utils/billingDisplay';
import { toInputDate } from '../../utils/formatDate';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
});

const items = ref([]);
const loading = ref(false);
const errorMessages = ref([]);

const formatInputDate = (value) => {
  if (!value) {
    return '';
  }

  try {
    return toInputDate(value);
  } catch (error) {
    return '';
  }
};

const fetchItems = async () => {
  items.value = [];
  errorMessages.value = [];
  loading.value = true;

  try {
    const response = await apiService.get(`/billings/${props.billing.id}/items`);
    const data = await response.json();

    if (!response.ok) {
      errorMessages.value = normalizeMessages(data, 'Erro ao buscar itens da fatura.');
      throw new Error(errorMessages.value[0]);
    }

    items.value = data || [];
  } catch (error) {
    console.error('Fetch Billing Items Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao buscar os itens da fatura.'];
    }
  } finally {
    loading.value = false;
  }
};

const updatePurchaseDate = async (item, nextDate) => {
  if (!nextDate) {
    return;
  }

  const originalDate = item.purchasedAt;
  item.purchasedAt = `${nextDate}T12:00:00.000Z`;
  errorMessages.value = [];

  try {
    const response = await apiService.patch(`/billings/items/${item.id}/update-purchase-date`, {
      purchaseDate: nextDate,
    });
    const data = await response.json();

    if (!response.ok) {
      item.purchasedAt = originalDate;
      errorMessages.value = normalizeMessages(data, 'Erro ao atualizar data da compra.');
      throw new Error(errorMessages.value[0]);
    }
  } catch (error) {
    item.purchasedAt = originalDate;
    console.error('Update Purchase Date Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao atualizar a data da compra.'];
    }
  }
};

watch(visible, (isVisible) => {
  if (isVisible) fetchItems();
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

.dialog-header-copy {
  display: grid;
  gap: 4px;
  margin-bottom: 16px;
  color: var(--app-text-muted);
}

.dialog-table {
  overflow: hidden;
  border: 1px solid var(--app-border);
  border-radius: 22px;
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 12px;
  color: var(--app-text-muted);
}
</style>
