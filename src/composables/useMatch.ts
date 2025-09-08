import { reactive, readonly, watch } from "vue";
import type { BeyBlade } from "../types/beyblade";
import { usePouch } from "./usePouch";

export type FinishType = "SO" | "burst" | "KO" | "x" | "draw";

export interface BeyStats {
  readonly so: number;
  readonly burst: number;
  readonly ko: number;
  readonly x: number;
  readonly draws: number;
}
type MutableBeyStats = {
  so: number;
  burst: number;
  ko: number;
  x: number;
  draws: number;
};

export interface MatchState {
  readonly bey1: BeyBlade | null;
  readonly bey2: BeyBlade | null;
  readonly stats1: BeyStats;
  readonly stats2: BeyStats;
}

interface InternalState {
  bey1: BeyBlade | null;
  bey2: BeyBlade | null;
  stats1: MutableBeyStats;
  stats2: MutableBeyStats;
}

/**
 * useMatch encapsulates the current matchup data and provides
 * small, single-purpose methods to mutate the state.
 */
export function useMatch() {
  const state: InternalState = reactive<InternalState>({
    bey1: null,
    bey2: null,
    stats1: { so: 0, burst: 0, ko: 0, x: 0, draws: 0 },
    stats2: { so: 0, burst: 0, ko: 0, x: 0, draws: 0 },
  });

  const { addBey, ensureMatchupDocs, updateWinCounts, updateRecords } = usePouch();

  function setBey(which: 1 | 2, bey: BeyBlade | null): void {
    if (which === 1) {
      state.bey1 = bey;
    } else {
      state.bey2 = bey;
    }
    // Persist newly selected Bey and ensure matchup records if both present
    if (bey) void addBey(bey);
    if (state.bey1 && state.bey2) void ensureMatchupDocs(state.bey1, state.bey2);
  }

  function record(which: 1 | 2, finish: FinishType): void {
    if (finish === "draw") {
      state.stats1 = { ...state.stats1, draws: state.stats1.draws + 1 };
      state.stats2 = { ...state.stats2, draws: state.stats2.draws + 1 };
      if (state.bey1 && state.bey2) {
        void updateWinCounts(state.bey1, state.bey2, "draw");
        void updateRecords(state.bey1, state.bey2, "draw");
      }
      return;
    }
    const win = which;
    const lose = which === 1 ? 2 : 1;
    increment(win, finish);
    // Persist stats to DB when both beys exist
    if (state.bey1 && state.bey2) {
      const winner = win === 1 ? state.bey1 : state.bey2;
      const loser = lose === 1 ? state.bey1 : state.bey2;
      void updateWinCounts(winner, loser, finish);
      void updateRecords(winner, loser, finish);
    }
    // ensure loser recorded as loss category if needed later
    // Currently we only track wins per category for display parity with original spans
    void lose;
  }

  function increment(which: 1 | 2, finish: Exclude<FinishType, "draw">): void {
    const current = which === 1 ? state.stats1 : state.stats2;
    const next: MutableBeyStats = { ...current };
    if (finish === "SO") next.so = next.so + 1;
    if (finish === "burst") next.burst = next.burst + 1;
    if (finish === "KO") next.ko = next.ko + 1;
    if (finish === "x") next.x = next.x + 1;
    if (which === 1) state.stats1 = next;
    else state.stats2 = next;
  }

  function clear(): void {
    state.stats1 = { so: 0, burst: 0, ko: 0, x: 0, draws: 0 };
    state.stats2 = { so: 0, burst: 0, ko: 0, x: 0, draws: 0 };
  }

  // Ensure matchup docs are kept in sync if either Bey changes after both are set
  watch(
    () => [state.bey1?.id, state.bey2?.id] as const,
    (ids) => {
      if (state.bey1 && state.bey2 && ids[0] && ids[1]) {
        void ensureMatchupDocs(state.bey1, state.bey2);
      }
    },
  );

  return {
    state: readonly(state) as MatchState,
    setBey,
    record,
    clear,
  };
}
