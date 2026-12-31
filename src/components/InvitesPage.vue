<template>
  <section class="invites-page">
    <header class="page-header">
      <div>
        <p class="page-eyebrow">
          Acesso
        </p>
        <h1 class="page-title">
          Convites de cadastro
        </h1>
        <p class="page-subtitle">
          Gere um link para uma nova empresa se cadastrar. Cada link vale para um cadastro e vence em 7 dias.
        </p>
      </div>

      <Button
        label="Gerar convite"
        icon="pi pi-plus"
        @click="openCreateDialog"
      />
    </header>

    <Message
      v-if="errorMessages.length"
      severity="error"
      class="page-message"
    >
      <ul class="message-list">
        <li
          v-for="(error, index) in errorMessages"
          :key="`invites-page-error-${index}`"
        >
          {{ error }}
        </li>
      </ul>
    </Message>

    <Card class="invites-card">
      <template #content>
        <DataTable
          :value="invites"
          :loading="loading"
          data-key="id"
          striped-rows
        >
          <template #empty>
            <div class="empty-state">
              <i class="pi pi-inbox" />
              <span>Nenhum convite gerado.</span>
            </div>
          </template>

          <Column
            field="description"
            header="Para quem"
          />

          <Column header="Situação">
            <template #body="{ data }">
              <Tag
                :value="statuses[data.status].label"
                :severity="statuses[data.status].severity"
              />
            </template>
          </Column>

          <Column header="Gerado em">
            <template #body="{ data }">
              {{ formatDateTimeLabel(data.createdAt) }}
            </template>
          </Column>

          <Column header="Vence em">
            <template #body="{ data }">
              {{ formatDateTimeLabel(data.expiresAt) }}
            </template>
          </Column>

          <Column header="Empresa cadastrada">
            <template #body="{ data }">
              {{ data.accountName || '-' }}
            </template>
          </Column>

          <Column header="Ações">
            <template #body="{ data }">
              <Button
                v-if="data.status !== 'used'"
                icon="pi pi-trash"
                severity="danger"
                variant="text"
                rounded
                aria-label="Excluir"
                @click="openDeleteDialog(data)"
              />
            </template>
          </Column>
        </DataTable>

        <Paginator
          v-if="total > 0"
          :rows="perPage"
          :total-records="total"
          :first="firstRecordIndex"
          :rows-per-page-options="[10, 20, 50]"
          template="FirstPageLink PrevPageLink PageLinks NextPageLink LastPageLink RowsPerPageDropdown"
          @page="handlePageChange"
        />
      </template>
    </Card>

    <Dialog
      v-model:visible="showCreateDialog"
      modal
      :header="inviteLink ? 'Convite gerado' : 'Gerar convite'"
      :style="{ width: '34rem' }"
      :breakpoints="{ '960px': '92vw' }"
      @hide="inviteLink = ''"
    >
      <div
        v-if="inviteLink"
        class="dialog-form"
      >
        <Message severity="warn">
          Copie o link agora: ele não será mostrado de novo. Quem tiver o link pode fazer o cadastro.
        </Message>
        <div class="field-block">
          <label
            class="field-label"
            for="invite-link"
          >Link do convite</label>
          <InputText
            id="invite-link"
            :model-value="inviteLink"
            readonly
            @focus="$event.target.select()"
          />
          <small
            v-if="copyError"
            class="field-error"
          >{{ copyError }}</small>
        </div>
        <div class="dialog-actions">
          <Button
            label="Fechar"
            severity="secondary"
            variant="text"
            @click="showCreateDialog = false"
          />
          <Button
            :label="copied ? 'Copiado' : 'Copiar link'"
            :icon="copied ? 'pi pi-check' : 'pi pi-copy'"
            @click="copyLink"
          />
        </div>
      </div>

      <form
        v-else
        class="dialog-form"
        @submit.prevent="createInvite"
      >
        <Message
          v-if="dialogErrorMessages.length"
          severity="error"
        >
          {{ dialogErrorMessages.join(' ') }}
        </Message>
        <div class="field-block">
          <label
            class="field-label"
            for="invite-description"
          >Para quem é o convite</label>
          <InputText
            id="invite-description"
            v-model="description"
            maxlength="120"
            placeholder="Ex.: Cantina da Escola Central"
            :invalid="Boolean(descriptionError)"
          />
          <small
            v-if="descriptionError"
            class="field-error"
          >{{ descriptionError }}</small>
        </div>
        <div class="dialog-actions">
          <Button
            label="Cancelar"
            severity="secondary"
            variant="text"
            @click="showCreateDialog = false"
          />
          <Button
            type="submit"
            label="Gerar link"
            :loading="saving"
          />
        </div>
      </form>
    </Dialog>

    <Dialog
      v-model:visible="showDeleteDialog"
      modal
      header="Excluir convite"
      :style="{ width: '30rem' }"
      :breakpoints="{ '960px': '92vw' }"
    >
      <Message
        v-if="deleteErrorMessages.length"
        severity="error"
      >
        {{ deleteErrorMessages.join(' ') }}
      </Message>
      <p class="delete-text">
        O link de <strong>{{ inviteToDelete.description }}</strong> deixará de funcionar. Deseja excluir?
      </p>

      <template #footer>
        <Button
          label="Cancelar"
          severity="secondary"
          variant="text"
          @click="showDeleteDialog = false"
        />
        <Button
          label="Excluir"
          severity="danger"
          :loading="deleting"
          @click="deleteInvite"
        />
      </template>
    </Dialog>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue';
