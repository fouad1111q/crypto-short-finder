const { ema, percentageChange, rsi, volatility } = require("./indicators");

function toPercentile(value, min, max) {
  if (max <= min) {
    return 0;
  }

  const scaled = ((value - min) / (max - min)) * 100;
  return Math.max(0, Math.min(100, scaled));
}

function buildSignal(asset) {
  const closes = asset.candles.map((candle) => candle.close);
  const highs = asset.candles.map((candle) => candle.high);
  const lows = asset.candles.map((candle) => candle.low);
  const volumes = asset.candles.map((candle) => candle.volume);

  const lastPrice = closes[closes.length - 1];
  const ema20 = ema(closes.slice(-32), 20);
  const ema50 = ema(closes, 48);
  const rsi14 = rsi(closes.slice(-20), 14);
  const dayMomentum = percentageChange(lastPrice, closes[Math.max(closes.length - 13, 0)]);
  const trendGap = percentageChange(lastPrice, ema20);
  const longTrendGap = percentageChange(lastPrice, ema50);
  const recentHigh = Math.max(...highs.slice(-16));
  const recentLow = Math.min(...lows.slice(-16));
  const breakdownFromRange = percentageChange(lastPrice, recentHigh);
  const reboundFromLow = percentageChange(lastPrice, recentLow);
  const priceVolatility = volatility(closes.slice(-20));
  const volatilityPct = lastPrice ? (priceVolatility / lastPrice) * 100 : 0;
  const averageVolume = volumes.reduce((sum, value) => sum + value, 0) / volumes.length;
  const recentVolume = volumes.slice(-6).reduce((sum, value) => sum + value, 0) / 6;
  const volumeSurge = recentVolume / averageVolume;

  let score = 0;
  const reasons = [];
  const warnings = [];

  if (lastPrice < ema20) {
    score += 18;
    reasons.push("price is trading below the 20-period trend");
  }

  if (ema20 < ema50) {
    score += 18;
    reasons.push("short-term trend sits under the broader trend");
  }

  if (rsi14 >= 38 && rsi14 <= 57) {
    score += 15;
    reasons.push("RSI is weak but not fully exhausted");
  } else if (rsi14 >= 30 && rsi14 < 38) {
    score += 7;
    reasons.push("RSI is soft, though already leaning oversold");
  } else if (rsi14 < 30) {
    score -= 8;
    warnings.push("RSI is deeply oversold, so the setup is bounce-prone");
  }

  if (dayMomentum <= -3) {
    score += 14;
    reasons.push("intraday momentum is still pressing lower");
  }

  if (volumeSurge >= 1.12) {
    score += 12;
    reasons.push("selling pressure is arriving on heavier volume");
  }

  if (breakdownFromRange <= -4.5) {
    score += 12;
    reasons.push("price has slipped materially from its recent range high");
  }

  if (reboundFromLow >= 1.5 && reboundFromLow <= 7) {
    score += 9;
    reasons.push("there is a small relief bounce that could offer an entry");
  } else if (reboundFromLow > 9) {
    score -= 6;
    warnings.push("the bounce is already extended");
  }

  const risk = Math.max(1, Math.min(10, Math.round(toPercentile(volatilityPct, 1, 12) / 10) || 1));
  const confidence = Math.max(0, Math.min(100, Math.round(score)));

  let thesis = "Not ready";
  if (confidence >= 70) {
    thesis = "High-conviction fade";
  } else if (confidence >= 55) {
    thesis = "Watch for breakdown continuation";
  } else if (confidence >= 40) {
    thesis = "Early weakness";
  }

  const entry = lastPrice * 1.006;
  const stop = Math.min(Math.max(lastPrice * 1.03, ema20 * 1.006), recentHigh * 1.008);
  const target = Math.min(lastPrice * 0.96, recentLow * 1.004);
  const rewardToRisk = Math.max(0.2, Math.abs(entry - target) / Math.max(0.0001, Math.abs(stop - entry)));

  return {
    symbol: asset.symbol,
    pair: asset.pair,
    price: lastPrice,
    confidence,
    thesis,
    risk,
    dayChange: asset.dayChange,
    intradayChange: dayMomentum,
    marketCapRank: asset.marketCapRank,
    volume24h: asset.volume24h,
    volumeSurge,
    trendGap,
    longTrendGap,
    rsi14,
    ema20,
    ema50,
    entry,
    stop,
    target,
    rewardToRisk,
    reasons,
    warnings
  };
}

function rankSignals(snapshot) {
  return snapshot.assets
    .map(buildSignal)
    .sort((left, right) => {
      if (right.confidence !== left.confidence) {
        return right.confidence - left.confidence;
      }

      return left.marketCapRank - right.marketCapRank;
    });
}

module.exports = {
  rankSignals
};
