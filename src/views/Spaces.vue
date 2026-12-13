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
        <AppCard class="flex h-full flex-col gap-4 transition group-hover:border-accent">
          <div class="flex items-center justify-between gap-2">
            <h2 class="truncate font-display text-lg font-semibold">{{ space.name }}</h2>
            <ArrowRight :size="16" class="text-muted group-hover:text-accent" aria-hidden="true" />
          </div>
          <div class="flex items-center gap-3">
            <div class="flex -space-x-2">
              <UserAvatar v-for="(member, id, index) in space.members" :key="id" :name="member.name" :size="32" :color-index="index" />
            </div>
            <span class="text-sm text-muted">{{ space.memberIds.length }} {{ space.memberIds.length === 1 ? 'miembro' : 'miembros' }}</span>
          </div>
          <Chip v-if="space.invitedEmails.length" tone="neutral">{{ space.invitedEmails.length }} invitación(es) pendiente(s)</Chip>
        </AppCard>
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
      <div class="flex justify-end gap-2.5">
        <AppButton variant="ghost" @click="createOpen = false">Cancelar</AppButton>
        <AppButton type="submit" :loading="creating">Crear espacio</AppButton>
      </div>
    </form>
  </AppModal>
</template>

<script setup lang="ts">
import { useOpenFromQuery } from '../composables/useOpenFromQuery';
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { ArrowRight, Mail, Plus, Users } from '@lucide/vue';
import AppButton from '../components/ui/AppButton.vue';
import AppCard from '../components/ui/AppCard.vue';
import AppField from '../components/ui/AppField.vue';
import AppModal from '../components/ui/AppModal.vue';
import Chip from '../components/ui/Chip.vue';
import EmptyState from '../components/ui/EmptyState.vue';
import PageHeader from '../components/ui/PageHeader.vue';
import UserAvatar from '../components/ui/Avatar.vue';
import { useSpaceStore } from '../store/spaces';
import { useUserStore } from '../store/user';
import { useToast } from '../composables/useToast';
import type { Space } from '../types/Space';

const router = useRouter();
const spaces = useSpaceStore();
const userStore = useUserStore();
const toast = useToast();

const createOpen = ref(false);
const name = ref('');
const nameError = ref('');
const creating = ref(false);

async function create() {
  nameError.value = name.value.trim() ? '' : 'Ponle un nombre.';
  if (nameError.value) return;

  creating.value = true;
  const space = await spaces.create(name.value.trim());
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

useOpenFromQuery(() => (createOpen.value = true));
</script>
