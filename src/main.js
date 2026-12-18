/**
 * @fileoverview Main application controller orchestrating models, services, and UI views.
 */

import { BLABLALINK_CONFIG, FILTER_TYPES } from "./config/constants.js";
import { OverloadRoster } from "./models/NikkeOverload.js";
import { CodecService } from "./services/CodecService.js";
import { DataParserService } from "./services/DataParserService.js";
import { RecommendationService } from "./services/RecommendationService.js";
import { StorageService, CsvExporter } from "./services/StorageService.js";
import { BookmarkletFactory } from "./services/BookmarkletFactory.js";
import {
  ToastNotifier,
  StatsSummaryView,
  OverloadTableView,
  ImportModalView,
} from "./ui/DashboardView.js";

export class NikkeOverloadApp {
  constructor() {
    this.roster = new OverloadRoster();
    this.state = {
      query: "",
      filterType: FILTER_TYPES.ALL,
      sortKey: "elC",
      ascending: false,
    };

    this.bookmarkletUri = BookmarkletFactory.buildUri();

    this.toast = new ToastNotifier(document.getElementById("toastContainer"));
    this.statsView = new StatsSummaryView();
    this.tableView = new OverloadTableView({
      onSort: (key) => this.handleSort(key),
    });
    this.importView = new ImportModalView({
      onImportJson: (text) => this.handleManualImport(text),
      onCopyBookmarklet: () => this.handleCopyBookmarklet(),
    });

    this.importView.setBookmarkletUri(this.bookmarkletUri);
    this._bindControls();
    this._bindPostMessageReceiver();
  }

  /**
   * Initializes application state: Recommendation JSON -> URL hash -> localStorage.
   */
  async init() {
    if (window.lucide) {
      window.lucide.createIcons();
    }

    await RecommendationService.load();

    const loadedFromHash = await this._tryLoadFromHash();
    if (!loadedFromHash) {
      const saved = StorageService.load();
      if (saved && !saved.isEmpty()) {
        this.roster = saved;
        this.importView.hide();
      }
    }

    this.render();
    this._notifyOpenerReady();
  }

  _bindControls() {
    this.btnOpenImport = document.getElementById("btnOpenImport");
    this.btnShareLink = document.getElementById("btnShareLink");
    this.btnExportCsv = document.getElementById("btnExportCsv");
    this.btnClearData = document.getElementById("btnClearData");
    this.searchInput = document.getElementById("searchNikke");
    this.filterSelect = document.getElementById("filterOption");

    this.btnOpenImport.addEventListener("click", () => this.importView.show());
    this.btnShareLink.addEventListener("click", () => this.handleShareLink());
    this.btnExportCsv.addEventListener("click", () => this.handleExportCsv());
    this.btnClearData.addEventListener("click", () => this.handleClearData());

    this.searchInput.addEventListener("input", (e) => {
      this.state.query = e.target.value;
      this.render();
    });

    this.filterSelect.addEventListener("change", (e) => {
      this.state.filterType = e.target.value;
      this.render();
    });

    window.addEventListener("hashchange", () => {
      this._tryLoadFromHash().then((ok) => {
        if (ok) this.render();
      });
    });
  }

  _bindPostMessageReceiver() {
    window.addEventListener("message", (event) => {
      if (!BLABLALINK_CONFIG.ALLOWED_ORIGINS.includes(event.origin)) return;
      if (event.data?.type !== "NIKKE_DATA" || !event.data.payload) return;

      try {
        this._applyRoster(DataParserService.parse(event.data.payload));
        this.render();
        this.toast.show(`블라블라링크에서 ${this.roster.size}명 데이터를 수신했습니다.`, "success");
        this._warnIfDomMismatch();
      } catch (err) {
        this.toast.show(`수신 데이터 처리 오류: ${err.message}`, "error");
      }
    });
  }

  _notifyOpenerReady() {
    if (window.opener) {
      for (const origin of BLABLALINK_CONFIG.ALLOWED_ORIGINS) {
        try {
          window.opener.postMessage({ type: "NIKKE_APP_READY" }, origin);
        } catch (_) {}
      }
    }
  }

