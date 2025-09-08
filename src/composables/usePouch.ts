import PouchDB from "pouchdb-browser";
import type { BeyBlade } from "../types/beyblade";

export type Outcome = "KO" | "SO" | "burst" | "x" | "draw" | "update";

export interface BeyDoc {
  readonly _id: string;
  readonly title: string;
  build: BeyBlade;
}

export interface PartSelection {
  readonly bitChip?: number | null;
  readonly blade?: number | null;
  readonly assist?: number | null;
  readonly rachet?: number | null;
  readonly bit?: number | null;
}

export interface PartMatchupRow {
  readonly selectedName: string;
  readonly opposingName: string;
  readonly wko: number;
  readonly lko: number;
  readonly wso: number;
  readonly lso: number;
  readonly wbst: number;
  readonly lbst: number;
  readonly wx: number;
  readonly lx: number;
  readonly draws: number;
}

export interface PartMatchupsResult {
  readonly rows: readonly PartMatchupRow[];
  readonly totals: {
    readonly wins: number;
    readonly losses: number;
    readonly draws: number;
    readonly pointsFor: number;
    readonly pointsAgainst: number;
  };
}

export interface VsRecordDoc {
  readonly _id: string;
  readonly title: string;
  wko: number;
  lko: number;
  wso: number;
  lso: number;
  wbst: number;
  lbst: number;
  wx: number;
  lx: number;
  draws: number;
  challenger: BeyBlade;
  defender: BeyBlade;
  _rev?: string;
}

/**
 * usePouch centralizes all PouchDB interactions.
 * It mirrors the original Vanilla JS behavior while exposing typed helpers.
 */
