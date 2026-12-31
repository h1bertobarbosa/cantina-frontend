<template>
  <Dialog
    v-model:visible="visible"
    modal
    header="Detalhes da fatura"
    :style="{ width: '36rem' }"
    :breakpoints="{ '960px': '92vw' }"
  >
    <div class="details-grid">
      <div class="details-item">
        <span class="details-item__label">ID</span>
        <strong>{{ billing.id || 'N/A' }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Cliente</span>
        <strong>{{ billing.clientName || 'N/A' }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Descricao</span>
        <strong>{{ billing.description || 'N/A' }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Status</span>
        <Tag
          :value="getBillingStatusMeta(billing).label"
          :severity="getBillingStatusMeta(billing).severity"
        />
      </div>
      <div class="details-item">
        <span class="details-item__label">Valor em aberto</span>
        <strong>{{ currency(billing.amount) }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Valor pago</span>
        <strong>{{ currency(billing.amountPayed) }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Metodo de pagamento</span>
        <Tag
          :value="getPaymentMethodText(billing.paymentMethod)"
          :severity="getPaymentMethodSeverity(billing.paymentMethod)"
        />
      </div>
      <div class="details-item">
        <span class="details-item__label">Pago em</span>
        <strong>{{ formatDateTimeLabel(billing.payedAt, 'Nao pago') }}</strong>
      </div>
      <div class="details-item">
        <span class="details-item__label">Criado em</span>
        <strong>{{ formatDateTimeLabel(billing.createdAt) }}</strong>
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
import Button from 'primevue/button';
import Dialog from 'primevue/dialog';
import Tag from 'primevue/tag';
import {
  getBillingStatusMeta,
  getPaymentMethodSeverity,
  getPaymentMethodText,
} from '../../utils/billingDisplay';
import { currency } from '../../utils/currency';
import { formatDateTimeLabel } from '../../utils/formatDate';

const visible = defineModel('visible', { type: Boolean, default: false });

defineProps({
  billing: { type: Object, required: true },
});
</script>

<style scoped>
.details-grid {
  display: grid;
  gap: 18px;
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
</style>
