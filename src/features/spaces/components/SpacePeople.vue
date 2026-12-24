<template>
  <div class="flex flex-col gap-3">
    <div class="overflow-x-auto">
      <table class="w-full border-collapse text-sm max-sm:block sm:min-w-96">
        <thead class="max-sm:sr-only">
          <tr class="text-left text-xs font-semibold uppercase tracking-wide text-muted">
            <th scope="col" class="pb-2 pr-3">Persona</th>
            <th scope="col" class="pb-2 px-3 text-right">Ha puesto</th>
            <th scope="col" class="pb-2 px-3 text-right">Le corresponde</th>
            <th scope="col" class="pb-2 pl-3 text-right">Por pagar</th>
          </tr>
        </thead>
        <tbody class="max-sm:block">
          <tr v-for="(row, index) in rows" :key="row.id" class="border-t border-line max-sm:flex max-sm:flex-col max-sm:gap-1 max-sm:py-3">
            <td class="py-2.5 pr-3 max-sm:p-0"><span class="flex items-center gap-2"><UserAvatar :name="nameOf(row.id)" :size="24" :color-index="index" />{{ nameOf(row.id) }}</span></td>
            <td data-label="Ha puesto" class="px-3 py-2.5 text-right tabular-nums max-sm:flex max-sm:items-center max-sm:justify-between max-sm:p-0 max-sm:before:text-xs max-sm:before:font-normal max-sm:before:uppercase max-sm:before:tracking-wide max-sm:before:text-muted max-sm:before:content-[attr(data-label)]">{{ formatMoney(row.paidCents) }}</td>
            <td data-label="Le corresponde" class="px-3 py-2.5 text-right tabular-nums max-sm:flex max-sm:items-center max-sm:justify-between max-sm:p-0 max-sm:before:text-xs max-sm:before:font-normal max-sm:before:uppercase max-sm:before:tracking-wide max-sm:before:text-muted max-sm:before:content-[attr(data-label)]">{{ formatMoney(row.shareCents) }}</td>
            <td data-label="Por pagar" :class="['py-2.5 pl-3 text-right font-semibold tabular-nums max-sm:flex max-sm:items-center max-sm:justify-between max-sm:p-0 max-sm:before:text-xs max-sm:before:font-normal max-sm:before:uppercase max-sm:before:tracking-wide max-sm:before:text-muted max-sm:before:content-[attr(data-label)]', row.balanceCents > 0 ? 'text-accent' : row.balanceCents < 0 ? 'text-neg' : 'text-muted']">{{ row.balanceCents > 0 ? '+' : '' }}{{ formatMoney(row.balanceCents) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-xs text-muted">«Por pagar» solo cuenta los gastos que siguen pendientes: en positivo, dinero que le deben; en negativo, dinero que debe.</p>

    <ul v-if="transfers.length" class="flex flex-col gap-2.5 border-t border-line pt-3">
      <li v-for="t in transfers" :key="`${t.from}-${t.to}`" class="flex flex-wrap items-center gap-2 text-sm">
        <UserAvatar :name="nameOf(t.from)" :size="28" />
        <strong>{{ nameOf(t.from) }}</strong>
        <ArrowRight :size="14" class="text-muted" aria-hidden="true" />
        <UserAvatar :name="nameOf(t.to)" :size="28" />
        <strong>{{ nameOf(t.to) }}</strong>
        <span class="ml-auto font-semibold tabular-nums">{{ formatMoney(t.cents) }}</span>
      </li>
    </ul>
    <p v-else class="border-t border-line pt-3 text-sm text-muted">{{ empty }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ArrowRight } from '@lucide/vue';
import UserAvatar from '@/shared/ui/Avatar.vue';
import { formatMoney } from '@/shared/lib/money';
import type { PersonRow } from '../lib/spaceMonths';
import type { Transfer } from '../lib/split';
import type { Space } from '../types/Space';

const props = withDefaults(defineProps<{ space: Space; rows: PersonRow[]; transfers: Transfer[]; empty?: string }>(), { empty: 'Estáis a mano. No hay nada pendiente de cobrar o pagar.' });
const nameOf = computed(() => (id: string) => props.space.members[id]?.name ?? 'Miembro');
</script>
