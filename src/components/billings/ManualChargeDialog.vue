<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Registrar cobranca no historico"
    :style="{ width: '42rem' }"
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
          :key="`billing-manual-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <form
      class="dialog-form"
      @submit.prevent="saveCharge"
    >
      <div class="form-grid">
        <div class="field-block">
          <label
            class="field-label"
            for="manual-billing-client"
          >Cliente</label>
          <Select
            id="manual-billing-client"
            v-model="form.clientId"
            :options="clients"
            option-label="name"
            option-value="id"
            placeholder="Selecione um cliente"
            filter
            show-clear
            :invalid="Boolean(formErrors.clientId)"
          />
          <small
            v-if="formErrors.clientId"
            class="field-error"
          >
            {{ formErrors.clientId }}
          </small>
        </div>

        <div class="field-block">
          <label
            class="field-label"
            for="manual-billing-description"
          >Descricao</label>
          <Textarea
            id="manual-billing-description"
            v-model="form.description"
            rows="4"
            auto-resize
            :invalid="Boolean(formErrors.description)"
          />
          <small
            v-if="formErrors.description"
            class="field-error"
          >
            {{ formErrors.description }}
          </small>
        </div>

        <div class="form-grid form-grid--two">
          <div class="field-block">
            <label
              class="field-label"
              for="manual-billing-amount"
            >Valor cobrado</label>
            <InputNumber
              id="manual-billing-amount"
              v-model="form.amount"
              mode="currency"
              currency="BRL"
              currency-display="symbol"
              locale="pt-BR"
              :min="0"
              :min-fraction-digits="2"
              :max-fraction-digits="2"
              fluid
              :invalid="Boolean(formErrors.amount)"
              @keydown="handleCurrencyDecimalKey"
            />
            <small
              v-if="formErrors.amount"
              class="field-error"
            >
              {{ formErrors.amount }}
            </small>
          </div>

          <div class="field-block">
            <label
              class="field-label"
              for="manual-billing-date"
            >Data da ocorrencia</label>
            <InputText
              id="manual-billing-date"
              v-model="form.createdAt"
              type="date"
              :invalid="Boolean(formErrors.createdAt)"
            />
            <small
              v-if="formErrors.createdAt"
              class="field-error"
            >
              {{ formErrors.createdAt }}
            </small>
          </div>
        </div>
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
          label="Salvar"
          type="submit"
          :loading="saving"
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
import Textarea from 'primevue/textarea';
import { apiService } from '../../services/apiService';
import { handleCurrencyDecimalKey } from '../../utils/currencyInput';
import { getTodayString } from '../../utils/formatDate';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

defineProps({
  clients: { type: Array, required: true },
});

const emit = defineEmits(['saved']);

const form = reactive({
  clientId: null,
  description: '',
  amount: null,
  createdAt: getTodayString(),
});

const formErrors = reactive({
  clientId: '',
  description: '',
  amount: '',
  createdAt: '',
});

const saving = ref(false);
const errorMessages = ref([]);

const resetFormErrors = () => {
  formErrors.clientId = '';
  formErrors.description = '';
  formErrors.amount = '';
  formErrors.createdAt = '';
};

const validateForm = () => {
  resetFormErrors();

  if (!form.clientId) {
    formErrors.clientId = 'Cliente e obrigatorio.';
  }

  if (!String(form.description || '').trim()) {
    formErrors.description = 'Descricao e obrigatoria.';
  }

  if (!form.amount || Number(form.amount) <= 0) {
    formErrors.amount = 'Informe um valor maior que zero.';
  }

  if (!form.createdAt) {
    formErrors.createdAt = 'Data da ocorrencia e obrigatoria.';
  }

  return !formErrors.clientId
    && !formErrors.description
    && !formErrors.amount
    && !formErrors.createdAt;
};

const resetForm = () => {
  form.clientId = null;
  form.description = '';
  form.amount = null;
  form.createdAt = getTodayString();
  errorMessages.value = [];
  resetFormErrors();
};

const saveCharge = async () => {
  errorMessages.value = [];

  if (!validateForm()) {
    errorMessages.value.push('Por favor, corrija os erros do formulario.');
    return;
  }

  saving.value = true;

  try {
    const response = await apiService.post(`/clients/${form.clientId}/register-charge`, {
      description: String(form.description).trim(),
      amount: Number(form.amount),
      createdAt: new Date(`${form.createdAt}T12:00:00Z`).toISOString(),
    });
    const data = await response.json();

    if (!response.ok) {
      errorMessages.value = normalizeMessages(data, 'Erro ao registrar cobranca manual.');
      throw new Error(errorMessages.value[0]);
    }

    visible.value = false;
    emit('saved');
  } catch (error) {
    console.error('Manual Billing Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao registrar a cobranca manual.'];
    }
  } finally {
    saving.value = false;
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

.form-grid {
  display: grid;
  gap: 16px;
}

.form-grid--two {
  grid-template-columns: repeat(2, minmax(0, 1fr));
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

@media (max-width: 959px) {
  .form-grid--two {
    grid-template-columns: 1fr;
  }
}
</style>
