<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Pagar fatura"
    :style="{ width: '32rem' }"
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
          :key="`billing-pay-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <form
      class="dialog-form"
      @submit.prevent="payBilling"
    >
      <div class="details-grid">
        <div class="details-item">
          <span class="details-item__label">Fatura</span>
          <strong>{{ billing.description || 'N/A' }}</strong>
        </div>
        <div class="details-item">
          <span class="details-item__label">Saldo atual</span>
          <strong>{{ currency(billing.amount) }}</strong>
        </div>
      </div>

      <div class="form-grid">
        <div class="field-block">
          <label
            class="field-label"
            for="billing-pay-method"
          >Metodo de pagamento</label>
          <Select
            id="billing-pay-method"
            v-model="form.paymentMethod"
            :options="receivedPaymentMethodOptions"
            option-label="label"
            option-value="value"
            placeholder="Selecione um metodo"
            :invalid="Boolean(formErrors.paymentMethod)"
          />
          <small
            v-if="formErrors.paymentMethod"
            class="field-error"
          >
            {{ formErrors.paymentMethod }}
          </small>
        </div>

        <div class="field-block">
          <label
            class="field-label"
            for="billing-pay-amount"
          >Valor a pagar</label>
          <InputNumber
            id="billing-pay-amount"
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
      </div>

      <Message
        v-if="overpaidAmount > 0"
        severity="warn"
        class="dialog-message"
      >
        <div class="overpayment">
          <span>
            O valor passa do saldo em <strong>{{ currency(overpaidAmount) }}</strong>.
            A diferenca ficara como credito do cliente.
          </span>
          <div class="overpayment__confirm">
            <Checkbox
              v-model="form.overpaymentConfirmed"
              input-id="billing-pay-overpayment"
              binary
              :invalid="Boolean(formErrors.overpayment)"
            />
            <label for="billing-pay-overpayment">Confirmo o pagamento acima do saldo</label>
          </div>
          <small
            v-if="formErrors.overpayment"
            class="field-error"
          >
            {{ formErrors.overpayment }}
          </small>
        </div>
      </Message>

      <div class="dialog-actions">
        <Button
          label="Cancelar"
          severity="secondary"
          variant="text"
          type="button"
          @click="visible = false"
        />
        <Button
          label="Confirmar pagamento"
          type="submit"
          :loading="saving"
        />
      </div>
    </form>
  </Dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import Button from 'primevue/button';
import Checkbox from 'primevue/checkbox';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import Message from 'primevue/message';
import Select from 'primevue/select';
import { apiService } from '../../services/apiService';
import { currency, getOverpaidAmount, receivedPaymentMethodOptions } from '../../utils/billingDisplay';
import { handleCurrencyDecimalKey } from '../../utils/currencyInput';
import { normalizeMessages } from '../../utils/normalizeMessages';

const visible = defineModel('visible', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
});

const emit = defineEmits(['paid']);

const form = reactive({
  paymentMethod: null,
  amount: null,
  overpaymentConfirmed: false,
});

const formErrors = reactive({
  paymentMethod: '',
  amount: '',
  overpayment: '',
});

const saving = ref(false);
const errorMessages = ref([]);

const overpaidAmount = computed(() => getOverpaidAmount(form.amount, props.billing.amount));

const resetFormErrors = () => {
  formErrors.paymentMethod = '';
  formErrors.amount = '';
  formErrors.overpayment = '';
};

const validateForm = () => {
  resetFormErrors();

  if (!form.paymentMethod) {
    formErrors.paymentMethod = 'Metodo de pagamento e obrigatorio.';
  }

  if (!form.amount || Number(form.amount) <= 0) {
    formErrors.amount = 'Informe um valor maior que zero.';
  }

  if (overpaidAmount.value > 0 && !form.overpaymentConfirmed) {
    formErrors.overpayment = 'Confirme para pagar acima do saldo.';
  }

  return !formErrors.paymentMethod && !formErrors.amount && !formErrors.overpayment;
};

const resetForm = () => {
  form.paymentMethod = null;
  form.amount = Number(props.billing.amount || 0);
  form.overpaymentConfirmed = false;
  errorMessages.value = [];
  resetFormErrors();
};

const payBilling = async () => {
  errorMessages.value = [];

  if (!validateForm()) {
    errorMessages.value.push('Por favor, corrija os erros do formulario.');
    return;
  }

  saving.value = true;

  try {
    const response = await apiService.patch(`/billings/${props.billing.id}/pay`, {
      amount: Number(form.amount),
      paymentMethod: form.paymentMethod,
    });
    const responseData = await response.json();

    if (!response.ok) {
      errorMessages.value = normalizeMessages(responseData, 'Erro ao processar pagamento.');
      throw new Error(errorMessages.value[0]);
    }

    visible.value = false;
    emit('paid');
  } catch (error) {
    console.error('Pay Billing Error:', error);
    if (!errorMessages.value.length) {
      errorMessages.value = ['Ocorreu um erro inesperado ao processar o pagamento.'];
    }
  } finally {
    saving.value = false;
  }
};

// A confirmacao vale so para o valor que estava na tela
watch(() => form.amount, () => {
  form.overpaymentConfirmed = false;
  formErrors.overpayment = '';
});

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

.form-grid {
  display: grid;
  gap: 16px;
}

.overpayment {
  display: grid;
  gap: 10px;
  color: var(--app-text);
  font-weight: 400;
}

.overpayment__confirm {
  display: flex;
  align-items: center;
  gap: 8px;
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
