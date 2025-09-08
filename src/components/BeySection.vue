<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { BeyBlade as BeyBladeClass } from "../types/beyblade";
import { BeyBlade as BeyBladeCtor } from "../types/beyblade";
import { bitChips, blades, assistBlades, rachets, bits } from "../types/parts";

/**
 * Props
 */
interface Props {
  readonly label: string;
  readonly index: number;
}
defineProps<Props>();

/**
 * Emits
 */
const emit = defineEmits<{
  (e: "update:bey", value: BeyBladeClass | null): void;
}>();

/**
 * Reactive selections (use -1 to represent random)
 */
const selectedBitChip = ref<number>(-1);
const selectedBlade = ref<number>(-1);
const selectedAssist = ref<number>(-1);
const selectedRachet = ref<number>(-1);
const selectedBit = ref<number>(-1);

const isCX = computed<boolean>(() => {
  if (selectedBlade.value < 0) return false;
  return blades[selectedBlade.value]?.system === "CX";
});

const selectedBitItem = computed(() => (selectedBit.value >= 0 ? bits[selectedBit.value] : null));
const isRatchetBit = computed<boolean>(() => selectedBitItem.value?.type === "ratchetBit");

const disableRatchet = computed<boolean>(() => isRatchetBit.value);
const showCxFields = computed<boolean>(() => isCX.value);

function pickRandom<T>(arr: readonly T[]): number {
  if (!arr.length) return -1;
  return Math.floor(Math.random() * arr.length);
}

function toIndexOrRandom(choice: number, arrLength: number): number {
  return choice >= 0 && choice < arrLength ? choice : pickRandom(Array.from({ length: arrLength }));
}

function generateBey(): void {
  const bladeIdx = toIndexOrRandom(selectedBlade.value, blades.length);
  const bitIdx = toIndexOrRandom(selectedBit.value, bits.length);
  const rachetIdx = isRatchetBit.value ? -1 : toIndexOrRandom(selectedRachet.value, rachets.length);
  const system = blades[bladeIdx]?.system;
  const cx = system === "CX";
  const bitChipIdx = cx ? toIndexOrRandom(selectedBitChip.value, bitChips.length) : -1;
  const assistIdx = cx ? toIndexOrRandom(selectedAssist.value, assistBlades.length) : -1;
  const bey = new BeyBladeCtor(bitChipIdx, bladeIdx, assistIdx, rachetIdx, bitIdx);
  emit("update:bey", bey);
}

// Keep UI constraints in sync
watch(selectedBit, () => {
  if (isRatchetBit.value) selectedRachet.value = -1;
});
</script>

<template>
  <div class="row">
    <div class="col-md-9">
      <div class="row">
        <div class="col-sm-4">
          <select
            v-model.number="selectedBitChip"
            class="select-basic form-select"
            :disabled="!showCxFields"
          >
            <option :value="-1">Random Lock Chip</option>
            <option v-for="(bc, i) in bitChips" :key="`bc-${i}`" :value="i">{{ bc.name }}</option>
          </select>
        </div>
        <div class="col-sm-4">
          <select v-model.number="selectedBlade" class="select-basic form-select">
            <option :value="-1">Random Blade</option>
            <option v-for="(b, i) in blades" :key="`bl-${i}`" :value="i">{{ b.name }}</option>
          </select>
        </div>
        <div class="col-sm-4">
          <select
            v-model.number="selectedAssist"
            class="select-basic form-select"
            :disabled="!showCxFields"
          >
            <option :value="-1">Random Assist Blade</option>
            <option v-for="(ab, i) in assistBlades" :key="`ab-${i}`" :value="i">
              {{ ab.name }}
            </option>
          </select>
        </div>

        <div class="col-1" />
        <div class="col-sm-4">
          <select
            v-model.number="selectedRachet"
            class="select-basic form-select"
            :disabled="disableRatchet"
          >
            <option :value="-1">Random Ratchet</option>
            <option v-for="(r, i) in rachets" :key="`ra-${i}`" :value="i">{{ r.name }}</option>
          </select>
        </div>
        <div class="col-2" />
        <div class="col-sm-4">
          <select v-model.number="selectedBit" class="select-basic form-select">
            <option :value="-1">Random Bit</option>
            <option v-for="(bt, i) in bits" :key="`bt-${i}`" :value="i">{{ bt.name }}</option>
          </select>
        </div>
        <div class="col-1" />
      </div>
      <div class="row">
        <div class="d-grid gap-2 col-md-4 mx-auto">
          <button class="btn btn-primary" @click="generateBey">Choose {{ label }}</button>
        </div>
      </div>
      <br />
    </div>

    <div class="col-md-3">
      <div class="row">
        <div class="col border text-center">
          <slot name="stats" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.btn {
  white-space: nowrap;
}
/* styling for drop downs used in this section */
.select-basic {
  padding: 3px;
  margin: 3px;
}
</style>
