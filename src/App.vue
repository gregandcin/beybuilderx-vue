<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useMatch, type FinishType } from "./composables/useMatch";
import StatsPanel from "./components/StatsPanel.vue";
import BeySection from "./components/BeySection.vue";
import { useTheme } from "./composables/useTheme";
import type { ThemeName } from "./composables/useTheme";
import { usePouch, type BeyDoc, type PartSelection, type PartMatchupRow } from "./composables/usePouch";
import { bitChips, blades, assistBlades, rachets, bits } from "./types/parts";

// ===== Parts Records (Vue port) =====
const sel1 = ref<PartSelection>({ bitChip: -1, blade: -1, assist: -1, rachet: -1, bit: -1 });
const sel2 = ref<PartSelection>({ bitChip: -1, blade: -1, assist: -1, rachet: -1, bit: -1 });

const { state, setBey, record, clear } = useMatch();
const { theme, setTheme } = useTheme();
const { listBeys, getBeyDoc, updateBeyStats, clearAll, getPartMatchups } = usePouch();
const themeModel = computed({
  get: () => theme.value,
  set: (v: ThemeName) => setTheme(v),
});

function choseWinner(which: 0 | 1 | 2, finish: FinishType): void {
  if (finish === "draw") {
    record(1, "draw");
    return;
  }
  if (which === 0) return;
  record(which as 1 | 2, finish);
}

function undo(): void {
  // Basic undo not implemented yet; clear as a placeholder
  clear();
}

const record1 = computed<number>(
  () => state.stats1.so + state.stats1.burst + state.stats1.ko + state.stats1.x,
);
const record2 = computed<number>(
  () => state.stats2.so + state.stats2.burst + state.stats2.ko + state.stats2.x,
);
const totalRounds = computed<number>(() => record1.value + record2.value + state.stats1.draws);
const points1 = computed<number>(
  () => state.stats1.so + 2 * (state.stats1.burst + state.stats1.ko + state.stats1.x),
);
const points2 = computed<number>(
  () => state.stats2.so + 2 * (state.stats2.burst + state.stats2.ko + state.stats2.x),
);

// ===== Database (Bey list and details) =====
const beys = ref<readonly BeyDoc[]>([]);
const selectedBeyId = ref<string>("");
const selectedBey = ref<BeyDoc | null>(null);

async function refreshBeys(): Promise<void> {
  beys.value = await listBeys();
  if (beys.value.length > 0) {
    if (!selectedBeyId.value) selectedBeyId.value = beys.value[0]._id;
    selectedBey.value = await getBeyDoc(selectedBeyId.value);
  } else {
    selectedBeyId.value = "";
    selectedBey.value = null;
  }
}

watch(selectedBeyId, async (id) => {
  if (!id) {
    selectedBey.value = null;
    return;
  }
  selectedBey.value = await getBeyDoc(id);
});

onMounted(async () => {
  await refreshBeys();
});

function round(n: number, p: number): number {
  return Number(n.toFixed(p));
}

// When either Bey in the current matchup changes, ensure DB list is fresh
watch(
  () => [state.bey1?.id, state.bey2?.id] as const,
  async () => {
    await refreshBeys();
  },
);

