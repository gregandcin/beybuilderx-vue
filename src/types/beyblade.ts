/*==========================================================*
 * BeyBuilder v1.3 for Beyblade X                           *
 * Author: Fabel                                            *
 * Copyright 2023-2025                                      *
 *==========================================================*/

import { blades } from "./parts";
import { rachets } from "./parts";
import { bits } from "./parts";
import { bitChips } from "./parts";
import { assistBlades } from "./parts";

export class BeyBlade {
  bitChip = -1;
  blade = -1;
  assist = -1;
  rachet = -1;
  bit = -1;
  id = ""; // DB index, a string
  name = "";
  weight = 0;
  height = 0;
  spin = "invalid";
  system = "invalid";
  totalWins = 0;
  winsKO = 0;
  winsSO = 0;
  winsBst = 0;
  winsX = 0;
  totalLosses = 0;
  loseKO = 0;
  loseSO = 0;
  loseBst = 0;
  loseX = 0;
  draws = 0;
  totalMatches = 0;

  constructor(bitChip: number, blade: number, assist: number, rachet: number, bit: number) {
    /*
        console.log("building bey with parts: " +
                    "bitChip: " + bitChip + ", " +
                    "blade: " + blade + ", " +
                    "assist: " + assist + ", " +
                    "rachet: " + rachet + ", " +
                    "bit: " + bit
                );
        */

    this.bitChip = bitChip;
    this.blade = blade;
    this.assist = assist;
    this.rachet = rachet;
    this.bit = bit;
    this.system = blades[this.blade].system;

    // start weight. Add more later depending on parts selected
    this.weight = blades[this.blade].weight + bits[this.bit].weight;

    if (bits[this.bit].type == "ratchetBit") {
      // combo bit and ratchet
      this.rachet = -1;
    } else if (this.rachet != -1) {
      // regular ratchet
      this.weight += rachets[this.rachet].weight;
    }

    if (this.system == "CX") {
      this.weight += bitChips[this.bitChip].weight + assistBlades[this.assist].weight;
    } else {
      // BX or UX
      this.bitChip = -1;
      this.assist = -1;
    }

    this.id = this.getDbId();
    this.findName();
    this.findSpin();
  }

  //are these necessary?
  getBlade() {
    return this.blade;
  }
  getRachet() {
    return this.rachet;
  }
  getBit() {
    return this.bit;
  }
  getName() {
    return this.name;
  }
  getId() {
    return this.id;
  }
  getWeight() {
    return this.weight;
  }
  getSpin() {
    return this.spin;
  }
  getDBid() {
    return this.id;
  }
  getTotalWin() {
    this.totalWins = this.winsBst + this.winsKO + this.winsSO + this.winsX;
    return this.totalWins;
  }
  getTotalLoss() {
    this.totalLosses = this.loseBst + this.loseKO + this.loseSO + this.loseX;
    return this.totalLosses;
  }
  getTotalMatch() {
    this.totalMatches = this.getTotalWin() + this.getTotalLoss() + this.draws;
    return this.totalMatches;
  }
  findSpin() {
    this.spin = blades[this.blade].spin;
  }

  findName() {
    let ratchetNameInclSpaces = " ";
    if (this.rachet > -1) {
      // regular ratchet
      ratchetNameInclSpaces += rachets[this.rachet].name + " ";
    }

    if (this.system == "BX" || this.system == "UX") {
      this.name = blades[this.blade].name + ratchetNameInclSpaces + bits[this.bit].name;
    } else if (this.system == "CX") {
      this.name =
        bitChips[this.bitChip].name +
        blades[this.blade].name +
        " " +
        assistBlades[this.assist].name +
        ratchetNameInclSpaces +
        bits[this.bit].name;
    }
  }

  getDbId() {
    return (
      (this.system == "CX" ? bitChips[this.bitChip].id + " " : "") +
      blades[this.blade].id +
      " " +
      (this.system == "CX" ? assistBlades[this.assist].id + " " : "") +
      (this.rachet == -1 ? "" : rachets[this.rachet].id + " ") +
      bits[this.bit].id
    );
  }
}
