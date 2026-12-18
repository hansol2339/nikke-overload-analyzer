import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const TARGET_URL = "https://letsdoro.com/guide";
const OUTPUT_PATH = path.resolve("data/recommended-overloads.json");
const MIN_EXPECTED_ITEMS = 50;
const STAT_KEYWORDS = /(우코|공증|장탄|차속|차댐|크확|크댐|명중|방어)/;

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
  });

  try {
    await page.goto(TARGET_URL, { waitUntil: "networkidle", timeout: 60000 });
    await page.waitForSelector("table tbody tr", { timeout: 30000 });

    const items = await page.evaluate((keywordSource) => {
      const statRegex = new RegExp(keywordSource);
      const result = {};

      for (const row of document.querySelectorAll("table tbody tr")) {
        const cells = row.querySelectorAll("td");
        if (cells.length < 2) continue;

        const nameLink = cells[0].querySelector("a");
        const name = (nameLink?.textContent || "").replace(/\s+/g, " ").trim();
        if (!name) continue;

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
          result[name] = parts.join(" · ");
        }
      }

      return result;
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

    if (previous && JSON.stringify(previous.items) === JSON.stringify(items)) {
      console.log(`변경 사항 없음 (기존 ${count}건 유지)`);
      return;
    }

    const payload = {
      source: TARGET_URL,
      updatedAt: new Date().toISOString(),
      count,
      items,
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
