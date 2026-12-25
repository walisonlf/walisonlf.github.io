#!/usr/bin/env node
import { buildReadinessReport, loadRadarReviewItems } from './readiness.mjs';

const directory = process.argv[2] ?? 'src/content/news';

try {
  const items = await loadRadarReviewItems(directory);
  const report = buildReadinessReport(items);
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error('WLF-Learn readiness failed:', error?.message ?? String(error));
  process.exitCode = 1;
}
