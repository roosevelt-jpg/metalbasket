#ifndef METALBASKET_RISK_MQH
#define METALBASKET_RISK_MQH

#include "Types.mqh"
#include "HardLimits.mqh"
#include "ExposureCap.mqh"

// Confidence sizing and volume selection. Sizing never rises after a loss.

double MbConfidenceShare(const int score, const int minScore, const ENUM_MB_CONFIDENCE mode)
{
   if(mode == MB_CONFIDENCE_OFF)
      return 1.0;
   const int above = score - minScore;
   if(above >= 20) return 1.0;
   if(above >= 10) return 0.75;
   return 0.5;
}

struct MbSizeInput
{
   double equity;
   double maxBasketRiskPct;
   double stopDistancePrice; // absolute price distance entry→stop
   double tickSize;
   double tickValue;         // account currency per tick per lot
   double volumeMin;
   double volumeStep;
   double maxTotalLots;
   int    score;
   int    minSignalScore;
   ENUM_MB_CONFIDENCE confidenceMode;
};

struct MbSizeResult
{
   double volume;
   double riskMoney;
   double share;
   string reason;
};

MbSizeResult MbComputeBasketVolume(const MbSizeInput &in)
{
   MbSizeResult out;
   out.volume = 0;
   out.riskMoney = 0;
   out.share = MbConfidenceShare(in.score, in.minSignalScore, in.confidenceMode);
   out.reason = "OK";

   if(in.equity <= 0 || in.stopDistancePrice <= 0 || in.tickSize <= 0 || in.tickValue <= 0)
   {
      out.reason = "INVALID";
      return out;
   }
   if(in.score < in.minSignalScore)
   {
      out.reason = "SCORE";
      return out;
   }

   const double budgetMoney = in.equity * in.maxBasketRiskPct / 100.0 * out.share;
   const double ticks = in.stopDistancePrice / in.tickSize;
   const double riskPerLot = ticks * in.tickValue;
   if(riskPerLot <= 0)
   {
      out.reason = "INVALID";
      return out;
   }
   double volume = budgetMoney / riskPerLot;
   volume = MathMin(volume, in.maxTotalLots);
   volume = MbRoundLotDown(volume, in.volumeMin, in.volumeStep);
   if(volume <= 0)
   {
      out.reason = "MIN_LOT";
      return out;
   }
   out.volume = volume;
   out.riskMoney = volume * riskPerLot;
   // Never exceed the budget (rounding can only reduce).
   if(out.riskMoney > budgetMoney + 1e-6)
   {
      out.reason = "BUDGET";
      out.volume = 0;
      out.riskMoney = 0;
   }
   return out;
}

#endif
