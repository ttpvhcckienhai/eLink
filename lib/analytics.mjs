// Thống kê lấy mẫu độc lập: không ghi đè bộ đếm, không lưu IP hoặc URL đích.
import { randomBytes, randomInt } from 'node:crypto';
import { index } from './security.mjs';
import * as db from './storage/index.mjs';
import {eventEntries} from './compaction.mjs';
export function sampleRate() {
  const value = Number(process.env.ANALYTICS_SAMPLE_PERCENT || '0');
  return Number.isInteger(value) && value >= 0 && value <= 100 ? value : 0;
}
export async function recordVisit(slug) {
  const rate = sampleRate();
  if (!rate || randomInt(100) >= rate) return;
  const day = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const path = `visits/${index('visit:' + randomBytes(24).toString('hex'))}.enc`;
  try { await db.write(path, { slug, day, rate }, true); } catch { /* Thống kê không được làm hỏng chuyển hướng. */ }
}
export async function visitSummary(links) {
  const rate = sampleRate();
  const allowed = new Set(links.map(l => l.slug));
  const days = Array.from({length: 7}, (_, i) => ({day: new Date(Date.now() + 7 * 3600000 - (6-i)*86400000).toISOString().slice(0,10), samples:0, estimated:0}));
  const byDay = new Map(days.map(d => [d.day,d]));
  const counts = new Map();
  let sampled = 0, estimated = 0, approximate = false;
  for (const v of rate ? (await eventEntries('visits')).map(r=>r.value) : []) {
    const d = byDay.get(v.day);
    if (!allowed.has(v.slug) || !d || !(v.rate > 0 && v.rate <= 100)) continue;
    const weight = 100 / v.rate;
    d.samples++; d.estimated += weight; sampled++; estimated += weight;
    approximate ||= v.rate !== 100;
    counts.set(v.slug,(counts.get(v.slug)||0)+weight);
  }
  return {rate, sampled, estimated:Math.round(estimated), approximate:approximate || (rate > 0 && rate < 100), days:days.map(d=>({...d,estimated:Math.round(d.estimated)})), top:links.filter(l=>counts.has(l.slug)).map(l=>({slug:l.slug,title:l.title,estimated:Math.round(counts.get(l.slug))})).sort((a,b)=>b.estimated-a.estimated).slice(0,5)};
}
