/**
 * @fileoverview Developer-readable OOP source of the Blablalink Overload Extractor bookmarklet.
 *
 * Notice:
 * - Zero hardcoded user IDs (`intl_open_id` / `nikke_area_id`).
 * - Resolves identity dynamically via Chain of Responsibility:
 *   1) URL query/hash -> 2) Blablalink profile API -> 3) document.cookie
 *   4) localStorage/sessionStorage scan -> 5) local cache -> 6) interactive fallback prompt.
 * - Uses synchronous `window.open` prior to async fetches to bypass browser popup blockers.
 * - Compresses aggregated rows with native `CompressionStream("deflate-raw")` into `#d=...`.
 *
 * The minified bookmarklet served by the web app is dynamically built in:
 *   `src/services/BookmarkletFactory.js`
 */

class IdentityResolver {
  static CACHE_KEY = "__nk_overload_identity__";
  static DEFAULT_AREA_ID = 83;

  constructor(headers) {
    this.headers = headers;
  }

  /**
   * Resolves { intl_open_id, nikke_area_id } without hardcoded account credentials.
   * @returns {Promise<{ intl_open_id: string, nikke_area_id: number } | null>}
   */
  async resolve() {
    let openId = null;
    let areaId = null;

    // 1. URL Query / Hash parameters
    const fromUrl = this._fromUrl();
    openId = fromUrl.openId;
    areaId = fromUrl.areaId;

    // 2. Blablalink logged-in user endpoints
    if (!openId) {
      const fromApi = await this._fromUserEndpoints();
      openId = fromApi.openId || openId;
      areaId = areaId || fromApi.areaId;
    }

    // 3. document.cookie
    if (!openId) {
      const fromCookie = this._fromCookies();
      openId = fromCookie.openId || openId;
      areaId = areaId || fromCookie.areaId;
    }

    // 4. localStorage / sessionStorage recursive scan
    if (!openId) {
      const fromStorage = this._fromWebStorage();
      openId = fromStorage.openId || openId;
      areaId = areaId || fromStorage.areaId;
    }

    // 5. Previously cached manual entry
    if (!openId) {
      const fromCache = this._fromCache();
      openId = fromCache.openId || openId;
      areaId = areaId || fromCache.areaId;
    }

    // 6. Interactive prompt fallback (accepts full Blablalink profile URL or numeric ID)
    if (!openId) {
      const fromPrompt = this._fromPrompt();
      if (!fromPrompt) return null;
      openId = fromPrompt.openId;
      areaId = areaId || fromPrompt.areaId;
    }

    const identity = {
      intl_open_id: String(openId),
      nikke_area_id: Number(areaId || IdentityResolver.DEFAULT_AREA_ID),
    };

    try {
      localStorage.setItem(IdentityResolver.CACHE_KEY, JSON.stringify(identity));
    } catch (_) {}

    return identity;
  }

  clearCache() {
    try {
      localStorage.removeItem(IdentityResolver.CACHE_KEY);
    } catch (_) {}
  }

  _fromUrl() {
    const qs = new URLSearchParams(location.search);
    const hq = location.hash.includes("?")
      ? new URLSearchParams(location.hash.split("?")[1])
      : null;

    let openId = null;
    for (const key of ["intl_open_id", "openid", "open_id", "uid"]) {
      const v = qs.get(key) || hq?.get(key);
      if (v && /^\d{8,}$/.test(v.trim())) {
        openId = v.trim();
        break;
      }
    }
    const rawArea = qs.get("nikke_area_id") || qs.get("area_id") || hq?.get("nikke_area_id");
    const areaId = rawArea && /^\d+$/.test(rawArea) ? Number(rawArea) : null;
    return { openId, areaId };
  }

  async _fromUserEndpoints() {
    const endpoints = [
      "https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo",
      "https://api.blablalink.com/api/game/proxy/Game/GetUserProfile",
    ];
    for (const url of endpoints) {
      try {
        const json = await fetch(url, {
          method: "POST",
          headers: this.headers,
          credentials: "include",
          body: "{}",
        }).then((r) => r.json());
        const found = this._deepFind(json);
        if (found.openId) return found;
      } catch (_) {}
    }
    return { openId: null, areaId: null };
  }

  _fromCookies() {
    const mOpen = document.cookie.match(/(?:^|;\s*)(?:game_openid|intl_open_id|openid)=([^;]+)/i);
    const mArea = document.cookie.match(/(?:^|;\s*)(?:nikke_area_id|game_area_id|area_id)=(\d+)/i);
    const openId = mOpen && /^\d{8,}$/.test(decodeURIComponent(mOpen[1]))
      ? decodeURIComponent(mOpen[1])
      : null;
    const areaId = mArea ? Number(mArea[1]) : null;
    return { openId, areaId };
  }

