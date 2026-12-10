#ifndef METALBASKET_SIGNALS_MQH
#define METALBASKET_SIGNALS_MQH

#include "HardLimits.mqh"

// Signal quality score 0–100. Not a probability of profit.

struct MbScoreWeights
{
   int Trend;      // 20
   int Momentum;   // 15
   int Volatility; // 15
   int Volume;     // 15
   int Session;    // 10
   int Spread;     // 10
   int Room;       // 15
};

struct MbScoreParts
{
   int trend;
   int momentum;
   int volatility;
   int volume;
   int session;
   int spread;
   int room;
   int total;
   bool baseSignalOk;
};

void MbDefaultScoreWeights(MbScoreWeights &w)
{
   w.Trend = 20;
   w.Momentum = 15;
   w.Volatility = 15;
   w.Volume = 15;
   w.Session = 10;
   w.Spread = 10;
   w.Room = 15;
}

bool MbScoreWeightsValid(const MbScoreWeights &w)
{
   return (w.Trend + w.Momentum + w.Volatility + w.Volume + w.Session + w.Spread + w.Room) == 100;
}

int MbClampScorePart(const int value, const int maxPts)
{
   return MbClampInt(value, 0, maxPts);
}

// Pure helpers for unit-tested fixtures (MQL + TS mirror).
int MbScoreTrend(const bool m15Align, const bool m5Align, const bool h1Agree, const double emaGapAtr, const int maxPts)
{
   if(!(m15Align && m5Align))
      return 0;
   int pts = maxPts / 2;
   if(h1Agree)
      pts += maxPts / 4;
   if(emaGapAtr >= 0.25)
      pts += maxPts / 4;
   return MbClampScorePart(pts, maxPts);
}

int MbScoreMomentum(const bool rsiInBand, const bool rsiRisingForLong, const double bodyAtr, const double minBodyAtr, const int maxPts)
{
   if(!rsiInBand)
      return 0;
   int pts = maxPts / 2;
   if(rsiRisingForLong)
      pts += maxPts / 4;
   if(bodyAtr >= minBodyAtr)
      pts += maxPts / 4;
   return MbClampScorePart(pts, maxPts);
}

int MbScoreVolatility(const double atrPercentile, const int maxPts)
{
   // Full points 25–80th percentile; zero below 10th or above 95th.
   if(atrPercentile < 10.0 || atrPercentile > 95.0)
      return 0;
   if(atrPercentile >= 25.0 && atrPercentile <= 80.0)
      return maxPts;
   return maxPts / 2;
}

int MbScoreVolume(const double volRatio, const int maxPts)
{
   if(volRatio <= 1.0)
      return 0;
   if(volRatio >= 2.0)
      return maxPts;
   if(volRatio >= 1.5)
      return MbClampScorePart(8 * maxPts / 15, maxPts);
   return MbClampScorePart((int)MathRound((volRatio - 1.0) * 8.0), maxPts);
}

int MbScoreSession(const bool london, const bool newyork, const bool asia, const bool rollover, const int maxPts)
{
   if(rollover)
      return 0;
   if(london && newyork)
      return maxPts;
   if(london || newyork)
      return MbClampScorePart(7 * maxPts / 10, maxPts);
   if(asia)
      return MbClampScorePart(3 * maxPts / 10, maxPts);
   return 0;
}

int MbScoreSpread(const double spreadAtr, const int maxPts)
{
   if(spreadAtr <= 0.05)
      return maxPts;
   if(spreadAtr >= 0.20)
      return 0;
   const double t = (0.20 - spreadAtr) / 0.15;
   return MbClampScorePart((int)MathRound(t * maxPts), maxPts);
}

int MbScoreRoom(const double roomToSwing, const double targetDistance, const int maxPts)
{
   if(targetDistance <= 0)
      return 0;
   const double ratio = roomToSwing / targetDistance;
   if(ratio >= 1.5)
      return maxPts;
   if(ratio <= 0.5)
      return 0;
   return MbClampScorePart((int)MathRound((ratio - 0.5) / 1.0 * maxPts), maxPts);
}

MbScoreParts MbComposeScore(const MbScoreWeights &w,
                            const bool baseOk,
                            const int trend,
                            const int momentum,
                            const int volatility,
                            const int volume,
                            const int session,
                            const int spread,
                            const int room)
{
   MbScoreParts p;
   p.baseSignalOk = baseOk;
   p.trend = MbClampScorePart(trend, w.Trend);
   p.momentum = MbClampScorePart(momentum, w.Momentum);
   p.volatility = MbClampScorePart(volatility, w.Volatility);
   p.volume = MbClampScorePart(volume, w.Volume);
   p.session = MbClampScorePart(session, w.Session);
   p.spread = MbClampScorePart(spread, w.Spread);
   p.room = MbClampScorePart(room, w.Room);
   p.total = 0;
   if(!baseOk)
      return p;
   p.total = p.trend + p.momentum + p.volatility + p.volume + p.session + p.spread + p.room;
   return p;
}

#endif
