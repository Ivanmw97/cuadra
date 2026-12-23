<template>
  <section class="showcase relative flex flex-col justify-center gap-8 overflow-hidden bg-brand-deep px-8 py-10 text-white max-lg:hidden xl:px-14">
    <div class="showcase-glow" aria-hidden="true" />
    <div class="showcase-grid" aria-hidden="true" />

    <div class="relative flex shrink-0 items-center gap-3">
      <BrandLogo :size="36" inverted />
      <span class="font-display text-2xl font-bold leading-none">Cuadra</span>
    </div>

    <div class="relative flex shrink-0 flex-col gap-3">
      <h1 class="max-w-115 font-display text-[40px] font-bold leading-[1.08] tracking-tight xl:text-[44px]">Cuentas claras, solos o en equipo.</h1>
      <p class="max-w-100 text-base text-brand-mist/85">Tu dinero, tus tarjetas y los gastos compartidos en un solo sitio.</p>
    </div>

    <div class="showcase-preview relative h-60 max-w-120 shrink-0" aria-hidden="true">
      <div class="glass absolute left-0 top-0 w-72 p-5">
        <p class="text-xs font-medium text-brand-mist/80">Saldo disponible</p>
        <p class="mt-1 font-display text-[28px] font-semibold leading-none tabular-nums">1.845,21 €</p>
        <svg viewBox="0 0 240 64" class="mt-3 h-16 w-full" preserveAspectRatio="none">
          <defs>
            <linearGradient id="showcase-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#8be0bc" stop-opacity="0.28" />
              <stop offset="1" stop-color="#8be0bc" stop-opacity="0" />
            </linearGradient>
          </defs>
          <path class="showcase-area" d="M0 52 C24 52 28 14 56 14 S100 22 128 24 S176 30 196 40 S224 40 240 38 V64 H0 Z" fill="url(#showcase-fill)" />
          <path class="showcase-line" pathLength="1" d="M0 52 C24 52 28 14 56 14 S100 22 128 24 S176 30 196 40 S224 40 240 38" fill="none" stroke="#8be0bc" stroke-width="2.4" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        </svg>
      </div>

      <div class="glass float absolute right-0 top-8 w-56 p-4">
        <div class="flex items-center justify-between text-xs">
          <span class="font-medium text-brand-mist/85">Presupuesto de comida</span>
          <span class="font-semibold text-brand-mint">84 %</span>
        </div>
        <div class="mt-2.5 h-1 overflow-hidden rounded-full bg-white/15"><div class="showcase-bar h-full w-[84%] rounded-full bg-brand-mint" /></div>
        <p class="mt-2 text-[11px] text-brand-mist/70">Te quedan 48 € este mes</p>
      </div>

      <div class="glass float-slow absolute bottom-0 left-16 flex w-64 items-center gap-3 p-3.5">
        <span class="flex -space-x-2">
          <span class="flex size-7 items-center justify-center rounded-full border-2 border-brand-deep bg-brand-mint text-[11px] font-bold text-brand-deep">M</span>
          <span class="flex size-7 items-center justify-center rounded-full border-2 border-brand-deep bg-white text-[11px] font-bold text-brand-deep">I</span>
        </span>
        <span class="min-w-0 text-xs leading-tight"><span class="block font-semibold">Piso compartido</span><span class="text-brand-mist/75">Saldos al día, sin cuentas pendientes</span></span>
      </div>
    </div>

    <ul class="relative flex shrink-0 flex-col gap-2.5 text-[15px] text-brand-mist">
      <li v-for="point in points" :key="point" class="flex items-center gap-3">
        <Check :size="16" class="shrink-0 text-brand-mint" aria-hidden="true" />
        {{ point }}
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { Check } from '@lucide/vue';
import BrandLogo from '@/shared/ui/BrandLogo.vue';

defineProps<{ points: string[] }>();
</script>

<style scoped>
.showcase-glow {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 15% 20%, #0f6b4f 0%, transparent 55%),
    radial-gradient(circle at 90% 85%, color-mix(in srgb, var(--color-brand-mint) 22%, transparent) 0%, transparent 45%);
}

.showcase-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgb(139 224 188 / 0.07) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(139 224 188 / 0.07) 1px, transparent 1px);
  background-size: 32px 32px;
  mask-image: radial-gradient(ellipse at center, #000 35%, transparent 80%);
}

.glass {
  border-radius: 18px;
  border: 1px solid rgb(139 224 188 / 0.2);
  background: rgb(255 255 255 / 0.07);
  backdrop-filter: blur(10px);
  box-shadow: 0 18px 40px -16px rgb(0 0 0 / 0.45);
}

.showcase-line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 1.4s cubic-bezier(0.65, 0, 0.35, 1) 0.4s forwards; }
.showcase-area { opacity: 0; animation: fade 0.8s ease 1.2s forwards; }
.showcase-bar { transform-origin: left; animation: grow 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.7s both; }
.float { animation: float 6s ease-in-out infinite; }
.float-slow { animation: float 8s ease-in-out -2s infinite; }

@keyframes draw { to { stroke-dashoffset: 0; } }
@keyframes fade { to { opacity: 1; } }
@keyframes grow { from { transform: scaleX(0); } }
@keyframes float { 50% { transform: translateY(-5px); } }

@media (max-height: 800px) {
  .showcase-preview { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .showcase-line { animation: none; stroke-dashoffset: 0; }
  .showcase-area { animation: none; opacity: 1; }
  .showcase-bar, .float, .float-slow { animation: none; }
}
</style>
