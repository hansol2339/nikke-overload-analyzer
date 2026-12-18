/**
 * @fileoverview Parses raw Blablalink payloads or pre-aggregated rows into OverloadRoster.
 */

import { NikkeOverloadRecord, OverloadRoster } from "../models/NikkeOverload.js";

export class DataParserService {
  /**
   * Accepts either a JSON string or an already-parsed object and normalizes it into an OverloadRoster.
   * @param {string | object} input
   * @returns {OverloadRoster}
   */
  static parse(input) {
    const data = typeof input === "string" ? DataParserService._parseJson(input) : input;
    if (!data || typeof data !== "object") {
      throw new Error("유효한 JSON 객체 형식이 아닙니다.");
    }

    if (Array.isArray(data)) {
      return DataParserService._fromCompactRows(data, Date.now(), null);
    }

    if (Array.isArray(data.rows)) {
      return DataParserService._fromCompactRows(
        data.rows,
        Number(data.ts) || Date.now(),
        data.meta || null
      );
    }

    if (Array.isArray(data.ds) && data.em && typeof data.em === "object") {
      return DataParserService._fromRawBlablalink(data);
    }

    throw new Error(
      "지원하지 않는 데이터 구조입니다. ({ rows: [...] } 또는 { ds: [...], em: {...} } 필요)"
    );
  }

  static _parseJson(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) {
      throw new Error("입력된 데이터가 비어 있습니다.");
    }
    try {
      return JSON.parse(trimmed);
    } catch (err) {
      throw new Error(`JSON 파싱 실패: ${err.message}`);
    }
  }

  static _fromCompactRows(rows, timestamp, meta) {
    const records = rows
      .filter((row) => row && typeof row === "object" && row.n)
      .map((row) => NikkeOverloadRecord.fromCompactRow(row));
    return new OverloadRoster(records, timestamp, meta);
  }

  static _fromRawBlablalink(raw) {
    const { ds, em, dc = [], ts, meta = null } = raw;
    const sortedByCombat = [...ds].sort((a, b) => (b.combat || 0) - (a.combat || 0));
    const metaByCode = {};

    sortedByCombat.forEach((detail, index) => {
      metaByCode[detail.name_code] = dc[index] || {
        n: detail.name || `ID_${detail.name_code}`,
        lv: detail.lv || 1,
      };
    });

    const records = [];
    for (const detail of ds) {
      const charMeta = metaByCode[detail.name_code];
      const record = NikkeOverloadRecord.fromRawCharacter(detail, em, charMeta);
      if (record) records.push(record);
    }

    const mergedMeta = {
      ...(meta && typeof meta === "object" ? meta : {}),
      ...(dc.length > 0 && dc.length !== ds.length
        ? { domMismatch: true, domCount: dc.length, apiCount: ds.length }
        : {}),
    };

    return new OverloadRoster(
      records,
      Number(ts) || Date.now(),
      Object.keys(mergedMeta).length > 0 ? mergedMeta : null
    );
  }
}
