//+------------------------------------------------------------------+
//| RunUnitTests.mq5 — placeholder runner for MetaEditor hosts       |
//| Session 10 logic is covered by mql5/sim/core.test.ts in CI.      |
//+------------------------------------------------------------------+
#property script_show_inputs
#property strict

#include <MetalBasket/Types.mqh>
#include <MetalBasket/Config.mqh>
#include <MetalBasket/MetalContext.mqh>
#include <MetalBasket/AccountGuard.mqh>
#include <MetalBasket/ExposureCap.mqh>
#include <MetalBasket/Calendar.mqh>
#include <MetalBasket/Risk.mqh>
#include <MetalBasket/Signals.mqh>
#include <MetalBasket/PnL.mqh>
#include <MetalBasket/NewsFeed.mqh>
#include <MetalBasket/RefPrice.mqh>

void OnStart()
{
   int failed = 0;
   const MbMetalPreset gold = MbGoldPreset("conservative");
   const MbMetalPreset silver = MbSilverPreset("conservative");
   const MbAccountPreset account = MbAccountPresetFromProfile("conservative");
   string err;
   if(!MbValidateMetalVsAccount(gold, account, err)) { Print("FAIL gold vs account: ", err); failed++; }
   if(!MbValidateMetalVsAccount(silver, account, err)) { Print("FAIL silver vs account: ", err); failed++; }
   if(gold.MaxBasketRiskPct > HARD_MAX_BASKET_RISK_PCT) { Print("FAIL gold hard limit"); failed++; }
   if(silver.MinSignalScore < 70) { Print("FAIL silver MinSignalScore default"); failed++; }

   MbScoreWeights weights;
   MbDefaultScoreWeights(weights);
   if(!MbScoreWeightsValid(weights)) { Print("FAIL score weights"); failed++; }
   if(MbConfidenceShare(65, 65, MB_CONFIDENCE_ON) > 0.5 + 1e-9) { Print("FAIL confidence share"); failed++; }

   MbAccountGuard guard;
   MbGuardInit(guard, 10000.0, TimeCurrent());
   if(MbGuardEvaluate(guard, account, 10000.0, -200.0, 500.0, 5.0, TimeCurrent()) != MB_GUARD_CLOSE_ALL_LOCK)
   {
      Print("FAIL daily loss guard");
      failed++;
   }

   const datetime dayStart = MbBrokerDayStart(TimeCurrent());
   MqlDateTime ds;
   TimeToStruct(dayStart, ds);
   if(ds.hour != 0 || ds.min != 0 || ds.sec != 0) { Print("FAIL broker day start"); failed++; }

   MbCalendarConfig cal;
   MbCalendarDefaults(cal);
   const MbNewsFeedResult off = MbResolveNewsForFilter(false, TimeGMT(), cal, true, 24);
   if(!off.ok || off.newsGmt != 0) { Print("FAIL news filter off"); failed++; }

   const string sampleRef = "{\"sample\":true,\"quotes\":{\"XAUUSD\":{\"bid\":2650.10,\"ask\":2650.40}}}";
   const MbRefQuote parsed = MbParseReferenceQuote(sampleRef, "XAUUSD");
   if(!parsed.ok || !parsed.sample || MathAbs(parsed.mid - 2650.25) > 1e-6) { Print("FAIL sample reference parse"); failed++; }

   Print("MetalBasket unit script checks finished. failed=", failed,
         " (full suite: pnpm --filter @metalbasket/mql5 test)");
}
