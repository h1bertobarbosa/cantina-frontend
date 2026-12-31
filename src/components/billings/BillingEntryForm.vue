<template>
  <form
    class="management-form"
    @submit.prevent="submitEntry"
  >
    <SelectButton
      v-model="action"
      :options="actions"
      option-label="label"
      option-value="value"
      :allow-empty="false"
      :disabled="saving"
      aria-label="Lançamento"
    />
    <div
      v-if="action !== 'sales'"
      class="management-fields"
    >
      <div class="field-block">
        <label for="management-amount">Valor</label><InputNumber
          v-model="form.amount"
          input-id="management-amount"
          mode="currency"
          currency="BRL"
          locale="pt-BR"
          :min="0.01"
          :min-fraction-digits="2"
          :max-fraction-digits="2"
          :disabled="saving"
          @keydown="handleCurrencyDecimalKey"
        />
      </div>
      <div
        v-if="action === 'credits'"
        class="field-block"
      >
        <label for="management-method">Método de pagamento</label><Select
          id="management-method"
          v-model="form.paymentMethod"
          :options="receivedPaymentMethodOptions"
          option-label="label"
          option-value="value"
          :disabled="saving"
        />
      </div>
      <div class="field-block">
        <label for="management-description">Descrição{{ action === 'credits' ? ' (opcional)' : '' }}</label><InputText
          id="management-description"
          v-model="form.description"
          maxlength="150"
          :disabled="saving"
        />
      </div>
      <div
        v-if="action === 'debits'"
        class="field-block"
      >
        <label for="management-date">Data da compra</label><InputText
          id="management-date"
          v-model="form.purchaseDate"
          type="date"
          :disabled="saving"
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
          v-model="consumerId"
          :options="consumers"
          option-label="name"
          option-value="id"
          :disabled="saving"
        />
      </div>
      <div
        v-for="(item, index) in saleItems"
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
            :disabled="saving"
            @update:model-value="setSalePrice(item)"
          />
        </div>
        <div class="field-block">
          <label :for="`sale-quantity-${item.key}`">Quantidade</label><InputNumber
            v-model="item.quantity"
            :input-id="`sale-quantity-${item.key}`"
            :min="1"
            :max-fraction-digits="0"
            :disabled="saving"
          />
        </div>
        <div class="field-block">
          <label :for="`sale-price-${item.key}`">Preço</label><InputNumber
            v-model="item.price"
            :input-id="`sale-price-${item.key}`"
            mode="currency"
            currency="BRL"
            locale="pt-BR"
            :min="0.01"
            :min-fraction-digits="2"
            :max-fraction-digits="2"
            :disabled="saving"
            @keydown="handleCurrencyDecimalKey"
          />
        </div>
        <Button
          type="button"
          icon="pi pi-trash"
          severity="danger"
          text
          :disabled="saving || saleItems.length === 1"
          :aria-label="`Remover produto ${index + 1}`"
          title="Remover produto"
          @click="saleItems.splice(index, 1)"
        />
      </div>
      <div class="management-sale-footer">
        <Button
          type="button"
          label="Adicionar produto"
          icon="pi pi-plus"
          text
          :disabled="saving"
          @click="addSaleItem"
        /><strong>Total: {{ currency(saleTotal) }}</strong>
      </div>
      <div class="field-block">
        <label for="managed-sale-date">Data da compra</label><InputText
          id="managed-sale-date"
          v-model="form.purchaseDate"
          type="date"
          :disabled="saving"
        />
      </div>
    </template>
    <OverpaymentConfirm
      v-model="form.confirmedOverpayment"
      :amount="overpaidAmount"
      input-id="management-overpayment"
      label="Confirmo o crédito acima do saldo"
      :error="overpaymentError"
      :disabled="saving"
    />
    <Message
      v-if="errorMessages.length"
      severity="error"
    >
      {{ errorMessages.join(' ') }}
    </Message>
    <div class="dialog-actions">
      <Button
        type="submit"
        :label="action === 'credits' ? 'Lançar crédito' : action === 'debits' ? 'Lançar débito' : 'Lançar venda'"
        icon="pi pi-check"
        :loading="saving"
        :disabled="saving"
      />
    </div>
  </form>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue';
import Button from 'primevue/button';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import { apiService } from '../../services/apiService';
import { getOverpaidAmount, receivedPaymentMethodOptions } from '../../utils/billingDisplay';
import { currency } from '../../utils/currency';
import { handleCurrencyDecimalKey } from '../../utils/currencyInput';
import { getTodayString } from '../../utils/formatDate';
import { normalizeMessages } from '../../utils/normalizeMessages';
import OverpaymentConfirm from './OverpaymentConfirm.vue';

const saving = defineModel('saving', { type: Boolean, default: false });

const props = defineProps({
  billing: { type: Object, required: true },
  openAmount: { type: Number, required: true },
  consumers: { type: Array, required: true },
  products: { type: Array, required: true },
  loadingProducts: { type: Boolean, default: false },
  productErrors: { type: Array, default: () => [] },
});

