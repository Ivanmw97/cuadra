<template>
  <button
    type="button"
    class="relative flex size-11 items-center justify-center rounded-xl text-muted hover:bg-hover hover:text-ink"
    :aria-label="count ? `Notificaciones, ${count} sin leer` : 'Notificaciones'"
    @click="openPanel"
  >
    <Bell :size="20" aria-hidden="true" />
    <span v-if="count" class="absolute right-1 top-1 flex min-w-4.5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold leading-4.5 text-on-accent">{{ count > 9 ? '9+' : count }}</span>
  </button>

  <AppModal v-model="open" title="Notificaciones">
    <div class="flex flex-col gap-5">
      <section v-if="payments.length || invites.length" class="flex flex-col gap-3">
        <h3 class="text-[13px] font-semibold uppercase tracking-wide text-muted">Necesitan tu respuesta</h3>
        <PaymentNotices />
        <div v-for="space in invites" :key="space.id" class="flex flex-col gap-3 rounded-xl border border-line p-3.5">
          <p class="flex items-start gap-2.5 text-sm"><Users :size="18" class="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><span>Te han invitado al espacio <strong>{{ space.name }}</strong>.</span></p>
          <div class="flex justify-end gap-2">
            <AppButton variant="ghost" @click="spaces.decline(space)">Rechazar</AppButton>
            <AppButton @click="spaces.accept(space)">Unirme</AppButton>
          </div>
        </div>
      </section>

      <section v-if="info.length" class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-[13px] font-semibold uppercase tracking-wide text-muted">Avisos</h3>
          <button v-if="unreadInfo.length" type="button" class="min-h-9 text-[13px] font-medium text-accent hover:underline" @click="markAllRead">Marcar como leídos</button>
        </div>
        <ul class="flex flex-col gap-2">
          <li v-for="item in info" :key="item.id">
            <button type="button" :class="['flex w-full items-start gap-3 rounded-xl border border-line p-3.5 text-left hover:bg-hover', isRead(item.id) ? 'opacity-60' : '']" @click="go(item.to)">
              <span :class="['mt-1.5 size-2 shrink-0 rounded-full', item.tone === 'bad' ? 'bg-neg' : item.tone === 'warn' ? 'bg-warn' : 'bg-muted']" aria-hidden="true" />
              <span class="flex min-w-0 flex-1 flex-col">
                <span class="text-sm font-medium">{{ item.title }}</span>
                <span class="text-xs text-muted">{{ item.detail }}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <p v-if="!payments.length && !invites.length && !info.length" class="py-6 text-center text-sm text-muted">Todo al día. No tienes nada pendiente.</p>
    </div>
  </AppModal>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { Bell, Users } from '@lucide/vue';
import AppButton from '@/shared/ui/AppButton.vue';
import AppModal from '@/shared/ui/AppModal.vue';
import PaymentNotices from './PaymentNotices.vue';
import { useNotifications } from '../composables/useNotifications';
import { useSpaceStore } from '../../store/spaces';
import { useUserStore } from '@/shared/session/user';

const router = useRouter();
const spaces = useSpaceStore();
const userStore = useUserStore();
const { payments, invites, info, unreadInfo, count, markAllRead, isRead } = useNotifications();

const open = ref(false);

function openPanel() {
  open.value = true;
  if (!userStore.isGuestMode) spaces.refresh();
}

function go(to: string) {
  open.value = false;
  router.push(to);
}
</script>
