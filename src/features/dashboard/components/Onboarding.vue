<template>
  <AppModal v-model="open" title="Te damos la bienvenida" wide>
    <div class="flex items-center gap-2" role="progressbar" aria-valuemin="1" :aria-valuemax="steps.length" :aria-valuenow="step + 1" :aria-label="`Paso ${step + 1} de ${steps.length}`">
      <span v-for="(label, index) in steps" :key="label" :class="['h-1.5 flex-1 rounded-full transition-colors', index <= step ? 'bg-accent' : 'bg-line']" />
    </div>

    <form class="flex flex-col gap-5" novalidate @submit.prevent="next">
      <template v-if="step === 0">
        <div class="flex flex-col gap-1">
          <h3 class="font-display text-lg font-semibold">¿Cómo te llamamos?</h3>
          <p class="text-sm text-muted">Es el nombre del saludo y del menú. Puedes cambiarlo cuando quieras en Ajustes.</p>
        </div>
        <div class="flex items-center gap-4">
          <Avatar :name="alias || displayName" :size="72" :color-index="color" :avatar-id="avatarChoice" />
          <AppField v-model="alias" label="Tu nombre" placeholder="Ej. Iván" class="flex-1" />
        </div>
        <fieldset class="flex flex-col gap-2">
          <legend class="text-[13px] font-medium text-ink">Elige tu imagen</legend>
          <div class="grid grid-cols-5 gap-x-3 gap-y-4 p-2 sm:grid-cols-10">
            <button
              type="button"
              aria-label="Mis iniciales"
              :aria-pressed="!avatarChoice"
              :class="['mx-auto flex size-12 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-surface transition', !avatarChoice ? 'ring-ink' : 'ring-transparent hover:ring-line']"
              @click="avatarChoice = null"
            >
              <Avatar :name="alias || displayName" :size="44" :color-index="color" />
            </button>
            <button
              v-for="item in AVATARS"
              :key="item.id"
              type="button"
              :aria-label="item.name"
              :title="item.name"
              :aria-pressed="avatarChoice === item.id"
              :class="['mx-auto flex size-12 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-surface transition', avatarChoice === item.id ? 'ring-ink' : 'ring-transparent hover:ring-line']"
              @click="avatarChoice = item.id"
            >
              <Avatar :name="item.name" :size="44" :avatar-id="item.id" />
            </button>
          </div>
        </fieldset>
      </template>

      <template v-else-if="step === 1">
        <div class="flex flex-col gap-1">
          <h3 class="font-display text-lg font-semibold">Tu cuenta principal</h3>
          <p class="text-sm text-muted">Con el dinero que tienes hoy, el Resumen te enseña tu saldo real. Más adelante puedes añadir otras cuentas, como ahorro o efectivo.</p>
        </div>
        <AppField v-model="accountName" label="Nombre de la cuenta" :error="errors.name" />
        <AppSelect v-model="bankChoice" label="Banco" :options="[{ value: '', label: 'Sin banco' }, ...LENDER_OPTIONS]" />
        <AppField v-if="bankChoice === OTHER_LENDER" v-model="bankOther" label="¿Qué banco?" placeholder="Nombre del banco" :error="errors.bank" />
        <AppField v-model="balance" label="Saldo actual (€)" inputmode="decimal" placeholder="0,00" hint="Déjalo vacío si prefieres empezar en 0." :error="errors.balance" />
      </template>

      <template v-else>
        <div class="flex flex-col gap-1">
          <h3 class="font-display text-lg font-semibold">Tus categorías</h3>
          <p class="text-sm text-muted">Quita las que no vayas a usar. Podrás crear otras y cambiarlas en Ajustes.</p>
        </div>
        <fieldset v-for="group in groups" :key="group.type" class="flex flex-col gap-2">
          <legend class="text-[13px] font-medium text-ink">{{ group.label }}</legend>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="category in group.items"
              :key="category.id"
              type="button"
              :aria-pressed="!removed.has(category.id)"
              :class="['min-h-10 rounded-full border px-3.5 text-[13px] font-medium transition', removed.has(category.id) ? 'border-line text-muted line-through' : 'border-accent bg-accent-soft text-accent']"
              @click="toggle(category.id, group.type)"
            >
              {{ category.name }}
            </button>
          </div>
        </fieldset>
      </template>

      <div class="modal-actions">
        <AppButton variant="ghost" class="mr-auto" @click="skip">Saltar por ahora</AppButton>
        <AppButton v-if="step > 0" variant="ghost" @click="step--">Atrás</AppButton>
        <AppButton type="submit" :loading="saving">{{ step === steps.length - 1 ? 'Empezar' : 'Siguiente' }}</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppField from '@/shared/ui/AppField.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import AppSelect from '@/shared/ui/AppSelect.vue';
