import { NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';

const execFileAsync = promisify(execFile);

/**
 * API Route: /api/chart
 *
 * Returns time series price data for a given symbol.  Accepts the following
 * query parameters:
 *   - symbol (required): ticker symbol (e.g. AAPL)
 *   - range (optional): look‑back window (e.g. 1d, 5d, 1mo, 3mo, 6mo, 1y)
 *   - interval (optional): resolution (e.g. 1m, 5m, 1d, 1wk)
 *
 * If range or interval are not provided they default to 1mo and 1d,
 * respectively.  Behind the scenes this endpoint calls the helper Python
 * script which performs the network request to Yahoo Finance.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');
  if (!symbol) {
    return NextResponse.json({ error: 'Missing symbol parameter' }, { status: 400 });
  }
  const rangeParam = searchParams.get('range') || '1mo';
  const interval = searchParams.get('interval') || '1d';
  try {
    const scriptPath = path.join(process.cwd(), 'fetch_stock.py');
    const { stdout } = await execFileAsync('python', [scriptPath, 'chart', symbol, rangeParam, interval]);
    const data = JSON.parse(stdout.trim());
    return NextResponse.json(data);
  } catch (error: unknown) {
    return NextResponse.json({ error: 'Failed to retrieve chart', details: String(error) }, { status: 500 });
  }
}