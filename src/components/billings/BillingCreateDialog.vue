<template>
  <Dialog
    v-model:visible="visible"
    header="Nova fatura"
    modal
    :style="{ width: '560px', maxWidth: '96vw' }"
    :closable="!saving"
    :close-on-escape="!saving"
    @after-hide="openCreatedBilling"
  >
    <form
      class="management-form"
      @submit.prevent="createBilling"
    >
      <div class="field-block">
        <label for="new-billing-client">Cliente</label><Select
          id="new-billing-client"
          v-model="form.clientId"
          :options="clients"
          option-label="name"
          option-value="id"
          filter
          :disabled="saving"
        />
      </div>
      <div class="field-block">
        <label for="new-billing-description">Descricao</label><InputText
          id="new-billing-description"
          v-model="form.description"
          maxlength="150"
          :disabled="saving"
        />
      </div>
      <div class="field-block">
        <label for="new-billing-amount">Debito inicial</label><InputNumber
          v-model="form.amount"
          input-id="new-billing-amount"
          mode="currency"
          currency="BRL"
          locale="pt-BR"
          :min="0"
          :min-fraction-digits="2"
          :max-fraction-digits="2"
          :disabled="saving"
          @keydown="handleCurrencyDecimalKey"
        />
      </div>
      <Message
        v-if="errorMessages.length"
        severity="error"
      >
        {{ errorMessages.join(' ') }}
      </Message>
      <div class="dialog-actions">
        <Button
          label="Cancelar"
          icon="pi pi-times"
          text
          :disabled="saving"
          @click="visible = false"
        /><Button
          label="Criar fatura"
          icon="pi pi-check"
          type="submit"
          :loading="saving"
          :disabled="saving"
        />
      </div>
    </form>
  </Dialog>
</template>

<script setup>
import { reactive, ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import { apiService } from '../../services/apiService';
import { handleCurrencyDecimalKey } from '../../utils/currencyInput';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  clients: { type: Array, required: true },
  defaultClientId: { type: String, default: null },
});

// `manage` pede para abrir o gerenciamento da fatura, depois que este dialogo termina de fechar
const emit = defineEmits(['created', 'manage']);

const form = reactive({ clientId: null, description: '', amount: 0 });
const saving = ref(false);
const errorMessages = ref([]);
let billingToManage = null;

const resetForm = () => {
  billingToManage = null;
  Object.assign(form, { clientId: props.defaultClientId, description: '', amount: 0 });
  errorMessages.value = [];
};

const validateForm = () => {
  errorMessages.value = [];
  if (!form.clientId) errorMessages.value.push('Selecione o cliente.');
  if (!form.description.trim()) errorMessages.value.push('Informe a descricao.');
  if (form.amount < 0) errorMessages.value.push('Valor inicial nao pode ser negativo.');
  return !errorMessages.value.length;
};

const createBilling = async () => {
  if (saving.value || !validateForm()) return;

  saving.value = true;

  try {
    const response = await apiService.post('/billings', {
      clientId: form.clientId,
      description: form.description.trim(),
      amount: form.amount || 0,
    });
    const data = await response.json();

    // O cliente ja tem uma fatura ativa: abre a existente
    if (response.status === 409 && data.activeBillingId) {
      billingToManage = { id: data.activeBillingId };
      visible.value = false;
      return;
    }

    if (!response.ok) throw data;

    billingToManage = data;
    emit('created');
    visible.value = false;
  } catch (error) {
    console.error('Create Billing Error:', error);
    errorMessages.value = normalizeMessages(error, 'Erro ao criar fatura.');
  } finally {
    saving.value = false;
  }
};

const openCreatedBilling = () => {
  const billing = billingToManage;
  billingToManage = null;
  if (!billing) return;

  window.requestAnimationFrame(() => emit('manage', billing));
};

watch(visible, (isVisible) => {
  if (isVisible) resetForm();
});
</script>

<style scoped>
.management-form {
  display: grid;
  gap: 16px;
  margin: 20px 0;
}

.field-block {
  display: grid;
  gap: 8px;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