import Avatar from '@/shared/ui/Avatar.vue';
import { useOnboarding } from '../composables/useOnboarding';
import { useProfile } from '@/shared/composables/useProfile';
import { useAccountStore } from '../../../store/accounts';
import { useCategoryStore } from '@/features/categories';
import { AVATARS } from '@/shared/lib/avatars';
import { BANKS, LENDER_OPTIONS, OTHER_LENDER } from '@/shared/lib/banks';
import { parseSignedMoney } from '@/shared/lib/money';
import type { TransactionType } from '@/shared/types/Transaction';

const { needed, dismiss } = useOnboarding();
const { displayName, avatarColor: color, save } = useProfile();
const accounts = useAccountStore();
const categories = useCategoryStore();

const steps = ['Perfil', 'Cuenta', 'Categorías'];
const open = ref(false);
const step = ref(0);
const saving = ref(false);
const finished = ref(false);

const alias = ref('');
const avatarChoice = ref<string | null>(null);
const accountName = ref('Cuenta principal');
const bankChoice = ref('');
const bankOther = ref('');
const balance = ref('');
const removed = ref(new Set<string>());
const errors = reactive({ name: '', bank: '', balance: '' });

const main = computed(() => accounts.byId(accounts.mainId));
const groups = computed(() => [
  { type: 'expense' as const, label: 'Gastos', items: categories.ofType('expense') },
  { type: 'income' as const, label: 'Ingresos', items: categories.ofType('income') }
]);

watch(needed, value => {
  if (!value || open.value) return;
  const account = main.value;
  accountName.value = account?.name ?? 'Cuenta principal';
  const known = BANKS.includes(account?.bank ?? '');
  bankChoice.value = !account?.bank ? '' : known ? account.bank : OTHER_LENDER;
  bankOther.value = account?.bank && !known ? account.bank : '';
  step.value = 0;
  open.value = true;
}, { immediate: true });

// Cerrar la ventana de cualquier forma equivale a saltarla: no vuelve a salir.
watch(open, async isOpen => {
  if (isOpen || finished.value) return;
  finished.value = true;
  dismiss();
  await save({ onboarded: true }).catch(() => undefined);
});

function toggle(id: string, type: TransactionType) {
  const next = new Set(removed.value);
  if (next.has(id)) next.delete(id);
  else {
    const left = categories.ofType(type).filter(c => !next.has(c.id)).length;
    if (left <= 1) return;
    next.add(id);
  }
  removed.value = next;
}

function skip() {
  open.value = false;
}

async function next() {
  if (step.value === 0) {
    step.value = 1;
    return;
  }
  if (step.value === 1) {
    const cents = balance.value.trim() ? parseSignedMoney(balance.value) : 0;
    const bank = bankChoice.value === OTHER_LENDER ? bankOther.value.trim() : bankChoice.value;
    errors.name = accountName.value.trim() ? '' : 'Ponle un nombre.';
    errors.bank = bankChoice.value === OTHER_LENDER && !bank ? 'Escribe el nombre del banco.' : '';
    errors.balance = cents === null ? 'Escribe un importe válido.' : '';
    if (errors.name || errors.bank || errors.balance || cents === null) return;
    step.value = 2;
    return;
  }
  await finish();
}

async function finish() {
  saving.value = true;
  const account = main.value;
  if (account) {
    const cents = balance.value.trim() ? (parseSignedMoney(balance.value) ?? 0) : 0;
    const bank = bankChoice.value === OTHER_LENDER ? bankOther.value.trim() : bankChoice.value;
    const next = { ...account, name: accountName.value.trim(), initialCents: cents, initialSet: true };
    if (bank) next.bank = bank;
    else delete next.bank;
    await accounts.update(next);
  }
  for (const id of removed.value) await categories.remove(id);

  // El perfil se guarda al final: marcarlo antes haría que se pregunte el saldo otra vez mientras se actualiza la cuenta.
  const profileData: Parameters<typeof save>[0] = { onboarded: true, avatar_id: avatarChoice.value, avatar_photo: null };
  if (alias.value.trim()) profileData.alias = alias.value.trim();
  finished.value = true;
  await save(profileData).catch(() => undefined);

  saving.value = false;
  dismiss();
  open.value = false;
}
</script>
