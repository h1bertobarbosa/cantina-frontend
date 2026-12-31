<template>
  <Message
    v-if="amount > 0"
    severity="warn"
    class="overpayment-message"
  >
    <div class="overpayment">
      <span>
        O valor passa do saldo em <strong>{{ currency(amount) }}</strong>.
        A diferenca ficara como credito do cliente.
      </span>
      <div class="overpayment__confirm">
        <Checkbox
          v-model="isConfirmed"
          :input-id="inputId"
          binary
          :disabled="disabled"
          :invalid="showError"
        />
        <label :for="inputId">{{ label }}</label>
      </div>
      <small
        v-if="showError"
        class="field-error"
      >
        {{ error }}
      </small>
    </div>
  </Message>
</template>

<script setup>
import { computed } from 'vue';
import Checkbox from 'primevue/checkbox';
import Message from 'primevue/message';
import { currency } from '../../utils/billingDisplay';

// Guarda a diferenca confirmada, e nao um booleano: se o valor mudar, a confirmacao deixa de valer
const confirmedAmount = defineModel({ type: Number, default: null });

const props = defineProps({
  amount: { type: Number, required: true },
  inputId: { type: String, required: true },
  label: { type: String, required: true },
  error: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
});

const isConfirmed = computed({
  get: () => confirmedAmount.value === props.amount,
  set: (checked) => { confirmedAmount.value = checked ? props.amount : null; },
});

const showError = computed(() => Boolean(props.error) && !isConfirmed.value);
</script>

<style scoped>
.overpayment-message {
  margin: 0;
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

.field-error {
  color: #dc2626;
  font-size: 0.82rem;
}
</style>
