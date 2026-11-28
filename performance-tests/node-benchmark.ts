/**
 * Live Node.js concurrent HTTP benchmark against the running ShopWave backend.
 * Measures real RPS, min/avg/median/p90/p95/p99/max latency, and error rate
 * across progressive concurrency levels (10, 50, 100 concurrent virtual users).
 */
const BASE_URL = process.env["BASE_URL"] || "http://127.0.0.1:5000";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx]!;
}

async function runStage(name: string, path: string, concurrency: number, totalRequests: number) {
  const latencies: number[] = [];
  let ok = 0;
  let rateLimited = 0;
  let errors = 0;
  let nextIdx = 0;

  const startAll = process.hrtime.bigint();

  async function worker() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= totalRequests) break;
      const t0 = process.hrtime.bigint();
      try {
        const res = await fetch(`${BASE_URL}${path}`);
        await res.arrayBuffer();
        const ms = Number(process.hrtime.bigint() - t0) / 1_000_000;
        latencies.push(ms);
        if (res.status >= 200 && res.status < 300) ok++;
        else if (res.status === 429) rateLimited++;
        else errors++;
      } catch {
        const ms = Number(process.hrtime.bigint() - t0) / 1_000_000;
        latencies.push(ms);
        errors++;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalSec = Number(process.hrtime.bigint() - startAll) / 1_000_000_000;

  latencies.sort((a, b) => a - b);
  const avg = latencies.reduce((s, v) => s + v, 0) / latencies.length;

  console.log(
    JSON.stringify({
      stage: name,
      path,
      concurrency,
      totalRequests,
      durationSec: Number(totalSec.toFixed(2)),
      rps: Number((totalRequests / totalSec).toFixed(2)),
      ok,
      rateLimited429: rateLimited,
      errors,
      errorRatePct: Number(((errors / totalRequests) * 100).toFixed(2)),
      avgMs: Number(avg.toFixed(2)),
      medianMs: Number(percentile(latencies, 50).toFixed(2)),
      p90Ms: Number(percentile(latencies, 90).toFixed(2)),
      p95Ms: Number(percentile(latencies, 95).toFixed(2)),
      p99Ms: Number(percentile(latencies, 99).toFixed(2)),
      maxMs: Number((latencies[latencies.length - 1] ?? 0).toFixed(2)),
    })
  );
}

async function main() {
  await runStage("Smoke_5VU", "/api/products?page=1&limit=12", 5, 25);
  await runStage("Categories_Cache_50VU", "/api/categories", 50, 100);
  await runStage("Products_10VU", "/api/products?page=1&limit=12&sort=newest", 10, 40);
  await runStage("Products_50VU", "/api/products?page=1&limit=12&search=silk", 50, 50);
  await runStage("Health_100VU", "/api/health", 100, 100);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
