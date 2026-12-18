/**
 * @fileoverview Modular UI view components (ToastNotifier, StatsSummaryView, OverloadTableView, ImportModalView).
 */

import { TABLE_COLUMNS } from "../config/constants.js";

export class ToastNotifier {
  constructor(containerEl) {
    this.container = containerEl;
  }

  show(message, type = "info") {
    const palette = {
      info: "bg-slate-800 border-slate-700 text-slate-100",
      success: "bg-emerald-950/90 border-emerald-700 text-emerald-200",
      error: "bg-rose-950/90 border-rose-700 text-rose-200",
    };

    const toast = document.createElement("div");
    toast.className = `toast-enter px-4 py-3 rounded-xl border text-sm font-medium shadow-xl backdrop-blur-md ${palette[type] || palette.info}`;
    toast.textContent = message;
    this.container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add("opacity-0", "translate-y-2", "transition-all", "duration-300");
      setTimeout(() => toast.remove(), 300);
    }, 3200);
  }
}

export class StatsSummaryView {
  constructor() {
    this.section = document.getElementById("statsSection");
    this.elNikkeCount = document.getElementById("statNikkeCount");
    this.elTotalLines = document.getElementById("statTotalOptions");
    this.elElCount = document.getElementById("statElCount");
    this.elAtCount = document.getElementById("statAtCount");
    this.elUpdatedAt = document.getElementById("lastUpdatedBadge");
  }

  render(summary, updatedAt, hasData) {
    if (!hasData) {
      this.section.classList.add("hidden");
      if (this.elUpdatedAt) this.elUpdatedAt.classList.add("hidden");
      return;
    }

    this.section.classList.remove("hidden");
    this.elNikkeCount.textContent = `${summary.nikkeCount}명`;
    this.elTotalLines.textContent = `${summary.totalLines}줄`;
    this.elElCount.textContent = `${summary.elCount}명`;
    this.elAtCount.textContent = `${summary.atCount}명`;

    if (this.elUpdatedAt && updatedAt) {
      const formatted = new Date(updatedAt).toLocaleString("ko-KR", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
      this.elUpdatedAt.textContent = `동기화: ${formatted}`;
      this.elUpdatedAt.classList.remove("hidden");
    }
  }
}

export class OverloadTableView {
  constructor({ onSort }) {
    this.theadRow = document.getElementById("tableHeadRow");
    this.tbody = document.getElementById("tableBody");
    this.sortStatusEl = document.getElementById("sortStatus");
    this.onSort = onSort;

    this._renderHeader();
  }

  _renderHeader() {
    const groupTextClass = {
      base: "text-gray-300",
      rec: "text-cyan-400",
      ea: "text-purple-400",
      el: "text-rose-400",
      at: "text-amber-400",
      am: "text-blue-400",
      sub: "text-gray-400",
    };

    this.theadRow.innerHTML = TABLE_COLUMNS.map((col) => {
      const sticky = col.sticky
        ? "sticky left-0 z-20 bg-[#191e2b] text-left min-w-[130px] px-4"
        : col.key === "recText"
          ? "text-left px-3"
          : "text-center px-2.5";
      const border = col.borderRight ? "border-r border-gray-800" : "";
      const color = groupTextClass[col.group] || "text-gray-400";
      return `<th data-k="${col.key}" class="py-3.5 ${sticky} ${border} ${color} cursor-pointer select-none hover:bg-gray-800/70 transition-colors whitespace-nowrap">${col.label} <span class="sort-icon opacity-40">↕</span></th>`;
    }).join("");

    this.theadRow.querySelectorAll("th[data-k]").forEach((th) => {
      th.addEventListener("click", () => this.onSort(th.dataset.k));
    });
  }

  render(records, { sortKey, ascending, hasRoster }) {
    this._updateSortIndicators(sortKey, ascending);

    if (!hasRoster) {
      this.tbody.innerHTML = `
        <tr>
          <td colspan="${TABLE_COLUMNS.length}" class="py-14 text-center text-gray-500">
            데이터가 없습니다. 상단 <strong class="text-indigo-400">북마크릿 / 가져오기</strong> 패널에서 데이터를 불러오거나 샘플 데이터를 체험해 보세요.
          </td>
        </tr>`;
      return;
    }

    if (records.length === 0) {
      this.tbody.innerHTML = `
        <tr>
          <td colspan="${TABLE_COLUMNS.length}" class="py-12 text-center text-gray-500">
            검색 및 필터 조건에 맞는 니케가 없습니다.
          </td>
        </tr>`;
      return;
    }

    this.tbody.innerHTML = records.map((row) => this._renderRow(row)).join("");
  }

  _updateSortIndicators(sortKey, ascending) {
    const colMeta = TABLE_COLUMNS.find((c) => c.key === sortKey);
    if (this.sortStatusEl && colMeta) {
      this.sortStatusEl.textContent = `${colMeta.label} (${ascending ? "오름차순" : "내림차순"})`;
    }

    this.theadRow.querySelectorAll("th[data-k]").forEach((th) => {
      const icon = th.querySelector(".sort-icon");
      if (!icon) return;
      if (th.dataset.k === sortKey) {
        icon.textContent = ascending ? "↑" : "↓";
        icon.classList.remove("opacity-40");
        icon.classList.add("text-indigo-300", "opacity-100");
      } else {
        icon.textContent = "↕";
        icon.classList.remove("text-indigo-300", "opacity-100");
        icon.classList.add("opacity-40");
      }
    });
  }

