<template>
  <div :class="['splash', leaving && 'splash-leaving']" role="status" aria-live="polite" :aria-label="`${message.kicker} Cuadra. ${message.tagline}`">
    <div class="splash-glow" aria-hidden="true" />

    <div class="splash-content">
      <svg class="splash-logo" width="88" height="88" viewBox="0 0 32 32" aria-hidden="true">
        <rect class="splash-tile" width="32" height="32" rx="9" />
        <rect class="splash-stroke" pathLength="1" x="8" y="8" width="16" height="16" rx="3" fill="none" />
        <path class="splash-stroke splash-stroke-slash" pathLength="1" d="M8 20 20 8" fill="none" stroke-linecap="round" />
      </svg>

      <p class="splash-kicker">{{ message.kicker }}</p>

      <h1 class="splash-title" aria-label="Cuadra">
        <span v-for="(letter, i) in letters" :key="i" class="splash-letter" :style="{ '--i': i }" aria-hidden="true">{{ letter }}</span>
      </h1>

      <p class="splash-tagline">{{ message.tagline }}</p>
    </div>

    <div class="splash-bar" aria-hidden="true"><span :class="['splash-bar-fill', ready && 'is-ready']" /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = defineProps<{ ready: boolean; name?: string; audience?: 'pending' | 'user' | 'guest' | 'new' }>();
const emit = defineEmits<{ (e: 'leave'): void; (e: 'done'): void }>();

const letters = 'Cuadra'.split('');

const message = computed(() => {
  if (props.audience === 'user') {
    return { kicker: props.name ? `Hola de nuevo, ${props.name}` : 'Hola de nuevo', tagline: 'Preparando tus cuentas y movimientos.' };
  }
  if (props.audience === 'guest') return { kicker: 'Modo invitado', tagline: 'Tus datos se guardan solo en este navegador.' };
  return { kicker: 'Bienvenido a', tagline: 'Cuentas claras, solos o en equipo.' };
});
const leaving = ref(false);
const minElapsed = ref(false);
const timers: number[] = [];

const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const MIN_MS = reduced ? 1600 : 2600;
const LEAVE_MS = reduced ? 400 : 800;

function leave() {
  if (leaving.value || !minElapsed.value || !props.ready) return;
  leaving.value = true;
  emit('leave');
  timers.push(window.setTimeout(() => emit('done'), LEAVE_MS));
}

onMounted(() => {
  timers.push(window.setTimeout(() => {
    minElapsed.value = true;
    leave();
  }, MIN_MS));
});

watch(() => props.ready, leave);
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>

<style scoped>
.splash {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: var(--color-brand-deep);
  color: #fff;
}

/* La bienvenida se disuelve hacia el espectador mientras la app entra por debajo, sin telón ni cortes. */
.splash-leaving {
  pointer-events: none;
  animation: dissolve 0.8s cubic-bezier(0.65, 0, 0.35, 1) both;
}

.splash-leaving .splash-content {
  animation: content-out 0.8s cubic-bezier(0.65, 0, 0.35, 1) both;
}

.splash-glow {
  position: absolute;
  width: 70vmax;
  height: 70vmax;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--color-brand-mint) 32%, transparent), transparent 62%);
  opacity: 0;
  animation: glow 2.4s ease-out 0.1s both;
}

.splash-content {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 24px;
  text-align: center;
}

.splash-logo {
  margin-bottom: 14px;
  overflow: visible;
  animation: pop 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.splash-tile { fill: #fff; }
.splash-stroke {
  stroke: var(--color-brand-deep);
  stroke-width: 2.4;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: trace 0.7s cubic-bezier(0.65, 0, 0.35, 1) 0.55s forwards;
}
.splash-stroke-slash { animation-delay: 1s; }

.splash-kicker {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--color-brand-mint);
  animation: rise-in 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.9s both;
}

.splash-title {
  display: flex;
  overflow: hidden;
  padding: 0 4px 6px;
  font-family: var(--font-display);
  font-size: clamp(56px, 11vw, 96px);
  font-weight: 700;
  line-height: 1.05;
  letter-spacing: -0.02em;
}
.splash-letter {
  display: inline-block;
  animation: letter-in 0.8s cubic-bezier(0.22, 1, 0.36, 1) both;
  animation-delay: calc(1.05s + var(--i) * 70ms);
}

.splash-tagline {
  max-width: 320px;
  font-size: 16px;
  color: var(--color-brand-mist);
  animation: rise-in 0.8s cubic-bezier(0.22, 1, 0.36, 1) 1.7s both;
}

.splash-bar {
  position: absolute;
  bottom: 56px;
  left: 50%;
  width: min(220px, 50vw);
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, #fff 14%, transparent);
  transform: translateX(-50%);
  animation: fade-in 0.5s ease 0.4s both;
}
.splash-bar-fill {
  display: block;
  height: 100%;
  width: 100%;
  border-radius: inherit;
  background: var(--color-brand-mint);
  transform-origin: left;
  transform: scaleX(0);
  animation: load 2.4s cubic-bezier(0.22, 1, 0.36, 1) 0.4s forwards;
}
.splash-bar-fill.is-ready { animation-duration: 0.4s; }

@keyframes pop { from { opacity: 0; transform: scale(0.6) rotate(-8deg); } to { opacity: 1; transform: none; } }
@keyframes trace { to { stroke-dashoffset: 0; } }
@keyframes rise-in { from { opacity: 0; transform: translateY(14px); filter: blur(4px); } to { opacity: 1; transform: none; filter: blur(0); } }
@keyframes letter-in { from { opacity: 0; transform: translateY(105%) rotate(6deg); } to { opacity: 1; transform: none; } }
@keyframes glow { from { opacity: 0; transform: scale(0.7); } to { opacity: 1; transform: scale(1); } }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes load { to { transform: scaleX(1); } }
@keyframes dissolve { 0% { opacity: 1; } 55% { opacity: 1; } 100% { opacity: 0; } }
@keyframes content-out { to { opacity: 0; transform: scale(1.12); filter: blur(10px); } }

@media (prefers-reduced-motion: reduce) {
  .splash-logo, .splash-kicker, .splash-letter, .splash-tagline { animation-name: fade-in; animation-duration: 0.6s; }
  .splash-stroke { animation: none; stroke-dashoffset: 0; }
  .splash-glow { animation-name: fade-in; }
  .splash-leaving { animation: fade-out 0.4s ease both; }
  .splash-leaving .splash-content { animation: none; }
}

@keyframes fade-out { to { opacity: 0; } }
</style>
