<template>
  <Dialog
    v-model:visible="visible"
    header="Estornar lancamento"
    modal
    :style="{ width: '520px', maxWidth: '96vw' }"
    :closable="!saving"
    :close-on-escape="!saving"
  >
    <form
      class="management-form"
      @submit.prevent="reverseItem"
    >
      <strong>{{ item?.description }} · {{ currency(item?.amount) }}</strong>
      <div class="field-block">
        <label for="reversal-reason">Motivo</label><Textarea
          id="reversal-reason"
          v-model="reason"
          rows="3"
          :disabled="saving"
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
          label="Confirmar estorno"
          icon="pi pi-undo"
          severity="danger"
          type="submit"
          :loading="saving"
          :disabled="saving"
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
const saving = defineModel('saving', { type: Boolean, default: false });

const props = defineProps({
  billingId: { type: String, required: true },
  item: { type: Object, default: null },
});

const emit = defineEmits(['reversed']);

const reason = ref('');
const errorMessages = ref([]);

const reverseItem = async () => {
  if (saving.value) return;

  errorMessages.value = [];

  if (!reason.value.trim()) {
    errorMessages.value = ['Informe o motivo do estorno.'];
    return;
  }

  saving.value = true;

  try {
    const response = await apiService.post(`/billings/${props.billingId}/items/${props.item.id}/reversal`, {
      reason: reason.value.trim(),
    });
    const data = await response.json();

    if (!response.ok) throw data;
  } catch (error) {
    console.error('Reverse Billing Item Error:', error);
    errorMessages.value = normalizeMessages(error, 'Erro ao estornar lancamento.');
    return;
  } finally {
    saving.value = false;
  }

  visible.value = false;
  emit('reversed');
};

watch(visible, (isVisible) => {
  if (!isVisible) return;
  reason.value = '';
  errorMessages.value = [];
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
