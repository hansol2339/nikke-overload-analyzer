/**
 * @fileoverview Developer-readable OOP source of the Blablalink Overload Extractor bookmarklet.
 *
 * Features:
 * - Scrapes DOM cards (name, level, element) BEFORE opening a new tab.
 * - Extracts character element from Blablalink API (`element_id`/`element`) and card DOM icon.
 * - Validates `/shiftyspad/nikke-list` card presence before starting API calls.
 * - Prioritizes `uid` over `openid` in `?uid=<target>&openid=<viewer>` links so viewing
 *   another player's ShiftyPad always targets the viewed account, not the logged-in viewer.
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
  static URL_ID_KEYS = ["uid", "openuid", "intl_open_id", "intl_openid", "openid", "open_id"];

  constructor(headers) {
    this.headers = headers;
  }

  static parseId(raw) {
    if (!raw) return null;
    let str = String(raw).trim();
    for (let i = 0; i < 2; i++) {
      try {
        const decoded = decodeURIComponent(str);
        if (decoded === str) break;
        str = decoded;
      } catch (_) {
        break;
      }
    }
    str = str.trim();
    if (/^\d{8,}$/.test(str)) return str;

    const dashTail = str.match(/(\d{8,})$/);
    if (dashTail && /^\d+-\d{8,}$/.test(str)) return dashTail[1];

    try {
      const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
      const decoded = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="));
      const matches = decoded.match(/\d{8,}/g);
      if (matches && matches.length > 0) return matches.at(-1);
    } catch (_) {}
    return null;
  }

  async resolve() {
    const fromUrl = this._fromUrl();
    let openId = fromUrl.openId;
    let areaId = fromUrl.areaId;
    const fromUrlParam = fromUrl.hasParam;

    if (!openId && !fromUrlParam) {
      const fromApi = await this._fromUserEndpoints();
      openId = fromApi.openId || openId;
      areaId = areaId || fromApi.areaId;
    }

    if (!openId && !fromUrlParam) {
      const fromCookie = this._fromCookies();
      openId = fromCookie.openId || openId;
      areaId = areaId || fromCookie.areaId;
    }

    if (!openId && !fromUrlParam) {
      const fromStorage = this._fromWebStorage();
      openId = fromStorage.openId || openId;
      areaId = areaId || fromStorage.areaId;
    }

    if (!openId) {
      const cached = fromUrlParam ? null : this._fromCache();
      const fromPrompt = this._fromPrompt(fromUrlParam, cached?.openId || "");
      if (!fromPrompt) return null;
      openId = fromPrompt.openId;
      areaId = areaId || fromPrompt.areaId || cached?.areaId || null;
    }

    const identity = {
      intl_open_id: String(openId),
      nikke_area_id: Number(areaId || IdentityResolver.DEFAULT_AREA_ID),
    };

    if (!fromUrlParam) {
      try {
        localStorage.setItem(IdentityResolver.CACHE_KEY, JSON.stringify(identity));
      } catch (_) {}
    }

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
    let hasParam = false;
    for (const key of IdentityResolver.URL_ID_KEYS) {
      const raw = qs.get(key) || hq?.get(key);
      if (raw) {
        hasParam = true;
        const pid = IdentityResolver.parseId(raw);
        if (pid) {
          openId = pid;
          break;
        }
      }
    }
    const rawArea =
      qs.get("nikke_area_id") ||
      qs.get("area_id") ||
      hq?.get("nikke_area_id") ||
      hq?.get("area_id");
    const areaId = rawArea && /^\d+$/.test(rawArea) ? Number(rawArea) : null;
    return { openId, areaId, hasParam };
  }

  async _fromUserEndpoints() {
    const endpoints = [
      "https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo",
      "https://api.blablalink.com/api/game/proxy/Game/GetUserGamePlayerInfo",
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
    const mOpen = document.cookie.match(
      /(?:^|;\s*)(?:game_openid|intl_open_id|intl_openid|openid|openuid)=([^;]+)/i
    );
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
          if (
            !raw ||
            (!raw.includes("open_id") &&
              !raw.includes("openid") &&
              !raw.includes("openuid") &&
              !raw.includes("area_id"))
          ) {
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

  _fromPrompt(fromUrlParam, defaultValue = "") {
    const message = fromUrlParam
      ? "URL의 타인 계정 ID를 해석하지 못했습니다.\n대상 프로필 URL 또는 숫자 ID(intl_open_id)를 입력하세요:"
      : "유저 ID를 자동 감지하지 못했습니다.\n블라블라링크 프로필 URL 또는 숫자 ID(intl_open_id)를 입력하세요:";
    const input = prompt(message, defaultValue);
    if (!input) return null;

    let openId = null;
    for (const key of IdentityResolver.URL_ID_KEYS) {
      const match = input.match(new RegExp(`(?:^|[?&\\s])${key}=([^&\\s]+)`, "i"));
      if (match) {
        openId = IdentityResolver.parseId(match[1]);
        if (openId) break;
      }
    }
    if (!openId) {
      openId = IdentityResolver.parseId(input) || input.match(/(\d{10,})/)?.[1] || null;
    }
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
        if (
          !result.openId &&
          ["intl_open_id", "intl_openid", "openid", "open_id", "game_openid", "openuid"].includes(lk)
        ) {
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
        return text.includes("LV.") && text.length < 60 && el.querySelector("img") && width > 60 && width < 250;
      })
      .map((el) => {
        const lines = el.innerText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        const lvMatch = el.innerText.match(/LV\.\s*(\d+)/);
        const elemImg =
          [...el.querySelectorAll("img")].find((img) => /element/i.test(img.alt || "")) ||
          el.querySelector("img");
        const attrText = [
          elemImg?.alt || "",
          elemImg?.title || "",
          elemImg?.src || "",
          elemImg?.className || "",
        ].join(" ");

        return {
          n: lines.at(-1),
          lv: lvMatch ? Number(lvMatch[1]) : 1,
          attr: ElementDetector.parse(attrText),
        };
      })
      .filter((item, idx, arr) => item.n && arr.findIndex((x) => x.n === item.n) === idx);
  }
}

class PayloadBuilder {
  static OPTION_KEYS = ["head", "torso", "arm", "leg"].flatMap((part) =>
    [1, 2, 3].map((slot) => `${part}_equip_option${slot}_id`)
  );

  static TYPE_MAP = {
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

  static build({ identity, cards, charMap, details, effectMap }) {
    const infoMap = {};
    [...details]
      .sort((a, b) => (b.combat || 0) - (a.combat || 0))
      .forEach((detail, idx) => {
        infoMap[detail.name_code] = cards[idx] || {
          n: `ID_${detail.name_code}`,
          lv: detail.lv || 1,
          attr: "",
        };
      });

    const rows = [];
    for (const detail of details) {
      const stats = {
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
      for (const key of PayloadBuilder.OPTION_KEYS) {
        const eff = effectMap[detail[key]];
        if (!eff) continue;
        total += 1;
        const bucket = stats[PayloadBuilder.TYPE_MAP[eff.t]];
        if (bucket) {
          bucket.c += 1;
          bucket.v += eff.v;
          if (bucket.l) bucket.l.push(eff.l);
        }
      }

      if (!total) continue;

      const info = infoMap[detail.name_code] || {
        n: `ID_${detail.name_code}`,
        lv: detail.lv || 1,
        attr: "",
      };
      const charObj = charMap[detail.name_code] || {};
      const attr =
        ElementDetector.parse(
          detail.element_id || detail.element || charObj.element_id || charObj.element
        ) ||
        info.attr ||
        "";

      const row = {
        n: info.n,
        lv: info.lv,
        eaC: stats.el.c + stats.at.c,
        eaV: +(stats.el.v + stats.at.v).toFixed(2),
        elL: stats.el.l.sort((a, b) => b - a).join("/") || "-",
        atL: stats.at.l.sort((a, b) => b - a).join("/") || "-",
      };
      if (attr) row.attr = attr;
      for (const key of Object.keys(stats)) {
        row[`${key}C`] = stats[key].c;
        row[`${key}V`] = +stats[key].v.toFixed(2);
      }
      rows.push(row);
    }

    const meta = {
      openId: identity.intl_open_id,
      areaId: identity.nikke_area_id,
    };
    if (cards.length !== details.length) {
      meta.domMismatch = true;
      meta.domCount = cards.length;
      meta.apiCount = details.length;
    }

    return { v: 2, ts: Date.now(), meta, rows };
  }

  static async compress(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
    const arr = new Uint8Array(await new Response(stream).arrayBuffer());
    let bin = "";
    for (let i = 0; i < arr.length; i += 0x8000) {
      bin += String.fromCharCode(...arr.subarray(i, i + 0x8000));
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
}

export async function runBookmarklet(targetAppUrl) {
  if (!/(^|\.)blablalink\.com$/i.test(location.hostname)) {
    alert("블라블라링크(blablalink.com) 니케 도감 페이지에서 실행해 주세요.");
    return;
  }

  const cards = DomMetadataScraper.scrapeCards();
  if (!cards.length) {
    alert(
      "니케 카드가 감지되지 않았습니다.\n시프티패드 → 니케 도감(/shiftyspad/nikke-list) 화면에서 실행해 주세요."
    );
    return;
  }

  const win = window.open("", "_blank");
  if (win) {
    win.document.title = "NIKKE 오버로드 수집 중...";
    win.document.body.innerHTML =
      '<div style="background:rgb(15,17,26);color:rgb(229,231,235);font-family:sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0"><p>블라블라링크에서 오버로드 데이터를 수집·압축하는 중입니다...</p></div>';
  }
  const closeWin = () => {
    try {
      if (win && !win.closed) win.close();
    } catch (_) {}
  };

  const headers = {
    "Content-Type": "application/json",
    "x-channel-type": "2",
    "x-language": "ko",
  };
  const resolver = new IdentityResolver(headers);
  const apiClient = new BlablalinkApiClient(headers);

  try {
    const identity = await resolver.resolve();
    if (!identity) {
      closeWin();
      return;
    }

    const fetched = await apiClient.fetchAllCharacterData(identity);
    if (!fetched) {
      closeWin();
      resolver.clearCache();
      alert("니케 목록 조회 실패 (로그인 상태 및 시프티패드 공개 설정을 확인해 주세요)");
      return;
    }

    const payload = PayloadBuilder.build({ identity, cards, ...fetched });

    if (win && !win.closed && typeof CompressionStream !== "undefined") {
      const token = await PayloadBuilder.compress(payload);
      win.location.href = `${targetAppUrl}#d=${token}`;
    } else {
      closeWin();
      const text = JSON.stringify(payload);
      try {
        await navigator.clipboard.writeText(text);
        alert(
          `팝업 차단 또는 브라우저 제약으로 클립보드에 복사했습니다 (${payload.rows.length}명).\n웹앱의 데이터 가져오기 창에 붙여넣어 주세요.`
        );
      } catch (_) {
        const anchor = document.createElement("a");
        anchor.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        anchor.download = "nikke_overload_data.json";
        anchor.click();
        alert(
          `클립보드 복사 권한이 만료되어 JSON 파일로 다운로드했습니다 (${payload.rows.length}명).\n웹앱의 JSON 파일 선택으로 불러와 주세요.`
        );
      }
    }
  } catch (err) {
    closeWin();
    alert(`오류 발생: ${err?.message || err}`);
  }
}