const emit = defineEmits(['load-products', 'saved']);

const actions = [
  { label: 'Crédito', value: 'credits' },
  { label: 'Débito', value: 'debits' },
  { label: 'Venda', value: 'sales' },
];

const action = ref('credits');
const form = reactive({
  amount: null,
  paymentMethod: 'PIX',
  description: '',
  purchaseDate: getTodayString(),
  confirmedOverpayment: null,
});
const errorMessages = ref([]);
const overpaymentError = ref('');

// Com saldo credor nao ha saldo a pagar: todo o credito e excedente
const overpaidAmount = computed(() => (
  action.value === 'credits' ? getOverpaidAmount(form.amount, Math.max(0, props.openAmount)) : 0
));

const consumerId = ref(props.billing.clientId);
const saleItems = ref([]);
let saleItemKey = 0;

const saleTotal = computed(() => saleItems.value.reduce((sum, item) => (
  sum + Math.round(Number(item.price || 0) * Number(item.quantity || 0) * 100)
), 0) / 100);

const addSaleItem = () => {
  saleItems.value.push({ key: ++saleItemKey, productId: null, quantity: 1, price: null });
};

const setSalePrice = (item) => {
  item.price = Number(props.products.find((product) => product.id === item.productId)?.price || 0);
};

const isSaleItemValid = (item) => (
  item.productId && Number.isInteger(item.quantity) && item.quantity >= 1 && item.price > 0
);

const validateSale = () => {
  if (!consumerId.value) {
    errorMessages.value = ['Selecione o consumidor.'];
  } else if (!saleItems.value.length || !saleItems.value.every(isSaleItemValid)) {
    errorMessages.value = ['Selecione produto, quantidade inteira e preço maior que zero.'];
  }
};

const validateEntry = () => {
  if (!(form.amount > 0)) errorMessages.value.push('Informe um valor maior que zero.');
  if (action.value === 'credits' && !form.paymentMethod) errorMessages.value.push('Selecione o método de pagamento.');
  if (action.value === 'debits' && !form.description.trim()) errorMessages.value.push('Informe a descrição.');
  if (overpaidAmount.value > 0 && form.confirmedOverpayment !== overpaidAmount.value) {
    overpaymentError.value = 'Confirme para lançar crédito acima do saldo.';
  }
};

const validateForm = () => {
  errorMessages.value = [];
  overpaymentError.value = '';
  if (action.value === 'sales') validateSale();
  else validateEntry();
  return !errorMessages.value.length && !overpaymentError.value;
};

const buildPayload = () => {
  const purchaseDate = form.purchaseDate || undefined;

  if (action.value === 'sales') {
    return {
      clientId: consumerId.value,
      items: saleItems.value.map(({ productId, price, quantity }) => ({ productId, price, quantity })),
      buyDate: purchaseDate,
    };
  }

  const entry = { amount: form.amount, description: form.description.trim() || undefined };

  return action.value === 'credits'
    ? { ...entry, paymentMethod: form.paymentMethod }
    : { ...entry, purchaseDate };
};

const resetEntry = () => {
  form.amount = null;
  form.description = '';
  form.confirmedOverpayment = null;
  saleItems.value = [];
  addSaleItem();
};

const submitEntry = async () => {
  if (saving.value || !validateForm()) return;

  saving.value = true;

  try {
    const response = await apiService.post(`/billings/${props.billing.id}/${action.value}`, buildPayload());
    const data = await response.json();

    if (!response.ok) throw data;
  } catch (error) {
    console.error('Billing Entry Error:', error);
    errorMessages.value = normalizeMessages(error, 'Erro ao lançar operação.');
    return;
  } finally {
    saving.value = false;
  }

  resetEntry();
  emit('saved');
};

watch(action, (nextAction) => {
  errorMessages.value = [];
  overpaymentError.value = '';
  form.confirmedOverpayment = null;
  if (nextAction === 'sales') emit('load-products');
});

addSaleItem();
</script>

<style scoped>
.management-form {
  display: grid;
  gap: 16px;
  margin: 20px 0;
}

.management-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.management-sale-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 40px;
  gap: 12px;
  align-items: end;
}

.management-sale-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.field-block {
  display: grid;
  gap: 8px;
}

.management-sale-row .field-block,
.management-fields .field-block {
  min-width: 0;
}

.management-sale-row :deep(.p-inputnumber),
.management-fields :deep(.p-inputnumber) {
  width: 100%;
}

.dialog-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

@media (max-width: 640px) {
  .management-fields {
    grid-template-columns: minmax(0, 1fr);
  }

  .management-sale-row {
    grid-template-columns: minmax(0, 1fr) 40px;
  }

  .management-sale-row .field-block:first-child {
    grid-column: 1 / -1;
  }
}
</style>
