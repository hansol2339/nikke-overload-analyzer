/**
 * @fileoverview Application-wide configuration, option mappings, and table schemas.
 */

export const BLABLALINK_CONFIG = Object.freeze({
  API_BASE: "https://api.blablalink.com/api/game/proxy/Game/",
  USER_INFO_ENDPOINTS: [
    "https://api.blablalink.com/api/ugc/direct/standalonesite/User/GetUserGamePlayerInfo",
    "https://api.blablalink.com/api/game/proxy/Game/GetUserGamePlayerInfo",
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
  { key: "rowNum", label: "No.", group: "base", sortable: false },
  { key: "n", label: "니케", group: "base", sticky: true },
  { key: "lv", label: "LV", group: "base" },
  { key: "element", label: "속성", group: "elem", borderRight: true },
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
