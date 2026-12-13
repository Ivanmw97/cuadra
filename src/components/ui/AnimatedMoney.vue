<template>{{ prefix }}{{ formatMoney(shown) }}</template>

<script setup lang="ts">
import { useCountUp } from '../../composables/useCountUp';
import { formatMoney } from '../../lib/money';

const props = withDefaults(defineProps<{ cents: number; prefix?: string }>(), { prefix: '' });
const shown = useCountUp(() => props.cents);
</script>
