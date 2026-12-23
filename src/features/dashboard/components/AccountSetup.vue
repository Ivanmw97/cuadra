<template>
  <AppModal v-model="open" title="¿Cuánto tienes ahora?">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="save">
      <p class="text-sm text-muted">Escribe el saldo que tienes hoy en {{ main?.name ?? 'tu cuenta' }}. A partir de ahí, el Resumen te muestra el saldo real y no solo lo que entra y sale cada mes.</p>
      <AppField v-model="amount" label="Saldo actual (€)" inputmode="decimal" placeholder="0,00" :error="error" />
      <div class="modal-actions">
        <AppButton variant="ghost" @click="open = false">Más tarde</AppButton>
        <AppButton type="submit" :loading="saving">Guardar</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import { useOnboarding } from '../composables/useOnboarding';
import { useAccountStore } from '../../../store/accounts';
import { useTransactionStore } from '../../../store/transactions';
import { initialFor } from '@/shared/lib/accounts';
import { today } from '@/shared/lib/dates';
import { parseSignedMoney } from '@/shared/lib/money';

const accounts = useAccountStore();
const transactions = useTransactionStore();

const onboarding = useOnboarding();
const main = computed(() => accounts.byId(accounts.mainId));
const needsSetup = computed(() => !onboarding.needed.value && !!main.value && main.value.initialSet === false && !accounts.isLoading && !transactions.isLoading);

const open = ref(false);
const amount = ref('');
const error = ref('');
const saving = ref(false);
// Si se pospone, no vuelve a salir hasta la próxima visita.
const postponed = ref(false);

watch(needsSetup, needed => {
  if (needed && !postponed.value) open.value = true;
}, { immediate: true });

watch(open, isOpen => {
  if (!isOpen && needsSetup.value) postponed.value = true;
});

async function save() {
  const cents = amount.value.trim() ? parseSignedMoney(amount.value) : null;
  error.value = cents === null ? 'Escribe un importe válido.' : '';
  if (cents === null || !main.value) return;
  saving.value = true;
  const initialCents = initialFor(cents, main.value, accounts.accounts, transactions.transactions, today());
  const ok = await accounts.update({ ...main.value, initialCents, initialSet: true });
  saving.value = false;
  if (ok) open.value = false;
}
</script>
