import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const TARGET_URL = "https://letsdoro.com/guide";
const OUTPUT_PATH = path.resolve("data/recommended-overloads.json");
const MIN_EXPECTED_ITEMS = 50;
const STAT_KEYWORDS = /(우코|공증|장탄|차속|차댐|크확|크댐|명중|방어)/;

function sortObjectKeys(obj) {
  return Object.fromEntries(
    Object.entries(obj || {}).sort(([a], [b]) => a.localeCompare(b, "ko"))
  );
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  });

  try {
    await page.goto(TARGET_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForSelector("table tbody tr", { timeout: 30000 });

    const { items, elements } = await page.evaluate((keywordSource) => {
      const statRegex = new RegExp(keywordSource);
      const resultItems = {};
      const resultElements = {};

      const detectElement = (raw) => {
        if (!raw) return "";
        const s = String(raw).toLowerCase();
        if (/fire|작열/.test(s)) return "작열";
        if (/water|수냉/.test(s)) return "수냉";
        if (/wind|풍압/.test(s)) return "풍압";
        if (/electr|전격/.test(s)) return "전격";
        if (/iron|철갑/.test(s)) return "철갑";
        return "";
      };

      for (const row of document.querySelectorAll("table tbody tr")) {
        const cells = row.querySelectorAll("td");
        if (cells.length < 2) continue;

        const nameLink = cells[0].querySelector("a");
        const name = (nameLink?.textContent || "").replace(/\s+/g, " ").trim();
        if (!name) continue;

        const elemImg = [...cells[0].querySelectorAll("img")]
          .map((img) => detectElement(`${img.alt || ""} ${img.title || ""} ${img.src || ""}`))
          .find(Boolean);
        const elemText = detectElement(cells[0].textContent || "");
        const detectedElem = elemImg || elemText;
        if (detectedElem) {
          resultElements[name] = detectedElem;
        }

        const recCell = cells[1];
        const rawText = (recCell.innerText || "").trim();
        if (!rawText || rawText === "-" || rawText === "–") continue;

        const leafTexts = [...recCell.querySelectorAll("span, div, p")]
          .filter((el) => el.children.length === 0)
          .map((el) => el.textContent.replace(/\s+/g, " ").trim())
          .filter((t) => t && statRegex.test(t));

        const parts =
          leafTexts.length > 0
            ? leafTexts
            : rawText
                .split(/\n|·/)
                .map((s) => s.trim())
                .filter((t) => t && statRegex.test(t));

        if (parts.length > 0) {
          resultItems[name] = parts.join(" · ");
        }
      }

      return { items: resultItems, elements: resultElements };
    }, STAT_KEYWORDS.source);

    const count = Object.keys(items).length;
    if (count < MIN_EXPECTED_ITEMS) {
      throw new Error(
        `파싱된 항목이 너무 적습니다 (${count}건). 사이트 구조 변경 또는 차단 여부를 확인하세요.`
      );
    }

    let previous = null;
    try {
      previous = JSON.parse(await fs.readFile(OUTPUT_PATH, "utf8"));
    } catch (_) {}

    const mergedElements = {
      ...(previous?.elements || {}),
      ...elements,
    };

    const itemsUnchanged =
      previous &&
      JSON.stringify(sortObjectKeys(previous.items)) === JSON.stringify(sortObjectKeys(items));
    const elementsUnchanged =
      previous &&
      JSON.stringify(sortObjectKeys(previous.elements || {})) ===
        JSON.stringify(sortObjectKeys(mergedElements));

    if (itemsUnchanged && elementsUnchanged) {
      console.log(`변경 사항 없음 (기존 ${count}건 유지)`);
      return;
    }

    const payload = {
      source: TARGET_URL,
      updatedAt: new Date().toISOString(),
      count,
      items,
      ...(Object.keys(mergedElements).length > 0 ? { elements: mergedElements } : {}),
    };

    await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
    await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    console.log(`업데이트 완료: ${count}건 저장됨`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
