<script setup lang="ts">
import type { BeyBlade } from "../types/beyblade";
import type { BeyStats } from "../composables/useMatch";

/**
 * Props
 */
interface Props {
  readonly title: string;
  readonly bey: BeyBlade | null;
  readonly stats: BeyStats;
}

defineProps<Props>();
</script>

<template>
  <div class="text-center">
    <template v-if="!bey">
      <span>{{ title }} has not been selected.</span>
    </template>
    <template v-else>
      <div class="fw-bold">{{ bey.name }}</div>
      <div>Weight: {{ bey.weight.toFixed(2) }}g</div>
      <div>Spin: {{ bey.spin.toUpperCase() }}</div>
      <hr />
      <div>Spin Finishes: {{ stats.so }}</div>
      <div>Burst Finishes: {{ stats.burst }}</div>
      <div>Over Finishes: {{ stats.ko }}</div>
      <div>Xtreme Finishes: {{ stats.x }}</div>
      <div>Draws: {{ stats.draws }}</div>
    </template>
  </div>
</template>

<style scoped>
hr {
  margin: 0.5rem 0;
}
</style>
