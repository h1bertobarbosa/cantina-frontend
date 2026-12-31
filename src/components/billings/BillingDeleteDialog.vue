<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Confirmar exclusao"
    :style="{ width: '34rem' }"
    :breakpoints="{ '960px': '92vw' }"
  >
    <Message
      v-if="errorMessages.length"
      severity="error"
      class="dialog-message"
    >
      <ul class="message-list">
        <li
          v-for="(error, index) in errorMessages"
          :key="`billing-delete-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <form
      class="dialog-form"
      @submit.prevent="deleteBilling"
    >
      <div class="details-grid">
        <div class="details-item">
          <span class="details-item__label">Cliente</span>
          <strong>{{ billing.clientName || 'N/A' }}</strong>
        </div>
        <div class="details-item">
          <span class="details-item__label">Valor</span>
          <strong>{{ currency(billing.amount) }}</strong>
        </div>
      </div>

      <p class="delete-text">
        Esta acao nao pode ser desfeita. Informe uma observacao para registrar a exclusao.
      </p>

      <div class="field-block">
        <label
          class="field-label"
          for="billing-delete-obs"
        >Observacao</label>
        <Textarea
          id="billing-delete-obs"
          v-model="observation"
          rows="4"
          auto-resize
          :invalid="Boolean(formError)"
        />
        <small
          v-if="formError"
          class="field-error"
        >
          {{ formError }}
        </small>
      </div>

      <div class="dialog-actions">
        <Button
          label="Cancelar"
          severity="secondary"
          variant="text"
          type="button"
          @click="visible = false"
        />
        <Button
          label="Excluir fatura"
          severity="danger"
          type="submit"
          :loading="deleting"
        />
      </div>
    </form>
  </Dialog>
</template>

<script setup>
import { ref, watch } from 'vue';
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Message from 'primevue/message';
import Textarea from 'primevue/textarea';
import { apiService } from '../../services/apiService';
import { currency } from '../../utils/billingDisplay';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
});

const emit = defineEmits(['deleted']);

const observation = ref('');
const formError = ref('');
const deleting = ref(false);
const errorMessages = ref([]);

const resetForm = () => {
  observation.value = '';
  formError.value = '';
  errorMessages.value = [];
};

const deleteBilling = async () => {
  errorMessages.value = [];
  formError.value = '';

  if (!observation.value.trim()) {
    formError.value = 'Observacao e obrigatoria.';
    return;
  }

  deleting.value = true;

  try {
    const response = await apiService.delete(`/billings/${props.billing.id}`, {
      obs: observation.value.trim(),
    });

    let responseData = null;
    if (response.headers.get('content-type')?.includes('application/json')) {
      responseData = await response.json();
    }

    if (!response.ok) {
      errorMessages.value = normalizeMessages(responseData, 'Erro ao excluir fatura.');
      throw new Error(errorMessages.value[0]);
    }

    visible.value = false;
    emit('deleted');
  } catch (error) {
    console.error('Delete Billing Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao excluir a fatura.'];
    }
  } finally {
    deleting.value = false;
  }
};

watch(visible, (isVisible) => {
  if (isVisible) resetForm();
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

.dialog-form {
  display: grid;
  gap: 18px;
}

.details-grid {
  display: grid;
  gap: 12px;
}

.details-item {
  display: grid;
  gap: 6px;
}

.details-item__label {
  color: var(--app-text-muted);
  font-size: 0.82rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.delete-text {
  margin: 0;
  color: var(--app-text);
  line-height: 1.6;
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

.field-error {
  color: #dc2626;
  font-size: 0.82rem;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
