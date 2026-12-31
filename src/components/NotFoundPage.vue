<template>
  <main class="not-found">
    <Card class="not-found__card">
      <template #content>
        <div class="not-found__content">
          <i class="pi pi-compass not-found__icon" />
          <h1 class="not-found__title">
            Página não encontrada
          </h1>
          <p class="not-found__text">
            O endereço pode estar errado ou a página pode ter mudado de lugar.
          </p>
          <Button
            label="Ir para o início"
            icon="pi pi-home"
            @click="router.push('/dashboard')"
          />
        </div>
      </template>
    </Card>
  </main>
</template>

<script setup>
import { useRouter } from 'vue-router';
import Button from 'primevue/button';
import Card from 'primevue/card';

const router = useRouter();
</script>

<style scoped>
.not-found {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px 16px;
}

.not-found__card {
  width: 100%;
  max-width: 480px;
  border: 1px solid var(--app-border);
  border-radius: var(--app-card-radius);
  box-shadow: var(--app-shadow);
}

.not-found__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px;
  text-align: center;
}

.not-found__icon {
  font-size: 2.5rem;
  color: var(--app-primary-dark);
}

.not-found__title {
  margin: 0;
  font-size: 1.5rem;
  color: var(--app-text);
}

.not-found__text {
  margin: 0;
  color: var(--app-text-muted);
}
</style>
