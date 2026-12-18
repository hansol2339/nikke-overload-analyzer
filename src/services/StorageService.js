/**
 * @fileoverview LocalStorage persistence and RFC-4180 CSV export services.
 */

import { STORAGE_KEYS, TABLE_COLUMNS } from "../config/constants.js";
import { NikkeOverloadRecord, OverloadRoster } from "../models/NikkeOverload.js";

export class StorageService {
  static save(roster) {
    try {
      localStorage.setItem(STORAGE_KEYS.ROSTER_DATA, JSON.stringify(roster.toPayload()));
      return true;
    } catch (err) {
      console.warn("로컬 스토리지 저장 실패:", err);
      return false;
    }
  }

  static load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.ROSTER_DATA);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.rows)) {
          const records = parsed.rows.map((row) => NikkeOverloadRecord.fromCompactRow(row));
          return new OverloadRoster(records, Number(parsed.ts) || Date.now(), parsed.meta || null);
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

  static clear() {
    try {
      localStorage.removeItem(STORAGE_KEYS.ROSTER_DATA);
      localStorage.removeItem(STORAGE_KEYS.LEGACY_ROWS);
    } catch (err) {
      console.warn("로컬 스토리지 초기화 실패:", err);
    }
  }
}

export class CsvExporter {
  static download(records, filename = CsvExporter._defaultFilename()) {
    if (!records || records.length === 0) {
      throw new Error("내보낼 데이터가 없습니다.");
    }

    const header = TABLE_COLUMNS.map((col) => CsvExporter._escape(col.label)).join(",");
    const body = records
      .map((record, index) =>
        TABLE_COLUMNS.map((col) =>
          CsvExporter._escape(
            col.key === "rowNum" ? index + 1 : (record[col.csvKey || col.key] ?? "")
          )
        ).join(",")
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

  static _escape(value) {
    let str = String(value);
    if (str.length > 1 && /^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  static _defaultFilename() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `nikke_overload_${y}${m}${d}.csv`;
  }
}