  async _tryLoadFromHash() {
    const token = CodecService.extractHashToken(window.location.hash);
    if (!token) return false;

    try {
      const payload = await CodecService.decompress(token);
      const roster = DataParserService.parse(payload);
      this._applyRoster(roster);
      this.toast.show(`URL 데이터 로드 완료 (${roster.size}명)`, "success");
      this._warnIfDomMismatch();
      return true;
    } catch (err) {
      console.error("URL 해시 데이터 복원 실패:", err);
      this.toast.show("공유/전달 URL 데이터가 손상되었거나 지원되지 않는 형식입니다.", "error");
      return false;
    }
  }

  _warnIfDomMismatch() {
    const meta = this.roster.meta;
    if (meta?.domMismatch) {
      this.toast.show(
        `화면 카드(${meta.domCount}명)와 API 니케 수(${meta.apiCount}명)가 다릅니다. 도감 필터/정렬을 기본값(전투력 내림차순)으로 두고 다시 실행해 주세요.`,
        "info"
      );
    }
  }

  _applyRoster(roster) {
    this.roster = roster;
    StorageService.save(roster);
    this.importView.clearInput();
    this.importView.hide();
  }

  handleManualImport(rawText) {
    try {
      const roster = DataParserService.parse(rawText);
      if (roster.isEmpty()) {
        this.toast.show("오버로드 옵션이 장착된 니케를 찾지 못했습니다.", "error");
        return;
      }
      this._applyRoster(roster);
      this.render();
      this.toast.show(`${roster.size}명의 오버로드 데이터를 저장했습니다.`, "success");
      this._warnIfDomMismatch();
    } catch (err) {
      this.toast.show(err.message, "error");
    }
  }

  async handleCopyBookmarklet() {
    try {
      await navigator.clipboard.writeText(this.bookmarkletUri);
      this.toast.show("북마크릿 코드가 클립보드에 복사되었습니다.", "success");
    } catch (_) {
      this.importView.codeInput.select();
      document.execCommand("copy");
      this.toast.show("북마크릿 코드가 복사되었습니다.", "success");
    }
  }

  async handleShareLink() {
    if (this.roster.isEmpty()) return;
    try {
      const shareUrl = await CodecService.buildShareUrl(window.location.href, this.roster);
      await navigator.clipboard.writeText(shareUrl);
      this.toast.show("현재 오버로드 표의 공유 링크가 클립보드에 복사되었습니다!", "success");
    } catch (err) {
      this.toast.show(`공유 링크 생성 실패: ${err.message}`, "error");
    }
  }

  handleExportCsv() {
    try {
      const visibleRecords = this.roster.query(this.state);
      CsvExporter.download(visibleRecords);
      this.toast.show(`CSV 파일(${visibleRecords.length}명)을 다운로드했습니다.`, "success");
    } catch (err) {
      this.toast.show(err.message, "error");
    }
  }

  handleClearData() {
    if (this.roster.isEmpty()) return;
    if (!window.confirm("저장된 로컬 오버로드 데이터를 모두 삭제할까요?")) return;

    StorageService.clear();
    this.roster = new OverloadRoster();
    if (window.location.hash.startsWith(CodecService.HASH_PREFIX)) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    this.importView.show();
    this.render();
    this.toast.show("로컬 데이터가 초기화되었습니다.", "info");
  }

  handleSort(key) {
    if (this.state.sortKey === key) {
      this.state.ascending = !this.state.ascending;
    } else {
      this.state.sortKey = key;
      this.state.ascending = false;
    }
    this.render();
  }

  render() {
    const hasRoster = !this.roster.isEmpty();
    const visibleRecords = this.roster.query(this.state);

    this.btnShareLink.disabled = !hasRoster;
    this.btnExportCsv.disabled = !hasRoster;
    this.btnClearData.disabled = !hasRoster;

    this.statsView.render(
      this.roster.getSummary(visibleRecords),
      this.roster.updatedAt,
      hasRoster,
      this.roster.meta
    );
    this.tableView.render(visibleRecords, {
      sortKey: this.state.sortKey,
      ascending: this.state.ascending,
      hasRoster,
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const app = new NikkeOverloadApp();
  app.init();
});
