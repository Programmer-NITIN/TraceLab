import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT_DIR = process.cwd();
const OUT_DIR = path.join(ROOT_DIR, "docs", "screenshots");
const PORT = "3109";
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForHealth(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // Server still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw new Error(`Timed out waiting for ${BASE_URL}/api/health`);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const standaloneDir = path.join(ROOT_DIR, ".next", "standalone");
  const staticSrc = path.join(ROOT_DIR, ".next", "static");
  const staticDest = path.join(standaloneDir, ".next", "static");
  const serverEntry = path.join(standaloneDir, "server.js");

  if (!fs.existsSync(serverEntry)) {
    throw new Error("Standalone build missing. Run `npm run build` before capturing screenshots.");
  }
  if (fs.existsSync(staticSrc)) {
    fs.mkdirSync(path.dirname(staticDest), { recursive: true });
    fs.cpSync(staticSrc, staticDest, { recursive: true, force: true });
  }

  const server = spawn(process.execPath, [serverEntry], {
    stdio: "ignore",
    env: {
      ...process.env,
      PORT,
      HOSTNAME: "127.0.0.1",
    },
  });

  let browser;
  try {
    await waitForHealth();
    browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    // 1. Concept Library
    await page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(OUT_DIR, "library.png"), fullPage: false });

    // 2. Recursion & DP (Top-Down Memoized SVG Call Tree + 2D DP Grid Table)
    await page.goto(`${BASE_URL}/labs/recursion-dp`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /Experiment/i }).click();
    await page.getByLabel(/Execution Strategy/i).selectOption("top-down-memo");
    await page.getByLabel(/Overlapping Subproblem/i).selectOption("grid-paths");
    await page.getByRole("button", { name: /End: jump to final step/i }).click();
    await page.getByRole("img", { name: /Recursion Call Tree/i }).waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(OUT_DIR, "recursion-tree.png"), fullPage: true });

    // 3. CPU Cache & Belady's Anomaly (Frame Matrix)
    await page.goto(`${BASE_URL}/labs/cache`, { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: /Experiment/i }).click();
    await page.getByLabel(/Cache Capacity/i).fill("4");
    await page.getByLabel(/Cache Capacity/i).dispatchEvent("change");
    await page.getByRole("button", { name: /End: jump to final step/i }).click();
    await page.getByText(/Page Replacement Frame Matrix/i).waitFor({ state: "visible" });
    await page.screenshot({ path: path.join(OUT_DIR, "cache-belady.png"), fullPage: true });

    // 4. Side-by-Side Variable Comparator
    await page.goto(`${BASE_URL}/compare?slug=sorting`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(OUT_DIR, "compare.png"), fullPage: false });

    // 5. Teacher Assignment Studio
    await page.goto(`${BASE_URL}/assignments`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(OUT_DIR, "teacher-studio.png"), fullPage: false });

    process.stdout.write(`Captured 5 screenshots to ${OUT_DIR}\n`);
  } finally {
    if (browser) {
      await browser.close();
    }
    if (!server.killed) {
      server.kill("SIGTERM");
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
