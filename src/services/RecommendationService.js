/**
 * @fileoverview Loads recommended Overload presets and fallback elements from crawled JSON.
 */

import { STAT_KEYS } from "../config/constants.js";

const OPTION_LABEL_TO_KEY = Object.freeze({
  우코: "el",
  공증: "at",
  장탄: "am",
  차속: "cs",
  차댐: "cd",
  크확: "cr",
  크댐: "cm",
  명중: "hi",
  방어: "df",
});

export class RecommendationService {
  static _normalizedIndex = new Map();
  static _elementIndex = new Map();
  static _parsedCache = new Map();
  static _updatedAt = null;

  /**
   * @param {string} name
   * @returns {string}
   */
  static _normalizeName(name) {
    return String(name || "").replace(/\s+/g, "").toLowerCase();
  }

  /**
   * Loads `data/recommended-overloads.json` once at app startup.
   * @param {string} [url]
   * @returns {Promise<boolean>}
   */
  static async load(url = "./data/recommended-overloads.json") {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const items = json?.items || {};
      const elements = json?.elements || {};

      RecommendationService._normalizedIndex.clear();
      RecommendationService._elementIndex.clear();
      RecommendationService._parsedCache.clear();

      for (const [name, spec] of Object.entries(items)) {
        RecommendationService._normalizedIndex.set(
          RecommendationService._normalizeName(name),
          spec
        );
      }
      for (const [name, elem] of Object.entries(elements)) {
        RecommendationService._elementIndex.set(
          RecommendationService._normalizeName(name),
          String(elem)
        );
      }
      RecommendationService._updatedAt = json?.updatedAt || null;
      return true;
    } catch (err) {
      console.warn("추천 오버로드 JSON 로드 실패:", err);
      return false;
    }
  }

  /**
   * @returns {string | null}
   */
  static getUpdatedAt() {
    return RecommendationService._updatedAt;
  }

  /**
   * Returns the fallback element string (e.g. "작열", "수냉") for a Nikke name.
   * @param {string} name
   * @returns {string}
   */
  static getElement(name) {
    return (
      RecommendationService._elementIndex.get(
        RecommendationService._normalizeName(name)
      ) || "-"
    );
  }

  /**
   * Parses a spec string like "우코 4 · 공증 4 · 장탄 1 · 장탄/크확/크댐 중 2".
   * @param {string} specText
   * @returns {{ fixed: Array<{label: string, key: string, count: number}>, flex: Array<{label: string, keys: string[], count: number}>, total: number }}
   */
  static parseSpec(specText) {
    if (RecommendationService._parsedCache.has(specText)) {
      return RecommendationService._parsedCache.get(specText);
    }

    const fixed = [];
    const flex = [];

    for (const rawPart of specText.split("·")) {
      const part = rawPart.trim();
      if (!part) continue;

      const flexMatch = part.match(/^(.+?)\s*중\s*(\d+)$/);
      if (flexMatch) {
        const labels = flexMatch[1].split("/").map((s) => s.trim()).filter(Boolean);
        const keys = labels.map((l) => OPTION_LABEL_TO_KEY[l]).filter(Boolean);
        flex.push({ label: flexMatch[1].trim(), keys, count: Number(flexMatch[2]) });
        continue;
      }

      const fixedMatch = part.match(/^([가-힣]+)\s*(\d+)$/);
      if (fixedMatch) {
        const key = OPTION_LABEL_TO_KEY[fixedMatch[1]];
        if (key) {
          fixed.push({ label: fixedMatch[1], key, count: Number(fixedMatch[2]) });
        }
      }
    }

    const total =
      fixed.reduce((sum, item) => sum + item.count, 0) +
      flex.reduce((sum, item) => sum + item.count, 0);

    const parsed = { fixed, flex, total };
    RecommendationService._parsedCache.set(specText, parsed);
    return parsed;
  }

  /**
   * Evaluates how many recommended lines a NikkeOverloadRecord has completed.
   * @param {import("../models/NikkeOverload.js").NikkeOverloadRecord} record
   * @returns {{ text: string, matched: number, total: number, label: string, detail: string }}
   */
  static evaluate(record) {
    const specText = RecommendationService._normalizedIndex.get(
      RecommendationService._normalizeName(record.n)
    );

    if (!specText) {
      return {
        text: "-",
        matched: -1,
        total: 0,
        label: "-",
        detail: "등록된 추천 오버로드 가이드가 없습니다.",
      };
    }

    const parsed = RecommendationService.parseSpec(specText);
    const remaining = Object.fromEntries(
      STAT_KEYS.map((key) => [key, Number(record[`${key}C`] || 0)])
    );

    let matched = 0;
    const breakdown = [];

    for (const req of parsed.fixed) {
      const used = Math.min(remaining[req.key] || 0, req.count);
      remaining[req.key] = (remaining[req.key] || 0) - used;
      matched += used;
      breakdown.push(`${req.label} ${used}/${req.count}`);
    }

    for (const group of parsed.flex) {
      const available = group.keys.reduce((sum, k) => sum + (remaining[k] || 0), 0);
      const used = Math.min(available, group.count);
      matched += used;

      let leftToDeduct = used;
      for (const k of group.keys) {
        const take = Math.min(remaining[k] || 0, leftToDeduct);
        remaining[k] -= take;
        leftToDeduct -= take;
      }
      breakdown.push(`선택(${group.label}) ${used}/${group.count}`);
    }

    return {
      text: specText,
      matched,
      total: parsed.total,
      label: `${matched}/${parsed.total}`,
      detail: breakdown.join(" · "),
    };
  }
}