  _fromWebStorage() {
    let openId = null;
    let areaId = null;
    for (const store of [localStorage, sessionStorage]) {
      try {
        for (let i = 0; i < store.length; i++) {
          const key = store.key(i);
          if (key === IdentityResolver.CACHE_KEY) continue;
          const raw = store.getItem(key);
          if (!raw || (!raw.includes("open_id") && !raw.includes("openid") && !raw.includes("area_id"))) {
            continue;
          }
          try {
            const found = this._deepFind(JSON.parse(raw));
            if (found.openId && !openId) openId = found.openId;
            if (found.areaId && !areaId) areaId = found.areaId;
          } catch (_) {}
        }
      } catch (_) {}
    }
    return { openId, areaId };
  }

  _fromCache() {
    try {
      const cached = JSON.parse(localStorage.getItem(IdentityResolver.CACHE_KEY) || "null");
      if (cached?.intl_open_id) {
        return {
          openId: String(cached.intl_open_id),
          areaId: cached.nikke_area_id ? Number(cached.nikke_area_id) : null,
        };
      }
    } catch (_) {}
    return { openId: null, areaId: null };
  }

  _fromPrompt() {
    const input = prompt(
      "유저 ID를 자동 감지하지 못했습니다.\n블라블라링크 프로필 URL 또는 숫자 ID(intl_open_id)를 입력하세요:"
    );
    if (!input) return null;
    const mOpen = input.match(/(?:intl_open_id|openid|open_id)=(\d+)/i) || input.match(/(\d{10,})/);
    if (!mOpen) {
      alert("올바른 프로필 URL 또는 숫자 ID를 찾을 수 없습니다.");
      return null;
    }
    const mArea = input.match(/(?:nikke_area_id|area_id)=(\d+)/i);
    return { openId: mOpen[1], areaId: mArea ? Number(mArea[1]) : null };
  }

  _deepFind(obj, visited = new Set()) {
    const result = { openId: null, areaId: null };
    const walk = (node) => {
      if (!node || typeof node !== "object" || visited.has(node)) return;
      visited.add(node);
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      for (const [k, v] of Object.entries(node)) {
        const lk = k.toLowerCase();
        if (!result.openId && ["intl_open_id", "openid", "open_id", "game_openid"].includes(lk) && /^\d{8,}$/.test(String(v || ""))) {
          result.openId = String(v);
        }
        if (!result.areaId && ["nikke_area_id", "area_id", "game_area_id"].includes(lk) && /^\d{1,4}$/.test(String(v || ""))) {
          result.areaId = Number(v);
        }
        if (v && typeof v === "object") walk(v);
      }
    };
    walk(obj);
    return result;
  }
}

class BlablalinkApiClient {
  static BASE_URL = "https://api.blablalink.com/api/game/proxy/Game/";

  constructor(headers) {
    this.headers = headers;
  }

  async post(action, body) {
    const res = await fetch(`${BlablalinkApiClient.BASE_URL}${action}`, {
      method: "POST",
      headers: this.headers,
      credentials: "include",
      body: JSON.stringify(body),
    });
    return res.json();
  }

  async fetchAllCharacterData(identity) {
    const listRes = await this.post("GetUserCharacters", identity);
    const list = this._findCharacterArray(listRes?.data) || [];
    if (!list.length) return null;

    const codes = list.map((c) => Number(c.name_code));
    const details = [];
    const effectMap = {};

    for (let i = 0; i < codes.length; i += 50) {
      const res = await this.post("GetUserCharacterDetails", {
        ...identity,
        name_codes: codes.slice(i, i + 50),
      });
      if (res?.data?.character_details) {
        details.push(...res.data.character_details);
      }
      for (const eff of res?.data?.state_effects || []) {
        const fn = eff.function_details?.[0];
        if (fn) {
          effectMap[eff.id] = {
            t: fn.function_type,
            v: Math.abs(fn.function_value) / 100,
            l: fn.level || 0,
          };
        }
      }
    }

    return { details, effectMap };
  }

  _findCharacterArray(node) {
    if (Array.isArray(node) && node[0]?.name_code) return node;
    if (node && typeof node === "object") {
      return Object.values(node).map((v) => this._findCharacterArray(v)).find(Boolean) || null;
    }
    return null;
  }
}

class DomMetadataScraper {
  static scrapeCards() {
    return [...document.querySelectorAll("div")]
      .filter((el) => {
        const text = el.innerText || "";
        const width = el.getBoundingClientRect().width;
        return text.includes("LV.") && text.length < 45 && el.querySelector("img") && width > 60 && width < 250;
      })
      .map((el) => {
        const lines = el.innerText.split("\n").map((s) => s.trim()).filter(Boolean);
        const lvMatch = el.innerText.match(/LV\.\s*(\d+)/);
        return { n: lines.at(-1), lv: lvMatch ? Number(lvMatch[1]) : 1 };
      })
      .filter((v, idx, arr) => v.n && arr.findIndex((x) => x.n === v.n) === idx);
  }
}

