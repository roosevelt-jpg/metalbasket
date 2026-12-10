#ifndef METALBASKET_VOLATILITY_MQH
#define METALBASKET_VOLATILITY_MQH

#include "Config.mqh"

// Estimate ATR percentile over recent M5 bars (approx. last ~20 trading days ≈ 5760 M5 bars; we use 2000 for speed).
// Pure ranking of current ATR among the lookback window. Fail-soft to 50 if data missing.

double MbEstimateAtrPercentile(const string symbol, const ENUM_TIMEFRAMES tf, const int atrPeriod, const int lookbackBars)
{
   if(symbol == "" || lookbackBars < 20)
      return 50.0;
   const int handle = iATR(symbol, tf, atrPeriod);
   if(handle == INVALID_HANDLE)
      return 50.0;
   const int need = lookbackBars + 2;
   double buf[];
   ArraySetAsSeries(buf, true);
   if(CopyBuffer(handle, 0, 0, need, buf) < need)
   {
      IndicatorRelease(handle);
      return 50.0;
   }
   const double current = buf[0];
   int below = 0;
   for(int i = 1; i < lookbackBars; i++)
   {
      if(buf[i] < current)
         below++;
   }
   IndicatorRelease(handle);
   return 100.0 * (double)below / (double)(lookbackBars - 1);
}

void MbApplyVolatileToContext(MbMetalContext &ctx, const string baseProfile, const bool autoMode)
{
   if(!ctx.enabled)
      return;
   if(!autoMode && baseProfile != "volatile")
      return;
   const double pct = MbEstimateAtrPercentile(ctx.symbol, PERIOD_M5, 14, 2000);
   const ENUM_MB_VOL_REGIME regime = MbVolatilityRegime(pct);
   if(autoMode)
      ctx.preset = MbEffectiveMetalPreset(baseProfile, pct, ctx.metal == MB_METAL_XAU);
   if(MbRegimeBlocksNewEntries(regime) && ctx.state == MB_STATE_IDLE)
      ctx.blockReason = "VOL_REGIME";
   else if(ctx.blockReason == "VOL_REGIME")
      ctx.blockReason = "";
}

#endif
