#ifndef METALBASKET_ACCOUNT_GUARD_MQH
#define METALBASKET_ACCOUNT_GUARD_MQH

#include "Types.mqh"
#include "Config.mqh"

enum ENUM_MB_GUARD_STATE
{
   MB_GUARD_OK = 0,
   MB_GUARD_ENTRY_LOCK,
   MB_GUARD_CLOSE_ALL_LOCK,
   MB_GUARD_HALTED
};

string MbGuardName(const ENUM_MB_GUARD_STATE state)
{
   switch(state)
   {
      case MB_GUARD_OK: return "OK";
      case MB_GUARD_ENTRY_LOCK: return "ENTRY_LOCK";
      case MB_GUARD_CLOSE_ALL_LOCK: return "CLOSE_ALL_LOCK";
      case MB_GUARD_HALTED: return "HALTED";
   }
   return "UNKNOWN";
}

struct MbAccountGuard
{
   ENUM_MB_GUARD_STATE state;
   string              reason;
   double              equityHighWater;
   double              dayStartEquity;
   datetime            dayStamp;
   bool                needsOperatorReset;
};

void MbGuardInit(MbAccountGuard &guard, const double equity, const datetime now)
{
   ZeroMemory(guard);
   guard.state = MB_GUARD_OK;
   guard.reason = "";
   guard.equityHighWater = equity;
   guard.dayStartEquity = equity;
   guard.dayStamp = now;
   guard.needsOperatorReset = false;
}

void MbGuardRollDay(MbAccountGuard &guard, const double equity, const datetime now)
{
   // Broker-day roll: unlock ENTRY_LOCK / CLOSE_ALL_LOCK from daily loss/profit; HALTED stays.
   MqlDateTime a, b;
   TimeToStruct(guard.dayStamp, a);
   TimeToStruct(now, b);
   if(a.year != b.year || a.day_of_year != b.day_of_year)
   {
      guard.dayStamp = now;
      guard.dayStartEquity = equity;
      if(guard.state == MB_GUARD_ENTRY_LOCK || guard.state == MB_GUARD_CLOSE_ALL_LOCK)
      {
         if(!guard.needsOperatorReset)
         {
            guard.state = MB_GUARD_OK;
            guard.reason = "";
         }
      }
   }
   if(equity > guard.equityHighWater)
      guard.equityHighWater = equity;
}

ENUM_MB_GUARD_STATE MbGuardEvaluate(MbAccountGuard &guard,
                                    const MbAccountPreset &preset,
                                    const double equity,
                                    const double botDailyPnl,
                                    const double marginLevelPct,
                                    const double marginUsagePct,
                                    const datetime now)
{
   MbGuardRollDay(guard, equity, now);
   if(guard.state == MB_GUARD_HALTED)
      return guard.state;

   const double ddPct = guard.equityHighWater <= 0 ? 0 :
      100.0 * (guard.equityHighWater - equity) / guard.equityHighWater;
   if(ddPct >= preset.AccountMaxPeakDrawdownPct)
   {
      guard.state = MB_GUARD_HALTED;
      guard.reason = "PEAK_DRAWDOWN";
      guard.needsOperatorReset = true;
      return guard.state;
   }

   const double lossLimit = -MathAbs(preset.AccountDailyLossLimitPct) * equity / 100.0;
   if(botDailyPnl <= lossLimit)
   {
      guard.state = MB_GUARD_CLOSE_ALL_LOCK;
      guard.reason = "ACCOUNT_DAILY_LOSS";
      return guard.state;
   }

   const double profitTarget = MathAbs(preset.AccountDailyProfitTargetPct) * equity / 100.0;
   if(botDailyPnl >= profitTarget)
   {
      guard.state = MB_GUARD_ENTRY_LOCK;
      guard.reason = "ACCOUNT_DAILY_PROFIT";
      return guard.state;
   }

   if(marginLevelPct > 0 && marginLevelPct < preset.MinMarginLevelPct)
   {
      guard.state = MB_GUARD_ENTRY_LOCK;
      guard.reason = "MARGIN_LEVEL";
      return guard.state;
   }
   if(marginUsagePct > preset.MaxMarginUsagePct)
   {
      guard.state = MB_GUARD_ENTRY_LOCK;
      guard.reason = "MARGIN_USAGE";
      return guard.state;
   }

   if(guard.state != MB_GUARD_HALTED && !guard.needsOperatorReset)
   {
      // Keep CLOSE_ALL / ENTRY locks until day roll unless cleared above.
      if(guard.state == MB_GUARD_OK)
         guard.reason = "";
   }
   return guard.state;
}

bool MbGuardAllowsEntries(const MbAccountGuard &guard)
{
   return guard.state == MB_GUARD_OK;
}

bool MbGuardRequiresCloseAll(const MbAccountGuard &guard)
{
   return guard.state == MB_GUARD_CLOSE_ALL_LOCK || guard.state == MB_GUARD_HALTED;
}

bool MbGuardResetHalt(MbAccountGuard &guard, const bool flatConfirmed)
{
   if(!flatConfirmed)
      return false;
   if(guard.state != MB_GUARD_HALTED)
      return false;
   guard.state = MB_GUARD_OK;
   guard.reason = "";
   guard.needsOperatorReset = false;
   return true;
}

#endif
