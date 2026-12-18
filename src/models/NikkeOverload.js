/**
 * @fileoverview Domain models for Nikke Overload statistics and roster collections.
 */

import {
  EQUIP_OPTION_KEYS,
  STAT_KEYS,
  STAT_TYPE_MAP,
  TRACKED_LEVEL_STATS,
  FILTER_TYPES,
} from "../config/constants.js";
import { RecommendationService } from "../services/RecommendationService.js";

/**
 * Represents an aggregated stat bucket (count, percentage sum, and tier levels).
 */
export class OverloadStat {
  /**
   * @param {boolean} trackLevels
   */
  constructor(trackLevels = false) {
    this.count = 0;
    this.value = 0;
    this.levels = trackLevels ? [] : null;
  }

  /**
   * Adds a single overload line effect into this stat bucket.
   * @param {number} value
   * @param {number} level
   */
  add(value, level = 0) {
    this.count += 1;
    this.value += Number(value) || 0;
    if (this.levels) {
      this.levels.push(Number(level) || 0);
    }
  }

  /**
   * @returns {number}
   */
  getRoundedValue() {
    return +this.value.toFixed(2);
  }

  /**
   * @returns {string}
   */
  getFormattedLevels() {
    if (!this.levels || this.levels.length === 0) return "-";
    return [...this.levels].sort((a, b) => b - a).join("/");
  }
}

/**
 * Domain entity representing one Nikke's summarized Overload equipment options.
 */
export class NikkeOverloadRecord {
  /**
   * @param {Record<string, any>} data
   */
  constructor(data) {
    this.n = String(data.n ?? "Unknown");
    this.lv = Number(data.lv ?? 1);
    this.attr = data.attr ? String(data.attr) : "";
    this.eaC = Number(data.eaC ?? 0);
    this.eaV = Number(data.eaV ?? 0);
    this.elL = String(data.elL ?? "-");
    this.atL = String(data.atL ?? "-");

    for (const key of STAT_KEYS) {
      this[`${key}C`] = Number(data[`${key}C`] ?? 0);
      this[`${key}V`] = Number(data[`${key}V`] ?? 0);
    }

    this.refreshRecommendation();
  }

  /**
   * Evaluates and caches element (Blablalink scraped first, crawled JSON fallback)
   * and recommended overload match stats on this record.
   */
  refreshRecommendation() {
    this.element = this.attr || RecommendationService.getElement(this.n);
    const rec = RecommendationService.evaluate(this);
    this.recText = rec.text;
    this.recMatch = rec.matched;
    this.recTotal = rec.total;
    this.recMatchLabel = rec.label;
    this.recDetail = rec.detail;
  }

  /**
   * Factory: builds a record from raw Blablalink API character details + state effect map.
   * @param {object} detail
   * @param {Record<string, {t: string, v: number, l: number}>} effectMap
   * @param {{n: string, lv: number, attr?: string}} metaInfo
   * @returns {NikkeOverloadRecord | null}
   */
  static fromRawCharacter(detail, effectMap, metaInfo) {
    const stats = Object.fromEntries(
      STAT_KEYS.map((key) => [key, new OverloadStat(TRACKED_LEVEL_STATS.includes(key))])
    );

    let totalLines = 0;
    for (const optionKey of EQUIP_OPTION_KEYS) {
      const effectId = detail?.[optionKey];
      const effect = effectMap?.[effectId];
      if (!effect) continue;

      totalLines += 1;
      const mappedKey = STAT_TYPE_MAP[effect.t];
      if (mappedKey && stats[mappedKey]) {
        stats[mappedKey].add(effect.v, effect.l);
      }
    }

    if (totalLines === 0) return null;

    const row = {
      n: metaInfo?.n || `ID_${detail.name_code}`,
      lv: metaInfo?.lv ?? detail.lv ?? 1,
      attr: metaInfo?.attr || "",
      eaC: stats.el.count + stats.at.count,
      eaV: +(stats.el.value + stats.at.value).toFixed(2),
      elL: stats.el.getFormattedLevels(),
      atL: stats.at.getFormattedLevels(),
    };

    for (const key of STAT_KEYS) {
      row[`${key}C`] = stats[key].count;
      row[`${key}V`] = stats[key].getRoundedValue();
    }

    return new NikkeOverloadRecord(row);
  }

  /**
   * Factory: restores a record from a plain compact row object.
   * @param {Record<string, any>} row
   * @returns {NikkeOverloadRecord}
   */
  static fromCompactRow(row) {
    return new NikkeOverloadRecord(row);
  }

  /**
   * Total number of recognized overload lines on this Nikke.
   * @returns {number}
   */
  getTotalLines() {
    return STAT_KEYS.reduce((sum, key) => sum + (this[`${key}C`] || 0), 0);
  }

  /**
   * Checks whether this record matches search & category filter criteria.
   * @param {string} searchQuery
   * @param {string} filterType
   * @returns {boolean}
   */
  matches(searchQuery, filterType) {
    if (searchQuery && !this.n.toLowerCase().includes(searchQuery)) {
      return false;
    }
    switch (filterType) {
      case FILTER_TYPES.HAS_EA:
        return this.elC > 0 && this.atC > 0;
      case FILTER_TYPES.HAS_EL:
        return this.elC > 0;
      case FILTER_TYPES.HAS_AT:
        return this.atC > 0;
      case FILTER_TYPES.HAS_AM:
        return this.amC > 0;
      case FILTER_TYPES.HIGH_INVEST:
        return this.getTotalLines() >= 8;
      case FILTER_TYPES.REC_COMPLETE:
        return this.recTotal > 0 && this.recMatch >= this.recTotal;
      case FILTER_TYPES.REC_10PLUS:
        return this.recMatch >= 10;
      case FILTER_TYPES.ALL:
      default:
        return true;
    }
  }