import Button from 'primevue/button';
import Card from 'primevue/card';
import Column from 'primevue/column';
import DataTable from 'primevue/datatable';
import Dialog from 'primevue/dialog';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import Paginator from 'primevue/paginator';
import Tag from 'primevue/tag';
import { usePaginatedList } from '../composables/usePaginatedList';
import { apiService } from '../services/apiService';
import { formatDateTimeLabel } from '../utils/formatDate';
import { buildInviteLink } from '../utils/inviteLink';
import { normalizeMessages } from '../utils/normalizeMessages';

const statuses = {
  pending: { label: 'Pendente', severity: 'info' },
  used: { label: 'Usado', severity: 'success' },
  expired: { label: 'Vencido', severity: 'secondary' },
};

const {
  items: invites,
  loading,
  errorMessages,
  perPage,
  total,
  firstRecordIndex,
  load: fetchInvites,
  reloadAfterRemoval,
  handlePageChange,
} = usePaginatedList('/signup-invites', {
  sortParam: 'orderBy',
  defaultSortField: 'created_at',
  defaultSortOrder: -1,
  errorMessage: 'Não foi possível buscar os convites.',
});

const showCreateDialog = ref(false);
const saving = ref(false);
const description = ref('');
const descriptionError = ref('');
const dialogErrorMessages = ref([]);
const inviteLink = ref('');
const copied = ref(false);
const copyError = ref('');

const showDeleteDialog = ref(false);
const deleting = ref(false);
const inviteToDelete = ref({});
const deleteErrorMessages = ref([]);

const openCreateDialog = () => {
  description.value = '';
  descriptionError.value = '';
  dialogErrorMessages.value = [];
  inviteLink.value = '';
  copied.value = false;
  copyError.value = '';
  showCreateDialog.value = true;
};

const createInvite = async () => {
  dialogErrorMessages.value = [];
  descriptionError.value = description.value.trim() ? '' : 'Informe para quem é o convite.';
  if (descriptionError.value) {
    return;
  }

  saving.value = true;
  try {
    const response = await apiService.post('/signup-invites', {
      description: description.value.trim(),
    });
    const data = await response.json();

    if (!response.ok) {
      dialogErrorMessages.value = normalizeMessages(data, 'Erro ao gerar o convite.');
      return;
    }

    inviteLink.value = buildInviteLink(data.token);
    fetchInvites();
  } catch (error) {
    console.error('Create Invite Error:', error);
    dialogErrorMessages.value = ['Ocorreu um erro inesperado ao gerar o convite.'];
  } finally {
    saving.value = false;
  }
};

const copyLink = async () => {
  copyError.value = '';
  try {
    await navigator.clipboard.writeText(inviteLink.value);
    copied.value = true;
  } catch (error) {
    console.error('Copy Invite Error:', error);
    copyError.value = 'Não foi possível copiar. Selecione o link e copie manualmente.';
  }
};

const openDeleteDialog = (invite) => {
  inviteToDelete.value = invite;
  deleteErrorMessages.value = [];
  showDeleteDialog.value = true;
};

const deleteInvite = async () => {
  deleting.value = true;
  deleteErrorMessages.value = [];
  try {
    const response = await apiService.delete(`/signup-invites/${inviteToDelete.value.id}`);

    if (!response.ok) {
      deleteErrorMessages.value = normalizeMessages(await response.json(), 'Erro ao excluir o convite.');
      return;
    }

    showDeleteDialog.value = false;
    await reloadAfterRemoval();
  } catch (error) {
    console.error('Delete Invite Error:', error);
    deleteErrorMessages.value = ['Ocorreu um erro inesperado ao excluir o convite.'];
  } finally {
    deleting.value = false;
  }
};

onMounted(fetchInvites);
</script>

<style scoped>
.invites-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 22px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
}

.page-eyebrow {
  margin: 0 0 6px;
  color: var(--app-text-muted);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.page-title {
  margin: 0;
  color: var(--app-text);
  font-size: 2rem;
}

.page-subtitle {
  margin: 10px 0 0;
  color: var(--app-text-muted);
}

.page-message {
  margin: 0;
}

.message-list {
  margin: 0;
  padding-left: 18px;
}

.invites-card {
  border: 1px solid var(--app-border);
}

.empty-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px 12px;
  color: var(--app-text-muted);
}

.dialog-form {
  display: grid;
  gap: 18px;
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

.delete-text {
  margin: 0;
  color: var(--app-text);
  line-height: 1.6;
}

@media (max-width: 959px) {
  .page-header {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
