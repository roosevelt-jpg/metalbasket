//+------------------------------------------------------------------+
//| RunUnitTests.mq5 — placeholder runner for MetaEditor hosts       |
//| Session 10 logic is covered by mql5/sim/core.test.ts in CI.      |
//+------------------------------------------------------------------+
#property script_show_inputs
#property strict

#include <MetalBasket/Types.mqh>
#include <MetalBasket/Config.mqh>
#include <MetalBasket/MetalContext.mqh>

void OnStart()
{
   int failed = 0;
   const MbMetalPreset gold = MbGoldPreset("conservative");
   const MbMetalPreset silver = MbSilverPreset("conservative");
   const MbAccountPreset account = MbAccountPresetFromProfile("conservative");
   string err;
   if(!MbValidateMetalVsAccount(gold, account, err))
   {
      Print("FAIL gold vs account: ", err);
      failed++;
   }
   if(!MbValidateMetalVsAccount(silver, account, err))
   {
      Print("FAIL silver vs account: ", err);
      failed++;
   }
   if(gold.MaxBasketRiskPct > HARD_MAX_BASKET_RISK_PCT)
   {
      Print("FAIL gold hard limit");
      failed++;
   }
   if(silver.MinSignalScore < 70)
   {
      Print("FAIL silver MinSignalScore default");
      failed++;
   }

   MbMetalContext ctx;
   // Symbol resolution needs a live terminal; skip when symbols are absent.
   Print("MetalBasket unit script checks finished. failed=", failed,
         " (full suite: pnpm --filter @metalbasket/mql5 test)");
}
