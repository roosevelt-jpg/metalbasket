#ifndef METALBASKET_TYPES_MQH
#define METALBASKET_TYPES_MQH

enum ENUM_MB_METAL
{
   MB_METAL_XAU = 0,
   MB_METAL_XAG = 1
};

enum ENUM_MB_STATE
{
   MB_STATE_INIT = 0,
   MB_STATE_IDLE,
   MB_STATE_ENTERING,
   MB_STATE_MANAGING,
   MB_STATE_EXITING,
   MB_STATE_COOLDOWN,
   MB_STATE_DAILY_LOCK,
   MB_STATE_RECOVERY,
   MB_STATE_HALTED
};

enum ENUM_MB_ENTRY_MODE
{
   MB_ENTRY_BAR_CLOSE = 0,
   MB_ENTRY_INTRABAR = 1
};

enum ENUM_MB_CONFIDENCE
{
   MB_CONFIDENCE_OFF = 0,
   MB_CONFIDENCE_ON = 1
};

string MbMetalName(const ENUM_MB_METAL metal)
{
   return metal == MB_METAL_XAU ? "XAU" : "XAG";
}

string MbStateName(const ENUM_MB_STATE state)
{
   switch(state)
   {
      case MB_STATE_INIT: return "INIT";
      case MB_STATE_IDLE: return "IDLE";
      case MB_STATE_ENTERING: return "ENTERING";
      case MB_STATE_MANAGING: return "MANAGING";
      case MB_STATE_EXITING: return "EXITING";
      case MB_STATE_COOLDOWN: return "COOLDOWN";
      case MB_STATE_DAILY_LOCK: return "DAILY_LOCK";
      case MB_STATE_RECOVERY: return "RECOVERY";
      case MB_STATE_HALTED: return "HALTED";
   }
   return "UNKNOWN";
}

struct MbMetalPreset
{
   int    MaxPositions;
   double MaxBasketRiskPct;
   double BasketTargetPct;
   double DailyLossLimitPct;
   double DailyProfitTargetPct;
   int    CooldownSeconds;
   int    MaxCyclesPerDay;
   double StopATRMultiplier;
   double MinEntrySpacingATR;
   double MaxSpreadATRRatio;
   double MaxSpreadPrice;
   double MaxTotalLots;
   int    MinSignalScore;
};

struct MbAccountPreset
{
   double AccountDailyLossLimitPct;
   double AccountDailyProfitTargetPct;
   double AccountMaxPeakDrawdownPct;
   double MaxCombinedOpenRiskPct;
   double MaxCombinedNotionalPct;
   int    MaxConcurrentBaskets;
   double MinMarginLevelPct;
   double MaxMarginUsagePct;
};

struct MbSymbolSpec
{
   string symbol;
   bool   resolved;
   double contractSize;
   double tickValue;
   double tickSize;
   int    digits;
   double volumeMin;
   double volumeStep;
   double volumeMax;
   int    stopsLevel;
   int    freezeLevel;
};

struct MbMetalContext
{
   ENUM_MB_METAL  metal;
   bool           enabled;
   string         symbol;
   long           magic;
   ENUM_MB_STATE  state;
   string         blockReason;
   bool           paused;
   string         cycleId;
   int            cyclesToday;
   datetime       cooldownUntil;
   datetime       lastBarTime;
   int            lastSignalScore;
   MbMetalPreset  preset;
   MbSymbolSpec   spec;
};

#endif
