<template>
  <PageHeader title="Espacios compartidos" subtitle="Gastos en común con tu pareja, piso o grupo, sin hacer cuentas a mano.">
    <AppButton v-if="!userStore.isGuestMode" :icon="Plus" @click="createOpen = true">Nuevo espacio</AppButton>
  </PageHeader>

  <AppCard v-if="userStore.isGuestMode">
    <EmptyState :icon="Users" title="Necesitas una cuenta" text="Los espacios compartidos se guardan en la nube para que todos los miembros vean lo mismo. Como invitado no están disponibles.">
      <AppButton @click="goToAuth">Crear una cuenta</AppButton>
    </EmptyState>
  </AppCard>

  <template v-else>
    <PaymentNotices />

    <section v-if="spaces.invites.length" class="flex flex-col gap-3" aria-label="Invitaciones">
      <AppCard v-for="invite in spaces.invites" :key="invite.id" class="flex flex-wrap items-center gap-3 border-accent/30! bg-accent-soft!">
        <Mail :size="18" class="text-accent" aria-hidden="true" />
        <p class="min-w-48 flex-1 text-sm">Te han invitado a <strong>{{ invite.name }}</strong>.</p>
        <AppButton variant="ghost" @click="spaces.decline(invite)">Rechazar</AppButton>
        <AppButton @click="accept(invite)">Unirme</AppButton>
      </AppCard>
    </section>

    <section v-if="spaces.spaces.length" class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      <RouterLink v-for="space in spaces.spaces" :key="space.id" :to="`/spaces/${space.id}`" class="group">
        <CardArt :skin-id="space.skin ?? artByKey('space', space.id)" set="space" compact class="h-full min-h-32 transition group-hover:-translate-y-0.5">
          <div class="flex items-start justify-between gap-2">
            <span class="flex size-10 items-center justify-center rounded-xl bg-current/15"><component :is="iconComponent(space.icon ?? 'familia')" :size="20" aria-hidden="true" /></span>
            <ArrowRight :size="16" aria-hidden="true" />
          </div>
          <div class="flex flex-col gap-1.5">
            <h2 class="truncate font-display text-lg font-semibold">{{ space.name }}</h2>
            <p class="text-sm opacity-80">{{ space.kind === 'ongoing' ? 'Mes a mes' : 'Viaje o evento' }} · {{ space.memberIds.length }} {{ space.memberIds.length === 1 ? 'miembro' : 'miembros' }}<template v-if="space.invitedEmails.length"> · {{ space.invitedEmails.length }} invitación(es) pendiente(s)</template></p>
          </div>
        </CardArt>
      </RouterLink>
    </section>

    <AppCard v-else-if="!spaces.isLoading">
      <EmptyState :icon="Users" title="Aún no tienes espacios" text="Crea uno, invita a quien comparta gastos contigo y apuntad lo que pagáis. Cuadra calcula quién debe a quién.">
        <AppButton :icon="Plus" @click="createOpen = true">Crear el primero</AppButton>
      </EmptyState>
    </AppCard>
  </template>

  <AppModal v-model="createOpen" title="Nuevo espacio">
    <form class="flex flex-col gap-4" novalidate @submit.prevent="create">
      <AppField v-model="name" label="Nombre" placeholder="Ej. Piso, Viaje a Roma, Pareja" :error="nameError" />
      <div class="flex flex-col gap-2">
        <span class="text-[13px] font-medium text-ink">¿Qué vais a compartir?</span>
        <Segmented v-model="kind" block label="¿Qué vais a compartir?" :options="KIND_OPTIONS" />
        <p class="text-xs text-muted">{{ kind === 'ongoing' ? 'Gastos que se repiten cada mes (alquiler, luz, súper). Verás abril, mayo, junio… por separado, quién debe a quién cada mes y un total general.' : 'Un viaje, una cena o un evento. Todos los gastos van a un único reparto, sin separar por meses.' }}</p>
      </div>
      <SkinPicker v-model="skin" set="space" label="Portada" />
      <IconPicker v-model="icon" />
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="createOpen = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="creating">Crear espacio</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, Mail, Plus, Users } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import CardArt from '../components/ui/CardArt.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import IconPicker from '../components/ui/IconPicker.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import PaymentNotices from '../components/PaymentNotices.vue';
import Segmented from '../components/ui/Segmented.vue';
import SkinPicker from '../components/ui/SkinPicker.vue';
import { useSpaceStore } from '../store/spaces';
import { useUserStore } from '../store/user';
import { useToast } from '../composables/useToast';
import { ART_SETS, artByKey } from '../lib/artSets';
import { iconComponent } from '../lib/icons';
import type { Space, SpaceKind } from '../types/Space';

const router = useRouter();
const spaces = useSpaceStore();
const userStore = useUserStore();
const toast = useToast();

onMounted(() => {
  if (!userStore.isGuestMode) spaces.refresh();
});

const createOpen = ref(false);
const name = ref('');
const nameError = ref('');
const creating = ref(false);
const skin = ref(ART_SETS.space[0].id);
const icon = ref('familia');
const kind = ref<SpaceKind>('ongoing');
const KIND_OPTIONS = [{ value: 'ongoing', label: 'Día a día (casa)' }, { value: 'project', label: 'Viaje o evento' }];

async function create() {
  nameError.value = name.value.trim() ? '' : 'Ponle un nombre.';
  if (nameError.value) return;

  creating.value = true;
  const space = await spaces.create(name.value.trim(), { skin: skin.value, icon: icon.value, kind: kind.value });
  creating.value = false;
  if (space) {
    createOpen.value = false;
    name.value = '';
    router.push(`/spaces/${space.id}`);
  }
}

async function accept(space: Space) {
  if (await spaces.accept(space)) toast.success(`Te has unido a ${space.name}`);
}

async function goToAuth() {
  await userStore.setGuestMode(false);
  router.push('/auth');
}

</script>
