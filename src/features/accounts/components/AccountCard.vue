<template>
  <button
    type="button"
    :class="['account-card group relative flex min-h-44 w-full flex-col justify-between overflow-hidden rounded-2xl p-5 text-left text-white shadow-lg outline-offset-4', account.archived ? 'opacity-60 saturate-50' : '']"
    :style="{ background: gradient, transform, transition: leaving ? 'transform 0.4s ease' : 'transform 0.08s linear' }"
    @pointermove="onMove"
    @pointerleave="onLeave"
  >
    <span class="pointer-events-none absolute -right-10 -top-12 size-44 rounded-full bg-white/10" aria-hidden="true" />
    <span class="pointer-events-none absolute -bottom-16 -left-8 size-40 rounded-full bg-black/10" aria-hidden="true" />
    <span class="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" :style="{ background: shine }" aria-hidden="true" />

    <span class="relative flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur-sm" aria-hidden="true">
        <component :is="iconComponent(account.icon ?? defaultIcon)" :size="20" />
      </span>
      <span class="flex min-w-0 flex-1 flex-col">
        <span class="truncate font-display text-base font-semibold">{{ account.name }}</span>
        <span class="truncate text-xs text-white/80">{{ account.bank ? `${account.bank} · ` : '' }}{{ kindLabel(account.kind) }}</span>
      </span>
      <span v-if="account.main" class="rounded-full bg-white/25 px-2.5 py-1 text-[11px] font-semibold">Principal</span>
      <span v-else-if="account.archived" class="rounded-full bg-black/25 px-2.5 py-1 text-[11px] font-semibold">Archivada</span>
    </span>

    <span class="relative flex flex-col gap-0.5">
      <span class="text-xs text-white/75">Saldo</span>
      <span class="font-display text-[28px] font-bold leading-none tabular-nums">{{ formatMoney(balance) }}</span>
    </span>
  </button>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { bankGradient } from '../lib/bankThemes';
import { kindLabel } from '@/shared/lib/accounts';
import { iconComponent } from '@/shared/lib/icons';
import { formatMoney } from '@/shared/lib/money';
import type { Account } from '@/shared/types/Account';

const props = defineProps<{ account: Account; balance: number }>();

const gradient = computed(() => bankGradient(props.account.bank, props.account.color));
const defaultIcon = computed(() => (props.account.kind === 'cash' ? 'dinero' : props.account.kind === 'savings' ? 'hucha' : 'banco'));

const tilt = ref({ x: 0, y: 0 });
const light = ref({ x: 50, y: 0 });
const leaving = ref(false);
const reduced = () => document.documentElement.classList.contains('reduce-motion') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const transform = computed(() => `perspective(700px) rotateX(${tilt.value.y}deg) rotateY(${tilt.value.x}deg)`);
const shine = computed(() => `radial-gradient(circle at ${light.value.x}% ${light.value.y}%, rgba(255,255,255,0.28), transparent 55%)`);

function onMove(event: PointerEvent) {
  if (reduced() || event.pointerType === 'touch') return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  const px = (event.clientX - rect.left) / rect.width;
  const py = (event.clientY - rect.top) / rect.height;
  leaving.value = false;
  tilt.value = { x: (px - 0.5) * 10, y: (0.5 - py) * 8 };
  light.value = { x: px * 100, y: py * 100 };
}

function onLeave() {
  leaving.value = true;
  tilt.value = { x: 0, y: 0 };
}
</script>
