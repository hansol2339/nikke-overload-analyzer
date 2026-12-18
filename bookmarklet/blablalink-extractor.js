/**
 * @fileoverview Developer-readable OOP source of the Blablalink Overload Extractor bookmarklet.
 *
 * Features:
 * - Scrapes DOM cards (name, level, element) BEFORE opening a new tab.
 * - Extracts character element from Blablalink API (`element_id`/`element`) and card DOM icon.
 * - Validates `/shiftyspad/nikke-list` card presence before starting API calls.
 * - Supports Base64-encoded `openid` URL parameters.
 * - Zero hardcoded user IDs or cookies.
 */

class ElementDetector {
  static parse(value) {
    if (!value) return "";
    const str = String(value).toLowerCase();
    if (/100001|fire|작열/.test(str)) return "작열";
    if (/200001|water|수냉/.test(str)) return "수냉";
    if (/300001|wind|풍압/.test(str)) return "풍압";
    if (/400001|electr|전격/.test(str)) return "전격";
    if (/500001|iron|철갑/.test(str)) return "철갑";
    return "";
  }
}

class IdentityResolver {
  static CACHE_KEY = "__nk_overload_identity__";
  static DEFAULT_AREA_ID = 83;

  constructor(headers) {
    this.headers = headers;
  }

  static parseId(raw) {
    if (!raw) return null;
    const str = decodeURIComponent(String(raw)).trim();
    if (/^\d{8,}$/.test(str)) return str;
    try {
      const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
      const decoded = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="));
      const match = decoded.match(/(\d{8,})$/);
      if (match) return match[1];
    } catch (_) {}
    return null;
  }

  async resolve() {
    let openId = null;
    let areaId = null;

    const fromUrl = this._fromUrl();
    openId = fromUrl.openId;
    areaId = fromUrl.areaId;

    if (!openId) {
      const fromApi = await this._fromUserEndpoints();
      openId = fromApi.openId || openId;
      areaId = areaId || fromApi.areaId;
    }

    if (!openId) {
      const fromCookie = this._fromCookies();
      openId = fromCookie.openId || openId;
      areaId = areaId || fromCookie.areaId;
    }

    if (!openId) {
      const fromStorage = this._fromWebStorage();
      openId = fromStorage.openId || openId;
      areaId = areaId || fromStorage.areaId;
    }

    if (!openId) {
      const fromCache = this._fromCache();
      openId = fromCache.openId || openId;
      areaId = areaId || fromCache.areaId;
    }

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
      const pid = IdentityResolver.parseId(qs.get(key) || hq?.get(key));
      if (pid) {
        openId = pid;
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
    const openId = mOpen ? IdentityResolver.parseId(mOpen[1]) : null;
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
    const mParam = input.match(/(?:intl_open_id|openid|open_id)=([^&\s]+)/i);
    const openId =
      IdentityResolver.parseId(mParam ? mParam[1] : input) || input.match(/(\d{10,})/)?.[1] || null;
    if (!openId) {
      alert("올바른 프로필 URL 또는 숫자 ID를 찾을 수 없습니다.");
      return null;
    }
    const mArea = input.match(/(?:nikke_area_id|area_id)=(\d+)/i);
    return { openId, areaId: mArea ? Number(mArea[1]) : null };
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
        if (!result.openId && ["intl_open_id", "openid", "open_id", "game_openid"].includes(lk)) {
          const pid = IdentityResolver.parseId(v);
          if (pid) result.openId = pid;
        }
        if (
          !result.areaId &&
          ["nikke_area_id", "area_id", "game_area_id"].includes(lk) &&
          /^\d{1,4}$/.test(String(v || ""))
        ) {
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

    const charMap = {};
    list.forEach((c) => {
      charMap[c.name_code] = c;
    });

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

    return { charMap, details, effectMap };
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
        return text.includes("LV.") && text.length < 60 &&