const dbName = computed<string>(() => selectedBey.value?.build.name ?? "");
const dbWeight = computed<string>(() =>
  selectedBey.value ? `Weight: ${round(selectedBey.value.build.weight, 2)} grams` : "",
);
const dbStats = computed<string>(() => (selectedBey.value ? "" : ""));
const dbWinPercent = computed<string>(() => {
  const b = selectedBey.value?.build;
  if (!b) return "";
  const wins = b.winsSO + b.winsBst + b.winsKO + b.winsX;
  const losses = b.loseSO + b.loseBst + b.loseKO + b.loseX;
  const total = wins + losses + b.draws;
  if (total === 0) return "Win %: 0%";
  return `Win %: ${round((wins / total) * 100, 2)}%`;
});
const dbPPW = computed<string>(() => {
  const b = selectedBey.value?.build;
  if (!b) return "";
  const wins = b.winsSO + b.winsBst + b.winsKO + b.winsX;
  if (wins === 0) return "Points Per Win: 0";
  const points = b.winsSO + 2 * (b.winsBst + b.winsKO + b.winsX);
  return `Points Per Win: ${round(points / wins, 2)}`;
});
const dbPPL = computed<string>(() => {
  const b = selectedBey.value?.build;
  if (!b) return "";
  const losses = b.loseSO + b.loseBst + b.loseKO + b.loseX;
  if (losses === 0) return "Points Per Loss: 0";
  const points = b.loseSO + 2 * (b.loseBst + b.loseKO + b.loseX);
  return `Points Per Loss: ${round(points / losses, 2)}`;
});
const dbPointDif = computed<string>(() => {
  const b = selectedBey.value?.build;
  if (!b) return "";
  const winPts = b.winsSO + 2 * (b.winsBst + b.winsKO + b.winsX);
  const lossPts = b.loseSO + 2 * (b.loseBst + b.loseKO + b.loseX);
  return `Point Differential: ${winPts - lossPts}`;
});
const dbSO = computed<string>(() =>
  selectedBey.value
    ? `Spin Win/Loss: ${selectedBey.value.build.winsSO} / ${selectedBey.value.build.loseSO}`
    : "",
);
const dbBst = computed<string>(() =>
  selectedBey.value
    ? `Burst Win/Loss: ${selectedBey.value.build.winsBst} / ${selectedBey.value.build.loseBst}`
    : "",
);
const dbKO = computed<string>(() =>
  selectedBey.value
    ? `Over Win/Loss: ${selectedBey.value.build.winsKO} / ${selectedBey.value.build.loseKO}`
    : "",
);
const dbX = computed<string>(() =>
  selectedBey.value
    ? `Xtreme Win/Loss: ${selectedBey.value.build.winsX} / ${selectedBey.value.build.loseX}`
    : "",
);
const dbDraw = computed<string>(() =>
  selectedBey.value ? `Draws: ${selectedBey.value.build.draws}` : "",
);

// ===== Parts Records state/actions =====
const partRows = ref<readonly PartMatchupRow[]>([]);
const totals = ref({ wins: 0, losses: 0, draws: 0, pointsFor: 0, pointsAgainst: 0 });
const partsLoading = ref<boolean>(false);

function normalizePartIndex(v: number | undefined | null): number | null {
  if (v === undefined || v === null) return null;
  return v < 0 ? null : v;
}

async function showPartStats(): Promise<void> {
  partsLoading.value = true;
  try {
    const selected = {
      bitChip: normalizePartIndex(sel1.value.bitChip as number | undefined),
      blade: normalizePartIndex(sel1.value.blade as number | undefined),
      assist: normalizePartIndex(sel1.value.assist as number | undefined),
      rachet: normalizePartIndex(sel1.value.rachet as number | undefined),
      bit: normalizePartIndex(sel1.value.bit as number | undefined),
    };
    const opposing = {
      bitChip: normalizePartIndex(sel2.value.bitChip as number | undefined),
      blade: normalizePartIndex(sel2.value.blade as number | undefined),
      assist: normalizePartIndex(sel2.value.assist as number | undefined),
      rachet: normalizePartIndex(sel2.value.rachet as number | undefined),
      bit: normalizePartIndex(sel2.value.bit as number | undefined),
    };
    const res = await getPartMatchups(selected, opposing);
    partRows.value = res.rows;
    totals.value = res.totals;
  } finally {
    partsLoading.value = false;
  }
}

async function onClearDatabase(): Promise<void> {
  await clearAll();
  await refreshBeys();
}

// Edit Bey modal model and apply
const edit = ref({
  wko: "",
  lko: "",
  wso: "",
  lso: "",
  wbst: "",
  lbst: "",
  wx: "",
  lx: "",
  dr: "",
});
async function applyEditBey(): Promise<void> {
  const id = selectedBeyId.value;
  if (!id) return;
  const toNumber = (v: string): number | undefined => (v === "" ? undefined : Number(v));
  await updateBeyStats(id, {
    winsKO: toNumber(edit.value.wko),
    loseKO: toNumber(edit.value.lko),
    winsSO: toNumber(edit.value.wso),
    loseSO: toNumber(edit.value.lso),
    winsBst: toNumber(edit.value.wbst),
    loseBst: toNumber(edit.value.lbst),
    winsX: toNumber(edit.value.wx),
    loseX: toNumber(edit.value.lx),
    draws: toNumber(edit.value.dr),
  });
  edit.value = { wko: "", lko: "", wso: "", lso: "", wbst: "", lbst: "", wx: "", lx: "", dr: "" };
  await refreshBeys();
}
</script>