  _renderRow(record) {
    const groupCellClass = {
      ea: "text-purple-300 bg-purple-950/20",
      el: "text-rose-300 bg-rose-950/20",
      at: "text-amber-300 bg-amber-950/20",
      am: "text-blue-300 bg-blue-950/20",
      sub: "text-gray-300",
    };

    const cells = TABLE_COLUMNS.map((col) => {
      const rawVal = record[col.key];
      const border = col.borderRight ? "border-r border-gray-800" : "";

      if (col.key === "n") {
        return `<td class="py-2.5 px-4 font-semibold text-white sticky left-0 z-10 bg-[#141824] border-r border-gray-800/60 whitespace-nowrap">${this._escapeHtml(rawVal)}</td>`;
      }
      if (col.key === "lv") {
        const lvColor = rawVal > 1 ? "text-emerald-400 font-medium" : "text-gray-500";
        return `<td class="py-2.5 px-2.5 text-center ${lvColor} ${border}">${rawVal}</td>`;
      }
      if (col.key === "recText") {
        if (!rawVal || rawVal === "-") {
          return `<td class="py-2.5 px-3 text-center text-gray-600 bg-cyan-950/10 whitespace-nowrap">-</td>`;
        }
        const chips = rawVal
          .split("·")
          .map((part) => {
            const txt = this._escapeHtml(part.trim());
            const isFlex = txt.includes("중");
            const tone = isFlex
              ? "bg-slate-800/90 text-slate-300 border-slate-700"
              : "bg-cyan-950/60 text-cyan-200 border-cyan-800/70";
            return `<span class="inline-block px-1.5 py-0.5 rounded border text-[11px] leading-tight ${tone}">${txt}</span>`;
          })
          .join(" ");
        return `<td class="py-2 px-3 text-left bg-cyan-950/10 whitespace-nowrap">${chips}</td>`;
      }
      if (col.key === "recMatch") {
        if (record.recMatch < 0) {
          return `<td class="py-2.5 px-2.5 text-center text-gray-600 bg-cyan-950/10 ${border}">-</td>`;
        }
        const ratio = record.recTotal > 0 ? record.recMatch / record.recTotal : 0;
        let badgeStyle = "text-gray-300 bg-gray-800/80 border-gray-700";
        if (record.recMatch >= record.recTotal) {
          badgeStyle = "text-emerald-200 bg-emerald-950/80 border-emerald-600";
        } else if (ratio >= 0.8) {
          badgeStyle = "text-cyan-200 bg-cyan-950/80 border-cyan-700";
        } else if (ratio >= 0.6) {
          badgeStyle = "text-amber-200 bg-amber-950/80 border-amber-700";
        }
        return `<td class="py-2.5 px-2.5 text-center bg-cyan-950/10 whitespace-nowrap ${border}" title="${this._escapeHtml(record.recDetail)}"><span class="inline-block px-2 py-0.5 rounded-md border font-bold text-[11px] ${badgeStyle}">${this._escapeHtml(record.recMatchLabel)}</span></td>`;
      }

      let display = "-";
      if (col.mono) {
        display = this._escapeHtml(rawVal || "-");
      } else if (col.isPercent) {
        display = rawVal ? `${rawVal}%` : "-";
      } else {
        display = rawVal ? String(rawVal) : "-";
      }

      const bgText = groupCellClass[col.group] || "text-gray-300";
      const weight = col.bold ? "font-bold" : "";
      const mono = col.mono ? "font-mono text-[11px]" : "";
      const dim = display === "-" ? "text-gray-600" : "";

      return `<td class="py-2.5 px-2.5 text-center whitespace-nowrap ${bgText} ${weight} ${mono} ${dim} ${border}">${display}</td>`;
    }).join("");

    return `<tr class="hover:bg-gray-800/40 transition-colors border-b border-gray-800/50">${cells}</tr>`;
  }

  _escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}

export class ImportModalView {
  constructor({ onImportJson, onLoadDemo, onCopyBookmarklet }) {
    this.panel = document.getElementById("importPanel");
    this.closeBtn = document.getElementById("btnCloseImport");
    this.dragLink = document.getElementById("bookmarkletDragLink");
    this.codeInput = document.getElementById("bookmarkletCode");
    this.copyBtn = document.getElementById("btnCopyBookmarklet");
    this.jsonTextarea = document.getElementById("jsonInput");
    this.fileInput = document.getElementById("jsonFileInput");
    this.submitBtn = document.getElementById("btnProcessData");
    this.demoBtn = document.getElementById("btnLoadDemo");

    this.closeBtn.addEventListener("click", () => this.hide());
    this.copyBtn.addEventListener("click", () => onCopyBookmarklet());
    this.demoBtn.addEventListener("click", () => onLoadDemo());
    this.submitBtn.addEventListener("click", () => onImportJson(this.jsonTextarea.value));

    this.fileInput.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const content = await file.text();
      this.jsonTextarea.value = content;
      onImportJson(content);
      this.fileInput.value = "";
    });
  }

  setBookmarkletUri(uri) {
    this.dragLink.href = uri;
    this.codeInput.value = uri;
  }

  show() {
    this.panel.classList.remove("hidden");
    this.closeBtn.classList.remove("hidden");
  }

  hide() {
    this.panel.classList.add("hidden");
  }

  clearInput() {
    this.jsonTextarea.value = "";
  }
}
