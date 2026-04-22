const { average } = require("./indicators");

const ASSETS = [
  { symbol: "BTC", pair: "BTC/USDT", basePrice: 64250, dayChange: -3.4, volume24h: 19800000000, marketCapRank: 1, regime: "distribution" },
  { symbol: "ETH", pair: "ETH/USDT", basePrice: 3110, dayChange: -4.1, volume24h: 10700000000, marketCapRank: 2, regime: "breakdown" },
  { symbol: "SOL", pair: "SOL/USDT", basePrice: 142.8, dayChange: -6.8, volume24h: 3120000000, marketCapRank: 5, regime: "panic-bounce" },
  { symbol: "XRP", pair: "XRP/USDT", basePrice: 0.592, dayChange: -2.7, volume24h: 2240000000, marketCapRank: 6, regime: "range-fail" },
  { symbol: "DOGE", pair: "DOGE/USDT", basePrice: 0.143, dayChange: -7.5, volume24h: 1960000000, marketCapRank: 8, regime: "panic-bounce" },
  { symbol: "ADA", pair: "ADA/USDT", basePrice: 0.49, dayChange: -5.2, volume24h: 812000000, marketCapRank: 10, regime: "breakdown" },
  { symbol: "AVAX", pair: "AVAX/USDT", basePrice: 34.2, dayChange: -6.1, volume24h: 667000000, marketCapRank: 11, regime: "breakdown" },
  { symbol: "LINK", pair: "LINK/USDT", basePrice: 14.94, dayChange: -4.9, volume24h: 541000000, marketCapRank: 14, regime: "distribution" },
  { symbol: "NEAR", pair: "NEAR/USDT", basePrice: 5.92, dayChange: -8.2, volume24h: 474000000, marketCapRank: 19, regime: "panic-bounce" },
  { symbol: "OP", pair: "OP/USDT", basePrice: 2.14, dayChange: -6.9, volume24h: 288000000, marketCapRank: 28, regime: "range-fail" },
  { symbol: "ARB", pair: "ARB/USDT", basePrice: 1.09, dayChange: -7.8, volume24h: 263000000, marketCapRank: 31, regime: "range-fail" },
  { symbol: "RNDR", pair: "RNDR/USDT", basePrice: 7.48, dayChange: -9.3, volume24h: 251000000, marketCapRank: 37, regime: "panic-bounce" }
];

function seededRandom(seed) {
  const value = Math.sin(seed) * 10000;
  return value - Math.floor(value);
}

function regimeShape(regime, position) {
  switch (regime) {
    case "distribution":
      return Math.sin(position * 5) * 0.004 - position * 0.006;
    case "breakdown":
      return Math.sin(position * 3) * 0.004 - position * 0.009 + (position > 0.75 ? 0.003 : 0);
    case "panic-bounce":
      return Math.sin(position * 6) * 0.008 - position * 0.007 + (position > 0.72 ? 0.012 : 0);
    case "range-fail":
      return Math.sin(position * 10) * 0.006 - position * 0.007;
    default:
      return Math.sin(position * 4) * 0.005;
  }
}

function createCandles(asset, seedBase) {
  const candles = [];
  let previousClose = asset.basePrice * 1.04;
  let previousVolume = asset.volume24h / 36;

  for (let index = 0; index < 48; index += 1) {
    const position = index / 47;
    const noise = (seededRandom(seedBase + index) - 0.5) * 0.008;
    const move = regimeShape(asset.regime, position) + noise;
    const close = Math.max(asset.basePrice * 0.6, previousClose * (1 + move));
    const open = previousClose;
    const high = Math.max(open, close) * (1 + seededRandom(seedBase + index + 100) * 0.012);
    const low = Math.min(open, close) * (1 - seededRandom(seedBase + index + 200) * 0.012);
    const volumeShift = 0.84 + seededRandom(seedBase + index + 300) * 0.42 + (position > 0.65 ? 0.23 : 0);
    const volume = previousVolume * volumeShift;

    candles.push({
      open,
      high,
      low,
      close,
      volume
    });

    previousClose = close;
    previousVolume = volume;
  }

  return candles;
}

function generateMarketSnapshot() {
  const now = Date.now();
  const hourlySeed = Math.floor(now / 3600000);

  const assets = ASSETS.map((asset, index) => {
    const seedBase = hourlySeed + (index + 1) * 17;
    const candles = createCandles(asset, seedBase);
    const closes = candles.map((candle) => candle.close);
    const lastClose = closes[closes.length - 1];
    const refClose = closes[Math.max(closes.length - 25, 0)];
    const intradayChange = ((lastClose - refClose) / refClose) * 100;
    const lastVolumes = candles.slice(-8).map((candle) => candle.volume);
    const baselineVolumes = candles.slice(-24, -8).map((candle) => candle.volume);
    const volumeRatio = average(lastVolumes) / average(baselineVolumes);

    return {
      ...asset,
      price: lastClose,
      candles,
      intradayChange,
      volumeRatio,
      updatedAt: now
    };
  });

  return {
    provider: "internal-simulated-feed",
    latencyMs: 0,
    updatedAt: now,
    assets
  };
}

module.exports = {
  generateMarketSnapshot
};
