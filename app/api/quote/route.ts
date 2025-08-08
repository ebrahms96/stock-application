import { NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';
import path from 'path';

// Promisified execFile to simplify asynchronous child process handling
const execFileAsync = promisify(execFile);

/**
 * API Route: /api/quote
 *
 * This endpoint proxies requests to the helper Python script that
 * fetches current‑day quote information from Yahoo Finance. The script
 * returns a subset of the data available from the chart API without
 * requiring any authentication or API keys.  A `symbol` query
 * parameter must be provided, e.g. `/api/quote?symbol=AAPL`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const symbol = searchParams.get('symbol');
  if (!symbol) {
    return NextResponse.json({ error: 'Missing symbol parameter' }, { status: 400 });
  }
  try {
    // Resolve path to the Python script relative to the project root
    const scriptPath = path.join(process.cwd(), 'fetch_stock.py');
    // Execute the Python script with the quote command
    const { stdout } = await execFileAsync('python', [scriptPath, 'quote', symbol]);
    // Attempt to parse the output as JSON
    const data = JSON.parse(stdout.trim());
    return NextResponse.json(data);
  } catch (error: unknown) {
    // If execution fails or JSON parsing fails, return an error message
    return NextResponse.json({ error: 'Failed to retrieve quote', details: String(error) }, { status: 500 });
  }
}