export function usePouch() {
  const beysDb = new PouchDB<BeyDoc>("BeyBladesX");
  const recordsDb = new PouchDB<VsRecordDoc>("RecordX");
  const settingsDb = new PouchDB("settings");
  void settingsDb; // reserved for future use

  // Surface DB-level errors in console for easier debugging
  beysDb.on("error", (e: unknown) => console.error("[PouchDB] beysDb error:", e));
  recordsDb.on("error", (e: unknown) => console.error("[PouchDB] recordsDb error:", e));
  // Probe DB to trigger any adapter issues early
  void beysDb.info().catch((e) => console.error("[PouchDB] beysDb.info error:", e));
  void recordsDb.info().catch((e) => console.error("[PouchDB] recordsDb.info error:", e));

  function getBeyId(bey: BeyBlade): string {
    return bey.getDbId();
  }

  function toPlain<T extends object>(obj: T): T {
    // strip class prototype/methods to ensure structured-clone/IDB safety
    return JSON.parse(JSON.stringify(obj)) as T;
  }

  async function addBey(bey: BeyBlade): Promise<void> {
    const plainBuild = toPlain(bey);
    const doc: BeyDoc = { _id: getBeyId(bey), title: bey.name, build: plainBuild };
    try {
      await beysDb.put(doc);
    } catch (err: unknown) {
      // ignore conflicts (already exists)
      if (!(err as { status?: number }).status || (err as { status?: number }).status !== 409) {
        throw err;
      }
    }
  }

  function recordIdFor(a: BeyBlade, b: BeyBlade): string {
    return `${a.id} ${b.id}`;
  }

  function titleFor(a: BeyBlade, b: BeyBlade): string {
    return `${a.name} vs ${b.name}`;
  }

  async function ensureVsRecord(a: BeyBlade, b: BeyBlade): Promise<void> {
    const id = recordIdFor(a, b);
    try {
      await recordsDb.get(id);
    } catch (err: unknown) {
      if ((err as { name?: string }).name === "not_found") {
        const doc: VsRecordDoc = {
          _id: id,
          title: titleFor(a, b),
          wko: 0,
          lko: 0,
          wso: 0,
          lso: 0,
          wbst: 0,
          lbst: 0,
          wx: 0,
          lx: 0,
          draws: 0,
          challenger: toPlain(a),
          defender: toPlain(b),
        };
        await recordsDb.put(doc);
      } else {
        throw err;
      }
    }
  }

  async function ensureMatchupDocs(b1: BeyBlade, b2: BeyBlade): Promise<void> {
    await ensureVsRecord(b1, b2);
    await ensureVsRecord(b2, b1);
  }

  async function updateWinCounts(
    winner: BeyBlade,
    loser: BeyBlade,
    outcome: Outcome,
  ): Promise<void> {
    if (outcome === "update") return; // no-op for beys on update
    const winnerId = winner.id;
    const loserId = loser.id;
    const winnerDoc = await beysDb.get(winnerId);
    const loserDoc = await beysDb.get(loserId);

    switch (outcome) {
      case "KO":
        winnerDoc.build.winsKO += 1;
        loserDoc.build.loseKO += 1;
        break;
      case "SO":
        winnerDoc.build.winsSO += 1;
        loserDoc.build.loseSO += 1;
        break;
      case "burst":
        winnerDoc.build.winsBst += 1;
        loserDoc.build.loseBst += 1;
        break;
      case "x":
        winnerDoc.build.winsX += 1;
        loserDoc.build.loseX += 1;
        break;
      case "draw":
        winnerDoc.build.draws += 1;
        loserDoc.build.draws += 1;
        break;
      default:
        break;
    }

    // Ensure we only store plain data in build
    winnerDoc.build = toPlain(winnerDoc.build);
    loserDoc.build = toPlain(loserDoc.build);
    await beysDb.put(winnerDoc);
    await beysDb.put(loserDoc);
  }

  async function updateRecords(winner: BeyBlade, loser: BeyBlade, outcome: Outcome): Promise<void> {
    const id1 = recordIdFor(winner, loser);
    const id2 = recordIdFor(loser, winner);

    await ensureMatchupDocs(winner, loser);

    const rec1 = await recordsDb.get(id1);
    const rec2 = await recordsDb.get(id2);

    switch (outcome) {
      case "KO":
        rec1.wko += 1;
        rec2.lko += 1;
        break;
      case "SO":
        rec1.wso += 1;
        rec2.lso += 1;
        break;
      case "burst":
        rec1.wbst += 1;
        rec2.lbst += 1;
        break;
      case "x":
        rec1.wx += 1;
        rec2.lx += 1;
        break;
      case "draw":
        rec1.draws += 1;
        rec2.draws += 1;
        break;
      case "update":
        rec1.challenger = toPlain(winner);
        rec1.defender = toPlain(loser);
        rec2.challenger = toPlain(loser);
        rec2.defender = toPlain(winner);
        break;
      default:
        break;
    }

    await recordsDb.put(rec1);
    await recordsDb.put(rec2);
  }

  return {
    addBey,
    ensureMatchupDocs,
    updateWinCounts,
    updateRecords,
    async getPartMatchups(
      selected: PartSelection,
      opposing: PartSelection,
    ): Promise<PartMatchupsResult> {
      const matches = (b: BeyBlade, s: PartSelection): boolean => {
        const ok = (v: number | undefined | null, target: number): boolean =>
          v === undefined || v === null || target === v;
        return (
          ok(s.bitChip, b.bitChip) &&
          ok(s.blade, b.blade) &&
          ok(s.assist, b.assist) &&
          ok(s.rachet, b.rachet) &&
          ok(s.bit, b.bit)
        );
      };

      const all = await recordsDb.allDocs({ include_docs: true });
      const rows: PartMatchupRow[] = [];
      let wins = 0;
      let losses = 0;
      let draws = 0;
      let pointsFor = 0;
      let pointsAgainst = 0;

      for (const r of all.rows) {
        const doc = r.doc as unknown as VsRecordDoc | undefined;
        if (!doc) continue;
        if (matches(doc.challenger, selected) && matches(doc.defender, opposing)) {
          rows.push({
            selectedName: doc.challenger.name,
            opposingName: doc.defender.name,
            wko: doc.wko,
            lko: doc.lko,
            wso: doc.wso,
            lso: doc.lso,
            wbst: doc.wbst,
            lbst: doc.lbst,
            wx: doc.wx,
            lx: doc.lx,
            draws: doc.draws,
          });
          const w = doc.wko + doc.wso + doc.wbst + doc.wx;
          const l = doc.lko + doc.lso + doc.lbst + doc.lx;
          const pf = doc.wso + 2 * (doc.wko + doc.wbst + doc.wx);
          const pa = doc.lso + 2 * (doc.lko + doc.lbst + doc.lx);
          wins += w;
          losses += l;
          draws += doc.draws;
          pointsFor += pf;
          pointsAgainst += pa;
        }
      }

      return {
        rows,
        totals: { wins, losses, draws, pointsFor, pointsAgainst },
      };
    },
    // extra helpers for UI wiring
    async listBeys(): Promise<readonly BeyDoc[]> {
      const res = await beysDb.allDocs<{ build: BeyBlade; title: string }>({ include_docs: true });
      return (res.rows
        .map((r) => (r.doc ? { _id: r.id, title: (r.doc as BeyDoc).title, build: (r.doc as BeyDoc).build } : null))
        .filter(Boolean) as BeyDoc[]);
    },
    async getBeyDoc(id: string): Promise<BeyDoc> {
      const doc = await beysDb.get(id);
      return doc;
    },
    async updateBeyStats(
      id: string,
      stats: Partial<Pick<BeyBlade, "winsKO" | "loseKO" | "winsSO" | "loseSO" | "winsBst" | "loseBst" | "winsX" | "loseX" | "draws">>,
    ): Promise<void> {
      const doc = await beysDb.get(id);
      doc.build = {
        ...doc.build,
        ...stats,
      } as BeyBlade;
      doc.build = toPlain(doc.build);
      await beysDb.put(doc);
    },
    async deleteBey(id: string): Promise<void> {
      const doc = await beysDb.get(id);
      await beysDb.remove(doc);
    },
    async clearAll(): Promise<void> {
      // remove all beys
      const beys = await beysDb.allDocs({ include_docs: true });
      for (const row of beys.rows) {
        if (row.doc) await beysDb.remove(row.doc as PouchDB.Core.RemoveDocument);
      }
      // remove all records
      const recs = await recordsDb.allDocs({ include_docs: true });
      for (const row of recs.rows) {
        if (row.doc) await recordsDb.remove(row.doc as PouchDB.Core.RemoveDocument);
      }
    },
  } as const;
}