class OverloadAggregator {
  static OPTION_KEYS = ["head", "torso", "arm", "leg"].flatMap((p) =>
    [1, 2, 3].map((n) => `${p}_equip_option${n}_id`)
  );
  static STAT_MAP = {
    IncElementDmg: "el",
    StatAtk: "at",
    StatAmmoLoad: "am",
    StatChargeTime: "cs",
    StatChargeDamage: "cd",
    StatCritical: "cr",
    StatCriticalDamage: "cm",
    StatAccuracyCircle: "hi",
    StatDef: "df",
  };

  static aggregate(details, effectMap, domCards) {
    const metaMap = {};
    [...details]
      .sort((a, b) => (b.combat || 0) - (a.combat || 0))
      .forEach((d, idx) => {
        metaMap[d.name_code] = domCards[idx] || { n: `ID_${d.name_code}`, lv: d.lv || 1 };
      });

    const rows = [];
    for (const d of details) {
      const s = {
        el: { c: 0, v: 0, l: [] },
        at: { c: 0, v: 0, l: [] },
        am: { c: 0, v: 0 },
        cs: { c: 0, v: 0 },
        cd: { c: 0, v: 0 },
        cr: { c: 0, v: 0 },
        cm: { c: 0, v: 0 },
        hi: { c: 0, v: 0 },
        df: { c: 0, v: 0 },
      };

      let total = 0;
      for (const k of OverloadAggregator.OPTION_KEYS) {
        const eff = effectMap[d[k]];
        if (!eff) continue;
        total++;
        const bucket = s[OverloadAggregator.STAT_MAP[eff.t]];
        if (bucket) {
          bucket.c++;
          bucket.v += eff.v;
          if (bucket.l) bucket.l.push(eff.l);
        }
      }

      if (total > 0) {
        const meta = metaMap[d.name_code] || { n: `ID_${d.name_code}`, lv: d.lv || 1 };
        const row = {
          n: meta.n,
          lv: meta.lv,
          eaC: s.el.c + s.at.c,
          eaV: +(s.el.v + s.at.v).toFixed(2),
          elL: s.el.l.sort((a, b) => b - a).join("/") || "-",
          atL: s.at.l.sort((a, b) => b - a).join("/") || "-",
        };
        for (const k of Object.keys(s)) {
          row[`${k}C`] = s[k].c;
          row[`${k}V`] = +s[k].v.toFixed(2);
        }
        rows.push(row);
      }
    }

    return rows;
  }
}

class PayloadTransporter {
  static async compressToBase64Url(payload) {
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
    let binary = "";
    for (let i = 0; i < compressed.length; i += 0x8000) {
      binary += String.fromCharCode(...compressed.subarray(i, i + 0x8000));
    }
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  static async deliver(targetUrl, payload, preopenedWindow) {
    if (preopenedWindow && !preopenedWindow.closed && typeof CompressionStream !== "undefined") {
      const token = await PayloadTransporter.compressToBase64Url(payload);
      preopenedWindow.location.href = `${targetUrl}#d=${token}`;
      return;
    }
    if (preopenedWindow && !preopenedWindow.closed) preopenedWindow.close();
    await navigator.clipboard.writeText(JSON.stringify(payload));
    alert(`클립보드에 복사 완료 (${payload.rows.length}명). 웹앱의 수동 가져오기 창에 붙여넣으세요.`);
  }
}

export async function runExtractor(targetAppUrl) {
  if (!location.hostname.includes("blablalink.com")) {
    alert("블라블라링크(blablalink.com) 니케 도감 페이지에서 실행해 주세요.");
    return;
  }

  // Open window synchronously inside click gesture to avoid popup blocking
  const win = window.open("", "_blank");
  if (win) {
    win.document.title = "NIKKE 오버로드 수집 중...";
    win.document.body.innerHTML =
      '<div style="background:#0f111a;color:#e5e7eb;font-family:sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0"><p>블라블라링크에서 오버로드 데이터를 수집·압축하는 중입니다...</p></div>';
  }

  const headers = {
    "Content-Type": "application/json",
    "x-channel-type": "2",
    "x-language": "ko",
  };
  const resolver = new IdentityResolver(headers);
  const api = new BlablalinkApiClient(headers);

  try {
    const identity = await resolver.resolve();
    if (!identity) {
      if (win && !win.closed) win.close();
      return;
    }

    const fetched = await api.fetchAllCharacterData(identity);
    if (!fetched) {
      if (win && !win.closed) win.close();
      resolver.clearCache();
      alert("니케 목록 조회 실패 (로그인 상태 및 니케 도감 페이지를 확인해 주세요)");
      return;
    }

    const domCards = DomMetadataScraper.scrapeCards();
    const rows = OverloadAggregator.aggregate(fetched.details, fetched.effectMap, domCards);
    await PayloadTransporter.deliver(targetAppUrl, { v: 2, ts: Date.now(), rows }, win);
  } catch (err) {
    if (win && !win.closed) win.close();
    alert(`오류 발생: ${err?.message || err}`);
  }
}
