/**
 * @fileoverview LocalStorage persistence and RFC-4180 CSV export services.
 */

import { STORAGE_KEYS, TABLE_COLUMNS } from "../config/constants.js";
import { NikkeOverloadRecord, OverloadRoster } from "../models/NikkeOverload.js";

export class StorageService {
  /**
   * Persists the roster into localStorage.
   * @param {OverloadRoster} roster
   */
  static save(roster) {
    localStorage.setItem(STORAGE_KEYS.ROSTER_DATA, JSON.stringify(roster.toPayload()));
  }

  /**
   * Loads the roster from localStorage (migrates legacy format if present).
   * @returns {OverloadRoster | null}
   */
  static load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ROSTER_DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.rows)) {
          const records = parsed.rows.map((row) => NikkeOverloadRecord.fromCompactRow(row));
          return new OverloadRoster(records, Number(parsed.ts) || Date.now());
        }
      }

      const legacy = localStorage.getItem(STORAGE_KEYS.LEGACY_ROWS);
      if (legacy) {
        const rows = JSON.parse(legacy);
        if (Array.isArray(rows)) {
          const records = rows.map((row) => NikkeOverloadRecord.fromCompactRow(row));
          const roster = new OverloadRoster(records, Date.now());
          StorageService.save(roster);
          return roster;
        }
      }
    } catch (err) {
      console.warn("로컬 스토리지 데이터 복원 실패:", err);
    }
    return null;
  }

  /**
   * Clears saved overload data from localStorage.
   */
  static clear() {
    localStorage.removeItem(STORAGE_KEYS.ROSTER_DATA);
    localStorage.removeItem(STORAGE_KEYS.LEGACY_ROWS);
  }
}

export class CsvExporter {
  /**
   * Exports sorted/filtered Nikke records as a UTF-8 BOM CSV file for Excel.
   * @param {NikkeOverloadRecord[]} records
   * @param {string} [filename]
   */
  static download(records, filename = CsvExporter._defaultFilename()) {
    if (!records || records.length === 0) {
      throw new Error("내보낼 데이터가 없습니다.");
    }

    const header = TABLE_COLUMNS.map((col) => CsvExporter._escape(col.label)).join(",");
    const body = records
      .map((record) =>
        TABLE_COLUMNS.map((col) => CsvExporter._escape(record[col.key] ?? "")).join(",")
      )
      .join("\n");

    const csvContent = `\uFEFF${header}\n${body}`;
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * @param {unknown} value
   * @returns {string}
   */
  static _escape(value) {
    const str = String(value);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  /**
   * @returns {string}
   */
  static _defaultFilename() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `nikke_overload_${y}${m}${d}.csv`;
  }
}
