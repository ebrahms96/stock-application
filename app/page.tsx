"use client";

import { useState, useEffect, FormEvent } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  TimeScale,
} from "chart.js";
import { Line } from "react-chartjs-2";
import "chartjs-adapter-date-fns";

// Import type for tooltip callback
import type { TooltipItem } from "chart.js";

// Register the necessary Chart.js components once at module scope
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  TimeScale
);

interface QuoteData {
  symbol: string;
  name: string;
  currency: string;
  regularMarketPrice: number;
  regularMarketDayHigh: number;
  regularMarketDayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  regularMarketVolume: number;
  previousClose: number;
  error?: string;
}

interface ChartDataResponse {
  symbol: string;
  range: string;
  interval: string;
  timestamps: number[];
  prices: (number | null)[];
  error?: string;
}

export default function Home() {
  const [input, setInput] = useState("");
  const [symbol, setSymbol] = useState<string | null>(null);
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [chartData, setChartData] = useState<ChartDataResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Fetch quote for the given symbol
  const fetchQuote = async (sym: string) => {
    try {
      const res = await fetch(`/api/quote?symbol=${encodeURIComponent(sym)}`);
      const data: QuoteData | { error: string } = await res.json();
      if ('error' in data) {
        setError(data.error ?? 'Unknown error');
        setQuote(null);
      } else {
        setQuote(data as QuoteData);
        setError(null);
      }
    } catch {
      setError('Failed to fetch quote data.');
      setQuote(null);
    }
  };

  // Fetch chart data for the given symbol
  const fetchChart = async (sym: string) => {
    try {
      const res = await fetch(
        `/api/chart?symbol=${encodeURIComponent(sym)}&range=6mo&interval=1d`
      );
      const data: ChartDataResponse | { error: string } = await res.json();
      if ('error' in data) {
        setError(data.error ?? 'Unknown error');
        setChartData(null);
      } else {
        setChartData(data as ChartDataResponse);
        setError(null);
      }
    } catch {
      setError('Failed to fetch chart data.');
      setChartData(null);
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim().toUpperCase();
    if (trimmed) {
      setSymbol(trimmed);
    }
  };

  // When symbol changes, fetch data and set up interval for quote updates
  useEffect(() => {
    if (!symbol) return;
    setLoading(true);
    fetchQuote(symbol);
    fetchChart(symbol);
    setLoading(false);
    const interval = setInterval(() => {
      fetchQuote(symbol);
    }, 30_000); // refresh every 30 seconds
    return () => clearInterval(interval);
  }, [symbol]);

  // Prepare data for the chart
  const lineChartData = chartData && quote
    ? {
        labels: chartData.timestamps.map((ts) => new Date(ts * 1000)),
        datasets: [
          {
            label: `${quote.symbol} Price`,
            data: chartData.prices,
            borderColor: "#2563EB", // blue-600
            backgroundColor: "rgba(37, 99, 235, 0.2)",
            fill: true,
            tension: 0.25,
            spanGaps: true,
          },
        ],
      }
    : undefined;

  const lineChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        type: "time" as const,
        time: {
          unit: "month" as const,
          tooltipFormat: "MMM d, yyyy",
        },
        grid: {
          display: false,
        },
        ticks: {
          color: "#6B7280", // gray-500
        },
      },
      y: {
        ticks: {
          color: "#6B7280", // gray-500
        },
        grid: {
          color: "#E5E7EB", // gray-200
        },
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      tooltip: {
        callbacks: {
          label: (context: TooltipItem<'line'>) => {
            const value = context.parsed.y;
            return value != null ? `$${value.toFixed(2)}` : '';
          },
        },
      },
    },
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 flex flex-col items-center p-4 sm:p-8">
      <h1 className="text-3xl font-semibold mb-6">Stock Explorer</h1>
      {/* Search form */}
      <form
        onSubmit={handleSearch}
        className="w-full max-w-md flex items-center gap-2 mb-6"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Enter ticker symbol (e.g., AAPL)"
          className="flex-grow px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white shadow-sm"
        />
        <button
          type="submit"
          className="px-6 py-2 bg-blue-600 text-white rounded-full hover:bg-blue-700 transition-colors"
        >
          Search
        </button>
      </form>
      {loading && (
        <p className="text-gray-500">Loading...</p>
      )}
      {error && (
        <div className="text-red-600 mb-4">{error}</div>
      )}
      {quote && (
        <div className="w-full max-w-3xl bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-4 gap-4">
            <div>
              <h2 className="text-2xl font-bold mb-1">{quote.name}</h2>
              <p className="text-gray-500 uppercase text-sm">{quote.symbol}</p>
            </div>
            <div className="text-right">
              <p className="text-3xl font-semibold">
                {quote.regularMarketPrice != null
                  ? `$${quote.regularMarketPrice.toFixed(2)}`
                  : 'N/A'}
              </p>
              <p className="text-sm text-gray-500">
                Prev Close: {quote.previousClose != null ? `$${quote.previousClose.toFixed(2)}` : 'N/A'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="">
              <p className="text-sm text-gray-500">Day High</p>
              <p className="font-medium">
                {quote.regularMarketDayHigh != null
                  ? `$${quote.regularMarketDayHigh.toFixed(2)}`
                  : 'N/A'}
              </p>
            </div>
            <div className="">
              <p className="text-sm text-gray-500">Day Low</p>
              <p className="font-medium">
                {quote.regularMarketDayLow != null
                  ? `$${quote.regularMarketDayLow.toFixed(2)}`
                  : 'N/A'}
              </p>
            </div>
            <div className="">
              <p className="text-sm text-gray-500">52‑Week High</p>
              <p className="font-medium">
                {quote.fiftyTwoWeekHigh != null
                  ? `$${quote.fiftyTwoWeekHigh.toFixed(2)}`
                  : 'N/A'}
              </p>
            </div>
            <div className="">
              <p className="text-sm text-gray-500">52‑Week Low</p>
              <p className="font-medium">
                {quote.fiftyTwoWeekLow != null
                  ? `$${quote.fiftyTwoWeekLow.toFixed(2)}`
                  : 'N/A'}
              </p>
            </div>
            <div className="">
              <p className="text-sm text-gray-500">Volume</p>
              <p className="font-medium">
                {quote.regularMarketVolume != null
                  ? quote.regularMarketVolume.toLocaleString()
                  : 'N/A'}
              </p>
            </div>
            <div className="">
              <p className="text-sm text-gray-500">Currency</p>
              <p className="font-medium">{quote.currency || 'N/A'}</p>
            </div>
          </div>
          {/* Placeholder for P/E ratio and fundamentals */}
          <div className="mt-6 p-4 bg-gray-50 rounded-md border border-dashed border-gray-300">
            <p className="text-gray-600 text-sm">
              Comprehensive fundamentals (P/E ratio, balance sheet and income
              statement) are not available via the free endpoints used in this
              demo. To access detailed fundamentals you would typically need a
              paid API key. This section can be extended in the future once
              such data is available.
            </p>
          </div>
        </div>
      )}
      {/* Chart */}
      {lineChartData && (
        <div className="w-full max-w-3xl bg-white rounded-lg shadow-md p-6 h-96">
          <h3 className="text-lg font-semibold mb-4">Price History</h3>
          <div className="h-full">
            <Line data={lineChartData} options={lineChartOptions} />
          </div>
        </div>
      )}
    </div>
  );
}