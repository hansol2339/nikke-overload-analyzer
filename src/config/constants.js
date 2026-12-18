/**
 * @fileoverview Application-wide configuration, option mappings, and table schemas.
 */

export const BLABLALINK_CONFIG = Object.freeze({
  API_BASE: "https://api.blablalink.com/api/game/proxy/Game/",
  USER_INFO_ENDPOINTS: [
    "https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo",
    "https://api.blablalink.com/api/game/proxy/Game/GetUserProfile",
  ],
  ALLOWED_ORIGINS: [
    "https://www.blablalink.com",
    "https://blablalink.com",
  ],
  DEFAULT_AREA_ID: 83, // KR server default fallback
  BATCH_SIZE: 50,
  HEADERS: {
    "Content-Type": "application/json",
    "x-channel-type": "2",
    "x-language": "ko",
  },
});

export const EQUIP_PARTS = Object.freeze(["head", "torso", "arm", "leg"]);

export const EQUIP_OPTION_KEYS = Object.freeze(
  EQUIP_PARTS.flatMap((part) => [1, 2, 3].map((slot) => `${part}_equip_option${slot}_id`))
);

export const STAT_TYPE_MAP = Object.freeze({
  IncElementDmg: "el",
  StatAtk: "at",
  StatAmmoLoad: "am",
  StatChargeTime: "cs",
  StatChargeDamage: "cd",
  StatCritical: "cr",
  StatCriticalDamage: "cm",
  StatAccuracyCircle: "hi",
  StatDef: "df",
});

export const STAT_KEYS = Object.freeze(["el", "at", "am", "cs", "cd", "cr", "cm", "hi", "df"]);

export const TRACKED_LEVEL_STATS = Object.freeze(["el", "at"]);

export const STORAGE_KEYS = Object.freeze({
  ROSTER_DATA: "nikke_overload_roster_v2",
  LEGACY_ROWS: "nikke_overload_data",
  IDENTITY_CACHE: "__nk_overload_identity__",
});

export const FILTER_TYPES = Object.freeze({
  ALL: "all",
  HAS_EA: "has_ea",
  HAS_EL: "has_el",
  HAS_AT: "has_at",
  HAS_AM: "has_am",
  HIGH_INVEST: "high_invest",
  REC_COMPLETE: "rec_complete",
  REC_10PLUS: "rec_10plus",
});

export const TABLE_COLUMNS = Object.freeze([
  { key: "n", label: "니케", group: "base", sticky: true },
  { key: "lv", label: "LV", group: "base", borderRight: true },
  { key: "recText", label: "추천 오버로드", group: "rec" },
  { key: "recMatch", csvKey: "recMatchLabel", label: "매칭", group: "rec", bold: true, borderRight: true },
  { key: "eaC", label: "우+공(줄)", group: "ea", bold: true },
  { key: "eaV", label: "우+공(%)", group: "ea", isPercent: true, borderRight: true },
  { key: "elC", label: "우월(줄)", group: "el", bold: true },
  { key: "elV", label: "우월(%)", group: "el", isPercent: true },
  { key: "elL", label: "우월단계", group: "el", mono: true, borderRight: true },
  { key: "atC", label: "공격(줄)", group: "at", bold: true },
  { key: "atV", label: "공격(%)", group: "at", isPercent: true },
  { key: "atL", label: "공격단계", group: "at", mono: true, borderRight: true },
  { key: "amC", label: "장탄(줄)", group: "am", bold: true },
  { key: "amV", label: "장탄(%)", group: "am", isPercent: true, borderRight: true },
  { key: "csC", label: "차속(줄)", group: "sub" },
  { key: "csV", label: "차속(%)", group: "sub", isPercent: true },
  { key: "cdC", label: "차댐(줄)", group: "sub" },
  { key: "cdV", label: "차댐(%)", group: "sub", isPercent: true },
  { key: "crC", label: "크확(줄)", group: "sub" },
  { key: "crV", label: "크확(%)", group: "sub", isPercent: true },
  { key: "cmC", label: "크댐(줄)", group: "sub" },
  { key: "cmV", label: "크댐(%)", group: "sub", isPercent: true },
  { key: "hiC", label: "명중(줄)", group: "sub" },
  { key: "hiV", label: "명중(%)", group: "sub", isPercent: true },
  { key: "dfC", label: "방어(줄)", group: "sub" },
  { key: "dfV", label: "방어(%)", group: "sub", isPercent: true },
]);

export const DEMO_SAMPLE_ROWS = Object.freeze([
  { n: "라피 : 레드 후드", lv: 400, eaC: 8, eaV: 132.45, elC: 4, elV: 94.12, elL: "15/14/12/11", atC: 4, atV: 38.33, atL: "13/12/11/10", amC: 3, amV: 196.42, csC: 0, csV: 0, cdC: 0, cdV: 0, crC: 1, crV: 4.58, cmC: 0, cmV: 0, hiC: 0, hiV: 0, dfC: 0, dfV: 0 },
  { n: "신데렐라", lv: 400, eaC: 7, eaV: 118.9, elC: 4, elV: 88.24, elL: "14/13/12/10", atC: 3, atV: 30.66, atL: "12/11/11", amC: 2, amV: 128.1, csC: 1, csV: 4.92, cdC: 1, cdV: 11.81, crC: 0, crV: 0, cmC: 1, cmV: 16.44, hiC: 0, hiV: 0, dfC: 0, dfV: 0 },
  { n: "레드 후드", lv: 400, eaC: 7, eaV: 115.6, elC: 4, elV: 85.4, elL: "13/13/11/11", atC: 3, atV: 30.2, atL: "12/11/10", amC: 2, amV: 132.5, csC: 2, csV: 9.84, cdC: 1, cdV: 10.4, crC: 0, crV: 0, cmC: 0, cmV: 0, hiC: 0, hiV: 0, dfC: 0, dfV: 0 },
  { n: "홍련 : 흑영", lv: 400, eaC: 8, eaV: 124.8, elC: 4, elV: 82.1, elL: "14/12/11/9", atC: 4, atV: 42.7, atL: "12/11/11/10", amC: 1, amV: 68.0, csC: 2, csV: 10.12, cdC: 1, cdV: 11.2, crC: 0, crV: 0, cmC: 0, cmV: 0, hiC: 0, hiV: 0, dfC: 0, dfV: 0 },
  { n: "앨리스", lv: 400, eaC: 7, eaV: 104.3, elC: 4, elV: 74.5, elL: "13/12/11/10", atC: 3, atV: 29.8, atL: "11/11/10", amC: 3, amV: 205.3, csC: 2, csV: 8.64, cdC: 0, cdV: 0, crC: 0, crV: 0, cmC: 0, cmV: 0, hiC: 0, hiV: 0, dfC: 0, dfV: 0 },
]);