<template>
  <!--Header space-->
  <div class="container-fluid text-md-start text-center header">
    <h1>BeyBuilder X v1.4</h1>
    <h3>for Beyblade X</h3>
  </div>


  <!-- Parts Records (Vue version) -->
  <div
    class="modal fade"
    id="partsRecords"
    tabindex="-1"
    aria-labelledby="partsSelction"
    aria-hidden="true"
  >
    <div class="modal-dialog modal-xl">
      <div class="modal-content">
        <div class="modal-header modal-header--sticky">
          <h5 class="modal-title" id="partsSelction">Parts Records</h5>
          <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body">
          <div class="row">
            <div class="col-md-6 border">
              <p>Pick which combination of parts you'd like to check. You do not need to choose a full build.</p>
              <div class="mb-2">
                <select v-model.number="sel1.bitChip" class="select-basic form-select">
                  <option :value="-1">Any Lock Chip</option>
                  <option v-for="(bc, i) in bitChips" :key="`r1-bc-${i}`" :value="i">{{ bc.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel1.blade" class="select-basic form-select">
                  <option :value="-1">Any Blade</option>
                  <option v-for="(b, i) in blades" :key="`r1-bl-${i}`" :value="i">{{ b.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel1.assist" class="select-basic form-select">
                  <option :value="-1">Any Assist Blade</option>
                  <option v-for="(ab, i) in assistBlades" :key="`r1-ab-${i}`" :value="i">{{ ab.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel1.rachet" class="select-basic form-select">
                  <option :value="-1">Any Ratchet</option>
                  <option v-for="(r, i) in rachets" :key="`r1-ra-${i}`" :value="i">{{ r.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel1.bit" class="select-basic form-select">
                  <option :value="-1">Any Bit</option>
                  <option v-for="(bt, i) in bits" :key="`r1-bt-${i}`" :value="i">{{ bt.name }}</option>
                </select>
              </div>
            </div>
            <div class="col-md-6 border">
              <p>Pick which part(s) to check the records against. At least one part must be selected.</p>
              <div class="mb-2">
                <select v-model.number="sel2.bitChip" class="select-basic form-select">
                  <option :value="-1">Any Lock Chip</option>
                  <option v-for="(bc, i) in bitChips" :key="`r2-bc-${i}`" :value="i">{{ bc.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel2.blade" class="select-basic form-select">
                  <option :value="-1">Any Blade</option>
                  <option v-for="(b, i) in blades" :key="`r2-bl-${i}`" :value="i">{{ b.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel2.assist" class="select-basic form-select">
                  <option :value="-1">Any Assist Blade</option>
                  <option v-for="(ab, i) in assistBlades" :key="`r2-ab-${i}`" :value="i">{{ ab.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel2.rachet" class="select-basic form-select">
                  <option :value="-1">Any Ratchet</option>
                  <option v-for="(r, i) in rachets" :key="`r2-ra-${i}`" :value="i">{{ r.name }}</option>
                </select>
              </div>
              <div class="mb-2">
                <select v-model.number="sel2.bit" class="select-basic form-select">
                  <option :value="-1">Any Bit</option>
                  <option v-for="(bt, i) in bits" :key="`r2-bt-${i}`" :value="i">{{ bt.name }}</option>
                </select>
              </div>
            </div>
          </div>

          <div class="row mt-2">
            <div class="col-md-12 border" id="matchupHolder">
              <button class="btn btn-primary" @click="showPartStats" :disabled="partsLoading">
                {{ partsLoading ? 'Loading…' : 'Show Part Stats' }}
              </button>
              <br />
              <table class="wide" v-if="partRows.length">
                <tbody>
                  <tr>
                    <th class="text-center" colspan="12">Totals</th>
                  </tr>
                  <tr>
                    <th class="text-center" colspan="3">Win %</th>
                    <th class="text-center" colspan="3">Points Per Win</th>
                    <th class="text-center" colspan="3">Points Per Loss</th>
                    <th class="text-center" colspan="3">Avg Points Per Round</th>
                  </tr>
                  <tr>
                    <td class="text-center" colspan="3">
                      {{ (totals.wins + totals.losses + totals.draws) === 0 ? '0%' : ((totals.wins / (totals.wins + totals.losses + totals.draws)) * 100).toFixed(2) + '%' }}
                    </td>
                    <td class="text-center" colspan="3">
                      {{ totals.wins === 0 ? '0' : (totals.pointsFor / totals.wins).toFixed(2) }}
                    </td>
                    <td class="text-center" colspan="3">
                      {{ totals.losses === 0 ? '0' : (totals.pointsAgainst / totals.losses).toFixed(2) }}
                    </td>
                    <td class="text-center" colspan="3">
                      {{ (totals.wins + totals.losses + totals.draws) === 0 ? '0' : ((totals.pointsFor + totals.pointsAgainst) / (totals.wins + totals.losses + totals.draws)).toFixed(2) }}
                    </td>
                  </tr>
                </tbody>
              </table>
              <br />
              <table class="wide text-center" v-if="partRows.length">
                <thead>
                  <tr>
                    <th class="d-none d-lg-table-cell">Selected Bey</th>
                    <th class="d-none d-lg-table-cell">Opposing Bey</th>
                    <th class="d-table-cell">Over W/L</th>
                    <th class="d-table-cell">Spin W/L</th>
                    <th class="d-table-cell">Burst W/L</th>
                    <th class="d-table-cell">Extreme W/L</th>
                    <th class="d-table-cell">Draw</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, idx) in partRows" :key="idx">
                    <td class="d-none d-lg-table-cell">{{ row.selectedName }}</td>
                    <td class="d-none d-lg-table-cell">{{ row.opposingName }}</td>
                    <td class="d-table-cell">{{ row.wko }} / {{ row.lko }}</td>
                    <td class="d-table-cell">{{ row.wso }} / {{ row.lso }}</td>
                    <td class="d-table-cell">{{ row.wbst }} / {{ row.lbst }}</td>
                    <td class="d-table-cell">{{ row.wx }} / {{ row.lx }}</td>
                    <td class="d-table-cell">{{ row.draws }}</td>
                  </tr>
                </tbody>
              </table>
              <div v-else class="mt-2">Parts have not been selected yet.</div>
            </div>
          </div>
        </div>
        <div class="modal-footer modal-footer--sticky">
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>
  <div class="container-fluid border">
    <div class="row">
      <BeySection label="Beyblade 1" :index="1" @update:bey="(b) => setBey(1, b)">
        <template #stats>
          <StatsPanel title="Beyblade 1" :bey="state.bey1" :stats="state.stats1" />
        </template>
      </BeySection>
    </div>
    <!--end blade 1-->

    <div class="row">
      <BeySection label="Beyblade 2" :index="2" @update:bey="(b) => setBey(2, b)">
        <template #stats>
          <StatsPanel title="Beyblade 2" :bey="state.bey2" :stats="state.stats2" />
        </template>
      </BeySection>
    </div>
    <!-- end blade 2 -->
  </div>
  <!-- end selectors and stat blocks -->

  <div v-if="state.bey1 && state.bey2" class="container-fluid border vs-container">
    <div class="row">
      <!-- win buttons on left, stat container on right -->

      <div class="col-md-6" id="buttonContainer">
        <!-- Bey 1 Win Buttons -->
        <div class="row">
          <div class="col-6">
            <!-- on small size, place bey1 left and bey2 right -->
            <p class="row win-button-title" id="bey1-button-title">Bey 1:</p>
            <div class="row">
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(1, 'SO')">
                  Spin Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(1, 'burst')">
                  Burst Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(1, 'KO')">
                  Over Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(1, 'x')">
                  Xtreme Finish
                </button>
              </div>
            </div>
          </div>

          <div class="col-6">
            <p class="row win-button-title" id="bey2-button-title">Bey 2:</p>
            <div class="row">
              <!-- Bey 2 Win Buttons -->
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(2, 'SO')">
                  Spin Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(2, 'burst')">
                  Burst Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(2, 'KO')">
                  Over Finish
                </button>
              </div>
              <div class="col-12 d-flex justify-content-center">
                <button class="btn btn-primary btn-win" @click="choseWinner(2, 'x')">
                  Xtreme Finish
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- Draw and Undo Buttons -->
        <div class="row">
          <div class="col-12 d-flex justify-content-center">
            <button class="btn btn-primary btn-nowin" value="draw" @click="choseWinner(0, 'draw')">
              Draw
            </button>
          </div>
          <div class="col-12 d-flex justify-content-center">
            <button class="btn btn-primary btn-nowin" value="undo" @click="undo()">Undo</button>
          </div>
        </div>

        <p id="winnerLog"></p>
        <p id="error"></p>
      </div>
      <!--end buttonContainer-->

      <!--Records table for selected beys-->
      <div class="col-md-6" id="recordsSpace">
        <table>
          <tbody>
            <tr>
              <td class="text-end"></td>
              <th class="text-end" id="record1">{{ state.bey1?.name }}</th>
              <td class="text-center">vs</td>
              <th id="record2">{{ state.bey2?.name }}</th>
            </tr>
            <tr>
              <td class="text-end record-table-label">Wins:</td>
              <td class="text-end" id="wins1">{{ record1 }}</td>
              <td class="text-center">/</td>
              <td id="wins2Col">
                <div id="wins2Container">
                  <span id="wins2">{{ record2 }}</span>
                  <span id="vsTotalRounds">Total: {{ totalRounds }}</span>
                </div>
              </td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Points:</td>
              <td class="text-end" id="points1">{{ points1 }}</td>
              <td class="text-center">/</td>
              <td class="text-start" id="points2">{{ points2 }}</td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Spin:</td>
              <td class="text-end" id="so1">{{ state.stats1.so }}</td>
              <td class="text-center">/</td>
              <td class="text-start" id="so2">{{ state.stats2.so }}</td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Burst:</td>
              <td class="text-end" id="bst1">{{ state.stats1.burst }}</td>
              <td class="text-center">/</td>
              <td class="text-start" id="bst2">{{ state.stats2.burst }}</td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Over:</td>
              <td class="text-end" id="ko1">{{ state.stats1.ko }}</td>
              <td class="text-center">/</td>
              <td class="text-start" id="ko2">{{ state.stats2.ko }}</td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Xtreme:</td>
              <td class="text-end" id="x1">{{ state.stats1.x }}</td>
              <td class="text-center">/</td>
              <td class="text-start" id="x2">{{ state.stats2.x }}</td>
            </tr>
            <tr>
              <td class="text-end record-table-label">Draws:</td>
              <td></td>
              <td class="text-center" id="draws">{{ state.stats1.draws }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <!--end recordSpace-->
    </div>
  </div>

  <div class="container-fluid border">
    <div class="row">
      <div class="col">
        <h5>All Beyblades in the system:</h5>
      </div>
    </div>

    <!--beyblade selector from database of beys-->
    <div class="row">
      <div class="col-sm-6 col-xl-3 d-grid">
        <select id="dbSelectList" class="select-list" size="10" v-model="selectedBeyId">
          <option v-for="b in beys" :key="b._id" :value="b._id">{{ b.title }}</option>
        </select>
        <br />
        <button data-bs-toggle="modal" data-bs-target="#partsRecords" class="btn btn-primary">
          Check Parts Records
        </button>
        <br />
        <button data-bs-toggle="modal" data-bs-target="#areYouSure2" class="btn btn-danger">
          Clear Database
        </button>
      </div>
      <!--dbBey display area-->
      <div class="col-sm-6 col-xl-3 text-center" id="dbBeySpace">
        <br />
        <span id="dbBeyIs">{{ dbName }}</span>
        <br />
        <span id="dbBeyWeight">{{ dbWeight }}</span>
        <br />
        <span id="dbBeyStats">{{ dbStats }}</span>
        <br />
        <span id="dbWinPercent">{{ dbWinPercent }}</span>
        <!-- new rows start -->
        <br />
        <span id="dbPPW">{{ dbPPW }}</span>
        <br />
        <span id="dbPPL">{{ dbPPL }}</span>
        <br />
        <span id="dbPointDif">{{ dbPointDif }}</span>
        <!-- new rows end -->
        <br />
        <span id="dbBeySO">{{ dbSO }}</span>
        <br />
        <span id="dbBeyBst">{{ dbBst }}</span>
        <br />
        <span id="dbBeyKO">{{ dbKO }}</span>
        <br />
        <span id="dbBeyX">{{ dbX }}</span>
        <br />
        <span id="dbBeyDraw">{{ dbDraw }}</span>
        <br />
      </div>
    </div>
  </div>

  <!-- matchup history popup -->
  <div
    class="modal fade, modal-lg"
    id="matchupHist"
    tabindex="-1"
    aria-labelledby="matchupBey"
    aria-hidden="true"
  >
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header modal-header--sticky">
          <h5 class="modal-title" id="matchupBey"></h5>
          <button
            type="button"
            class="btn-close"
            data-bs-dismiss="modal"
            aria-label="Close"
          ></button>
        </div>
        <div class="modal-body">
          <table class="wide" id="totalsSpace"></table>
          <br />
          <table class="wide" id="matchupSpace"></table>
        </div>
        <div class="modal-footer modal-footer--sticky">
          If you are not seeing a Matchup History against a Bey you know you've fought, The Match
          History feature was added after those two beys fought. Simply pick them as Bey1 and 2
          again, though old matches will not be recorded.
          <button type="button" class="btn btn-primary" id="copyHistToClip">
            Copy results to clipboard
          </button>
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>

  <!-- edit beyblade popup -->
  <div
    class="modal fade"
    id="editBeyPopup"
    tabindex="-1"
    aria-labelledby="beyPopupLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="beyPopupLabel">Edit Bey Stats</h5>
          <button
            type="button"
            class="btn-close"
            data-bs-dismiss="modal"
            aria-label="Close"
          ></button>
        </div>
        <div class="modal-body">
          <form id="statEditor">
            <label for="wko">Bey Wins by Over Finish:</label>
            <input type="number" id="wko" name="wko" value="" /><br /><br />
            <label for="wlo">Bey Losses by KO:</label>
            <input type="number" id="lko" name="lko" value="" /><br /><br />

            <label for="wko">Bey Wins by Spin Finish:</label>
            <input type="number" id="wso" name="wso" value="" /><br /><br />
            <label for="lso">Bey Losses by Spin Out:</label>
            <input type="number" id="lso" name="lso" value="" /><br /><br />

            <label for="wbst">Bey Wins by Burst Finish:</label>
            <input type="number" id="wbst" name="wbst" value="" /><br /><br />
            <label for="lbst">Bey Losses by Burst Finish:</label>
            <input type="number" id="lbst" name="lbst" value="" /><br /><br />

            <label for="wx">Bey Wins by Xtreme Finish:</label>
            <input type="number" id="wx" name="wx" value="" /><br /><br />
            <label for="lx">Bey Losses by Xtreme Finish:</label>
            <input type="number" id="lx" name="lx" value="" /><br /><br />

            <label for="dr">Bey Draws:</label>
            <input type="number" id="dr" name="dr" value="" /><br /><br />
          </form>
        </div>
        <div class="modal-footer">
          Note. You MUST reselect a beyblade from the list if you wish to change the same bey more
          than once.
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
          <button
            type="button"
            class="btn btn-danger"
            data-bs-dismiss="modal"
            @click="applyEditBey()"
          >
            Edit Bey Stats
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- delete beyblade popup -->
  <div
    class="modal fade"
    id="areYouSure"
    tabindex="-1"
    aria-labelledby="exampleModalLabel"
    aria-hidden="true"
  >
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-body">
          <h5 class="modal-title text-center" id="exampleModalLabel">Are You Sure?</h5>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
          <button
            type="button"
            class="btn btn-danger"
            data-bs-dismiss="modal"
            onclick="deleteBey()"
          >
            Yes, Delete this BeyBlade
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- delete database popup -->
  <div
    class="modal fade"
    id="areYouSure2"
    tabindex="-1"
    aria-labelledby="exampleModalLabel2"
    aria-hidden="true"
  >
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-body">
          <h5 class="modal-title text-center" id="exampleModalLabel2">Are You Sure?</h5>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
          <button
            type="button"
            class="btn btn-danger"
            data-bs-dismiss="modal"
            @click="onClearDatabase()"
          >
            Yes, Clear the ENTIRE databeyse
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- pick theme, swap css file -->
  <div
    class="modal fade"
    id="themeSwitcher"
    tabindex="-1"
    aria-labelledby="themeSwitcher-body"
    aria-hidden="true"
  >
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-body">
          <h5 class="modal-title" id="themeSwitcher-body">Select a theme</h5>
          <select id="themeSelect" class="select-basic form-select" v-model="themeModel">
            <option value="default">Default</option>
            <option value="grey">Grey</option>
            <option value="wbo">World Beyblade Organization</option>
            <option value="none">None</option>
          </select>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Close</button>
        </div>
      </div>
    </div>
  </div>

  <footer class="d-flex flex-wrap justify-content-between align-items-center py-3 border-top">
    <p class="col-md-4 mb-0 px-2">© Fabel'd Beyblades</p>

    <ul class="nav col-md-4 justify-content-end overflow-hidden">
      <li class="nav-item">
        <a
          href="https://github.com/fabelavalon/BeyBuilderX"
          target="_blank"
          rel="noopener"
          class="nav-link px-3"
          >Source code</a
        >
      </li>
      <li class="nav-item">
        <a
          role="button"
          data-bs-toggle="modal"
          data-bs-target="#themeSwitcher"
          class="nav-link px-3"
          >Theme</a
        >
      </li>
      <li class="nav-item">
        <a role="button" class="nav-link px-3">About</a>
      </li>
    </ul>
  </footer>
</template>

<style scoped>
/* win buttons */
.win-button-title {
  width: auto;
  display: flex;
  justify-content: center;
}

/* VS record table */
.record-table-label {
  width: 1%;
  white-space: nowrap;
  padding-left: 0.5em;
}
#wins2Container {
  display: flex;
  justify-content: space-between;
  width: 100%;
}
#wins2Col {
  border-top: none;
  border-bottom: none;
}
#recordsSpace > table {
  width: 100%;
}
#recordsSpace > table > tbody > tr:nth-child(1) {
  border-bottom: 3px solid;
}
#recordsSpace > table > tbody > tr:nth-child(3) {
  border-bottom: 3px solid;
}

/* legacy table kept hidden */
#bey1StatsTable > tbody > tr:nth-child(1) > th {
  width: 100%;
}
#bey1StatsTable {
  border: none;
  width: 100%;
}
#bey1StatsTable > tbody > tr {
  border: none;
  border-top: 0px;
  border-bottom: 0px;
}

/* VS container is conditionally rendered in template when both Beys are selected */

/* buttons */
.btn-danger {
  padding: 4px;
  margin: 3px;
}
.btn-primary {
  padding: 4px;
  margin: 3px;
}
.btn-win {
  width: 120px;
  margin-bottom: 8px;
}
.btn-nowin {
  width: 80px;
  margin-bottom: 8px;
}

/* list-style select used in database section */
.select-list {
  padding: 3px;
  margin: 3px;
}

/* Matchup History table */
#matchupSpace,
#totalsSpace {
  width: 100%;
}
#matchupHistUser {
  width: 100%;
}
#matchupHolder {
  padding-top: 10px;
}
#matchupHistStatsTable {
  width: 100%;
}
.part-history-vs {
  width: 45%;
}
.wide {
  width: 100%;
}

/* sticky modal header/footer */
.modal-header--sticky {
  position: sticky;
  top: 0;
  z-index: 1055;
}
.modal-footer--sticky {
  position: sticky;
  bottom: 0;
  z-index: 1055;
}

/* page footer */
footer {
  padding-left: 4px;
  padding-right: 2px;
}

/* spin animation */
.spinme {
  animation: bigspin 1s 1;
}
@keyframes bigspin {
  100% {
    transform: rotate(1440deg);
  }
}
</style>
