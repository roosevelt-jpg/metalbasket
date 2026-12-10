#ifndef METALBASKET_HARD_LIMITS_MQH
#define METALBASKET_HARD_LIMITS_MQH

// Layer 1: compiled-in ceilings. No preset, admin bound or remote setting may exceed these.

#define HARD_MAX_BASKET_RISK_PCT           1.0
#define HARD_MAX_ACCOUNT_DAILY_LOSS_PCT    5.0
#define HARD_MAX_ACCOUNT_PEAK_DD_PCT      10.0
#define HARD_MAX_COMBINED_OPEN_RISK_PCT    2.0
#define HARD_MAX_POSITIONS                 5
#define HARD_MAX_COMBINED_NOTIONAL_PCT  1000.0
#define HARD_MAX_TOTAL_LOTS_GOLD           1.0
#define HARD_MAX_TOTAL_LOTS_SILVER         0.5

double MbClamp(const double value, const double lo, const double hi)
{
   if(value < lo) return lo;
   if(value > hi) return hi;
   return value;
}

int MbClampInt(const int value, const int lo, const int hi)
{
   if(value < lo) return lo;
   if(value > hi) return hi;
   return value;
}

#endif