  /**
   * Serializes to a plain compact object suitable for JSON / URL hash compression.
   * @returns {Record<string, any>}
   */
  toCompactRow() {
    const out = {
      n: this.n,
      lv: this.lv,
      eaC: this.eaC,
      eaV: this.eaV,
      elL: this.elL,
      atL: this.atL,
    };
    if (this.attr) {
      out.attr = this.attr;
    }
    for (const key of STAT_KEYS) {
      out[`${key}C`] = this[`${key}C`];
      out[`${key}V`] = this[`${key}V`];
    }
    return out;
  }
}

/**
 * Aggregate root managing a collection of NikkeOverloadRecord instances.
 */
export class OverloadRoster {
  /**
   * @param {NikkeOverloadRecord[]} records
   * @param {number} updatedAt
   * @param {Record<string, any> | null} [meta]
   */
  constructor(records = [], updatedAt = Date.now(), meta = null) {
    this.records = records;
    this.updatedAt = updatedAt;
    this.meta = meta && typeof meta === "object" ? meta : null;
  }

  get size() {
    return this.records.length;
  }

  isEmpty() {
    return this.records.length === 0;
  }

  refreshRecommendations() {
    for (const record of this.records) {
      record.refreshRecommendation();
    }
  }

  /**
   * Returns a filtered and sorted copy of records.
   * @param {{ query?: string, filterType?: string, sortKey?: string, ascending?: boolean }} options
   * @returns {NikkeOverloadRecord[]}
   */
  query({ query = "", filterType = FILTER_TYPES.ALL, sortKey = "elC", ascending = false } = {}) {
    const normalizedQuery = query.trim().toLowerCase();
    const filtered = this.records.filter((r) => r.matches(normalizedQuery, filterType));
    return OverloadRoster.sortRecords(filtered, sortKey, ascending);
  }

  /**
   * Computes KPI summary metrics for a given slice of records.
   * @param {NikkeOverloadRecord[]} [targetRecords]
   * @returns {{ nikkeCount: number, totalLines: number, elCount: number, atCount: number }}
   */
  getSummary(targetRecords = this.records) {
    let totalLines = 0;
    let elCount = 0;
    let atCount = 0;

    for (const record of targetRecords) {
      totalLines += record.getTotalLines();
      if (record.elC > 0) elCount += 1;
      if (record.atC > 0) atCount += 1;
    }

    return {
      nikkeCount: targetRecords.length,
      totalLines,
      elCount,
      atCount,
    };
  }

  toPayload() {
    const payload = {
      v: 2,
      ts: this.updatedAt,
      rows: this.records.map((r) => r.toCompactRow()),
    };
    if (this.meta) {
      payload.meta = this.meta;
    }
    return payload;
  }

  /**
   * Parses formatted tier level string like "15/11/9" into numeric array [15, 11, 9].
   * @param {string} raw
   * @returns {number[]}
   */
  static _parseLevelList(raw) {
    if (!raw || raw === "-") return [];
    return String(raw)
      .split("/")
      .map((n) => Number(n.trim()))
      .filter((n) => Number.isFinite(n));
  }

  /**
   * Comparator matching tie-breaker rules.
   * @param {NikkeOverloadRecord[]} list
   * @param {string} sortKey
   * @param {boolean} ascending
   * @returns {NikkeOverloadRecord[]}
   */
  static sortRecords(list, sortKey, ascending) {
    const dir = ascending ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === "n") {
        return a.n.localeCompare(b.n, "ko") * dir;
      }
      if (sortKey === "element") {
        const hasA = a.element && a.element !== "-";
        const hasB = b.element && b.element !== "-";
        if (!hasA && !hasB) return 0;
        if (!hasA) return 1;
        if (!hasB) return -1;
        const cmp = a.element.localeCompare(b.element, "ko");
        if (cmp !== 0) return cmp * dir;
        return (a.eaV - b.eaV) * dir;
      }
      if (sortKey === "recMatch") {
        if (a.recMatch < 0 && b.recMatch < 0) return 0;
        if (a.recMatch < 0) return 1;
        if (b.recMatch < 0) return -1;
        if (a.recMatch !== b.recMatch) return (a.recMatch - b.recMatch) * dir;
        return (a.eaV - b.eaV) * dir;
      }
      if (sortKey === "elL" || sortKey === "atL") {
        const lvA = OverloadRoster._parseLevelList(a[sortKey]);
        const lvB = OverloadRoster._parseLevelList(b[sortKey]);
        if (lvA.length === 0 && lvB.length === 0) return 0;
        if (lvA.length === 0) return 1;
        if (lvB.length === 0) return -1;
        const maxLen = Math.max(lvA.length, lvB.length);
        for (let i = 0; i < maxLen; i++) {
          const diff = (lvA[i] || 0) - (lvB[i] || 0);
          if (diff !== 0) return diff * dir;
        }
        return (a.eaV - b.eaV) * dir;
      }
      if (sortKey === "elC") {
        if (a.elC !== b.elC) return (a.elC - b.elC) * dir;
        if (a.atC !== b.atC) return (a.atC - b.atC) * dir;
        return (a.eaV - b.eaV) * dir;
      }
      if (sortKey === "eaC") {
        if (a.eaC !== b.eaC) return (a.eaC - b.eaC) * dir;
        return (a.eaV - b.eaV) * dir;
      }

      const valA = a[sortKey];
      const valB = b[sortKey];
      if (typeof valA === "string" && typeof valB === "string") {
        return valA.localeCompare(valB, "ko") * dir;
      }
      return ((Number(valA) || 0) - (Number(valB) || 0)) * dir;
    });
  }
}
