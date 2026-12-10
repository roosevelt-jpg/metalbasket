#ifndef METALBASKET_DASHBOARD_MQH
#define METALBASKET_DASHBOARD_MQH

#include "Types.mqh"
#include "AccountGuard.mqh"
#include "License.mqh"

// Chart dashboard v2 — text panel (Comment). Buttons can be layered later with objects.

string MbDashboardRender(const MbMetalContext &gold,
                         const MbMetalContext &silver,
                         const MbAccountGuard &guard,
                         const MbLicense &license,
                         const string linkStatus,
                         const double equity,
                         const double dailyPnl,
                         const double combinedRiskPct)
{
   string out = "MetalBasket v2\n";
   out += "Guard " + MbGuardName(guard.state);
   if(guard.reason != "")
      out += " (" + guard.reason + ")";
   out += " | Link " + linkStatus;
   if(!license.valid)
      out += " | LICENSE " + license.reason;
   else if(license.expiresAt > 0)
      out += " | Lease ok";
   out += "\n";
   out += "Equity " + DoubleToString(equity, 2) +
          " | DayPnL " + DoubleToString(dailyPnl, 2) +
          " | CombinedRisk " + DoubleToString(combinedRiskPct, 2) + "%\n";
   out += "---- Gold " + gold.symbol + " ----\n";
   out += "State " + MbStateName(gold.state) + (gold.paused ? " PAUSED" : "") +
          " | Cycles " + IntegerToString(gold.cyclesToday) +
          " | " + gold.cycleId + "\n";
   out += "---- Silver " + silver.symbol + " ----\n";
   out += "State " + MbStateName(silver.state) + (silver.paused ? " PAUSED" : "") +
          " | Cycles " + IntegerToString(silver.cyclesToday) +
          " | " + silver.cycleId + "\n";
   out += "Pause never disables protective exits. Network cannot open trades.\n";
   return out;
}

void MbDashboardShow(const string text)
{
   Comment(text);
}

#endif
