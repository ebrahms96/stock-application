#!/usr/bin/env python3
"""
A simple helper script used by the Next.js API routes to fetch stock data
from Yahoo Finance using Python's requests library. This script is necessary
because Node's fetch implementation is unable to reliably reach Yahoo
Finance endpoints in this environment. Instead, the Next.js serverless
functions call this script via child_process to perform the network requests.

The script supports the following commands:

```
python fetch_stock.py quote SYMBOL
    Fetch a single-day chart for the given symbol and return a small set of
    basic statistics (current price, previous close, day high/low, 52‑week
    high/low, volume, name, currency). The result is printed as JSON.

python fetch_stock.py chart SYMBOL [RANGE] [INTERVAL]
    Fetch a time series chart for the given symbol. RANGE defaults to
    "1mo" and INTERVAL defaults to "1d". The script prints a JSON object
    containing the timestamps and closing prices.

python fetch_stock.py ping
    Simple health check that always returns {"ok": true}.
```

If the requested data cannot be retrieved, the script prints a JSON
object with an "error" key and a brief message explaining the failure.

"""

import sys
import json
from typing import Dict, Any, Tuple

try:
    import requests
except ImportError:
    raise RuntimeError(
        "The 'requests' library is required to run this script. "
        "Please install it with `pip install requests`.")

API_HOST = "https://query1.finance.yahoo.com"
HEADERS = {"User-Agent": "Mozilla/5.0"}


def fetch_quote(symbol: str) -> Dict[str, Any]:
    """Fetch current-day quote information for a ticker symbol.

    This function queries the Yahoo Finance chart API for a single day
    (`interval=1d` and `range=1d`) and extracts a handful of useful
    statistics from the `meta` section of the response.  The chart API
    returns the latest price and high/low information, as well as the
    52‑week range.  Note that this endpoint does **not** provide
    comprehensive fundamental metrics (such as P/E ratio, balance sheet or
    income statement); those are unavailable via this unauthenticated API.
    """
    url = f"{API_HOST}/v8/finance/chart/{symbol}"
    params = {
        "interval": "1d",
        "range": "1d",
    }
    try:
        resp = requests.get(url, params=params, headers=HEADERS, timeout=10)
        resp.raise_for_status()
    except Exception as e:
        return {"error": f"Failed to fetch quote: {e}"}
    try:
        data = resp.json()
    except Exception as e:
        return {"error": f"Invalid JSON from Yahoo Finance: {e}"}

    try:
        result = data["chart"]["result"][0]
        meta = result["meta"]
    except Exception:
        return {"error": "Unexpected response format from Yahoo Finance"}

    def safe_get(key: str):
        return meta.get(key)

    quote: Dict[str, Any] = {
        "symbol": symbol.upper(),
        "name": safe_get("longName") or safe_get("shortName") or symbol.upper(),
        "currency": safe_get("currency"),
        "regularMarketPrice": safe_get("regularMarketPrice"),
        "regularMarketDayHigh": safe_get("regularMarketDayHigh"),
        "regularMarketDayLow": safe_get("regularMarketDayLow"),
        "fiftyTwoWeekHigh": safe_get("fiftyTwoWeekHigh"),
        "fiftyTwoWeekLow": safe_get("fiftyTwoWeekLow"),
        "regularMarketVolume": safe_get("regularMarketVolume"),
        "previousClose": safe_get("chartPreviousClose"),
    }
    return quote


def fetch_chart(symbol: str, range_param: str = "1mo", interval: str = "1d") -> Dict[str, Any]:
    """Fetch a time series for a ticker symbol.

    `range_param` controls the overall look‑back window (e.g. 1d, 5d, 1mo, 6mo, 1y)
    and `interval` controls the granularity (e.g. 1m, 5m, 15m, 1d, 1wk).  For
    intraday ranges (1d/5d), use minute intervals; for longer ranges, use
    daily or weekly intervals.  The function returns arrays of timestamps
    (Unix seconds) and closing prices.  If the request fails or the response
    format is unexpected, an error dictionary is returned.
    """
    url = f"{API_HOST}/v8/finance/chart/{symbol}"
    params = {
        "range": range_param,
        "interval": interval,
    }
    try:
        resp = requests.get(url, params=params, headers=HEADERS, timeout=10)
        resp.raise_for_status()
    except Exception as e:
        return {"error": f"Failed to fetch chart: {e}"}
    try:
        data = resp.json()
    except Exception as e:
        return {"error": f"Invalid JSON from Yahoo Finance: {e}"}

    try:
        result = data["chart"]["result"][0]
        timestamps = result["timestamp"]
        close_prices = result["indicators"]["quote"][0]["close"]
    except Exception:
        return {"error": "Unexpected response format from Yahoo Finance"}

    return {
        "symbol": symbol.upper(),
        "range": range_param,
        "interval": interval,
        "timestamps": timestamps,
        "prices": close_prices,
    }


def main() -> None:
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No command specified"}))
        return
    command = sys.argv[1].lower()
    if command == "quote":
        if len(sys.argv) < 3:
            print(json.dumps({"error": "No symbol provided for quote"}))
            return
        symbol = sys.argv[2]
        result = fetch_quote(symbol)
        print(json.dumps(result))
    elif command == "chart":
        if len(sys.argv) < 3:
            print(json.dumps({"error": "No symbol provided for chart"}))
            return
        symbol = sys.argv[2]
        range_param = sys.argv[3] if len(sys.argv) > 3 else "1mo"
        interval = sys.argv[4] if len(sys.argv) > 4 else "1d"
        result = fetch_chart(symbol, range_param, interval)
        print(json.dumps(result))
    elif command == "ping":
        print(json.dumps({"ok": True}))
    else:
        print(json.dumps({"error": f"Unknown command: {command}"}))


if __name__ == "__main__":
    main()