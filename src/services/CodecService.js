/**
 * @fileoverview Compression & Base64URL codec using browser-native CompressionStream.
 */

export class CodecService {
  static HASH_PREFIX = "#d=";

  /**
   * Compresses a JSON-serializable object into a Base64URL string using deflate-raw.
   * @param {unknown} payload
   * @returns {Promise<string>}
   */
  static async compress(payload) {
    if (typeof CompressionStream === "undefined") {
      throw new Error("현재 브라우저는 CompressionStream API를 지원하지 않습니다.");
    }
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new CompressionStream("deflate-raw"));
    const compressed = new Uint8Array(await new Response(stream).arrayBuffer());

    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < compressed.length; i += chunkSize) {
      binary += String.fromCharCode(...compressed.subarray(i, i + chunkSize));
    }

    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  }

  /**
   * Decompresses a Base64URL deflate-raw string back into a JS object.
   * @param {string} encoded
   * @returns {Promise<any>}
   */
  static async decompress(encoded) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error("현재 브라우저는 DecompressionStream API를 지원하지 않습니다.");
    }
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));

    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const jsonText = await new Response(stream).text();
    return JSON.parse(jsonText);
  }

  /**
   * Extracts the encoded payload token from a URL hash string.
   * @param {string} hash
   * @returns {string | null}
   */
  static extractHashToken(hash) {
    if (!hash || !hash.startsWith(CodecService.HASH_PREFIX)) return null;
    const token = hash.slice(CodecService.HASH_PREFIX.length).trim();
    return /^[A-Za-z0-9\-_]+$/.test(token) ? token : null;
  }

  /**
   * Builds a shareable URL containing the compressed roster payload in the URL hash.
   * @param {string} baseUrl
   * @param {import("../models/NikkeOverload.js").OverloadRoster} roster
   * @returns {Promise<string>}
   */
  static async buildShareUrl(baseUrl, roster) {
    const cleanBase = baseUrl.split("#")[0];
    const token = await CodecService.compress(roster.toPayload());
    return `${cleanBase}${CodecService.HASH_PREFIX}${token}`;
  }
}
