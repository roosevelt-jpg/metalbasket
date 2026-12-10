#ifndef METALBASKET_CONFIG_MQH
#define METALBASKET_CONFIG_MQH

#include "Types.mqh"
#include "HardLimits.mqh"

// Unvalidated engineering starting points for demo testing, not recommendations.

MbMetalPreset MbClampMetalPreset(MbMetalPreset p, const bool gold)
{
   p.MaxPositions = MbClampInt(p.MaxPositions, 1, HARD_MAX_POSITIONS);
   p.MaxBasketRiskPct = MbClamp(p.MaxBasketRiskPct, 0.05, HARD_MAX_BASKET_RISK_PCT);
   p.BasketTargetPct = MbClamp(p.BasketTargetPct, 0.05, HARD_MAX_BASKET_RISK_PCT);
   p.DailyLossLimitPct = MbClamp(p.DailyLossLimitPct, 0.1, HARD_MAX_ACCOUNT_DAILY_LOSS_PCT);
   p.DailyProfitTargetPct = MbClamp(p.DailyProfitTargetPct, 0.1, HARD_MAX_ACCOUNT_DAILY_LOSS_PCT);
   p.CooldownSeconds = MbClampInt(p.CooldownSeconds, 0, 3600);
   p.MaxCyclesPerDay = MbClampInt(p.MaxCyclesPerDay, 1, 50);
   p.MaxTotalLots = MbClamp(p.MaxTotalLots, 0.01, gold ? HARD_MAX_TOTAL_LOTS_GOLD : HARD_MAX_TOTAL_LOTS_SILVER);
   p.MinSignalScore = MbClampInt(p.MinSignalScore, 0, 100);
   return p;
}

MbAccountPreset MbClampAccountPreset(MbAccountPreset p)
{
   p.AccountDailyLossLimitPct = MbClamp(p.AccountDailyLossLimitPct, 0.1, HARD_MAX_ACCOUNT_DAILY_LOSS_PCT);
   p.AccountDailyProfitTargetPct = MbClamp(p.AccountDailyProfitTargetPct, 0.1, HARD_MAX_ACCOUNT_DAILY_LOSS_PCT);
   p.AccountMaxPeakDrawdownPct = MbClamp(p.AccountMaxPeakDrawdownPct, 0.5, HARD_MAX_ACCOUNT_PEAK_DD_PCT);
   p.MaxCombinedOpenRiskPct = MbClamp(p.MaxCombinedOpenRiskPct, 0.1, HARD_MAX_COMBINED_OPEN_RISK_PCT);
   p.MaxCombinedNotionalPct = MbClamp(p.MaxCombinedNotionalPct, 10, HARD_MAX_COMBINED_NOTIONAL_PCT);
   p.MaxConcurrentBaskets = MbClampInt(p.MaxConcurrentBaskets, 1, 2);
   p.MinMarginLevelPct = MbClamp(p.MinMarginLevelPct, 100, 1000);
   p.MaxMarginUsagePct = MbClamp(p.MaxMarginUsagePct, 1, 80);
   return p;
}

MbMetalPreset MbGoldPreset(const string profile)
{
   MbMetalPreset p;
   ZeroMemory(p);
   if(profile == "aggressive")
   {
      p.MaxPositions = 5; p.MaxBasketRiskPct = 1.0; p.BasketTargetPct = 0.5;
      p.DailyLossLimitPct = 2.0; p.DailyProfitTargetPct = 1.0; p.CooldownSeconds = 30;
      p.MaxCyclesPerDay = 15; p.StopATRMultiplier = 2.0; p.MinEntrySpacingATR = 0.15;
      p.MaxSpreadATRRatio = 0.10; p.MaxSpreadPrice = 0.50; p.MaxTotalLots = 0.10; p.MinSignalScore = 60;
   }
   else if(profile == "balanced")
   {
      p.MaxPositions = 3; p.MaxBasketRiskPct = 0.5; p.BasketTargetPct = 0.25;
      p.DailyLossLimitPct = 1.5; p.DailyProfitTargetPct = 0.75; p.CooldownSeconds = 60;
      p.MaxCyclesPerDay = 10; p.StopATRMultiplier = 2.0; p.MinEntrySpacingATR = 0.15;
      p.MaxSpreadATRRatio = 0.10; p.MaxSpreadPrice = 0.50; p.MaxTotalLots = 0.10; p.MinSignalScore = 65;
   }
   else
   {
      p.MaxPositions = 2; p.MaxBasketRiskPct = 0.25; p.BasketTargetPct = 0.15;
      p.DailyLossLimitPct = 1.0; p.DailyProfitTargetPct = 0.5; p.CooldownSeconds = 120;
      p.MaxCyclesPerDay = 5; p.StopATRMultiplier = 2.0; p.MinEntrySpacingATR = 0.15;
      p.MaxSpreadATRRatio = 0.10; p.MaxSpreadPrice = 0.50; p.MaxTotalLots = 0.10; p.MinSignalScore = 65;
   }
   return MbClampMetalPreset(p, true);
}

MbMetalPreset MbSilverPreset(const string profile)
{
   MbMetalPreset p;
   ZeroMemory(p);
   if(profile == "aggressive")
   {
      p.MaxPositions = 4; p.MaxBasketRiskPct = 0.75; p.BasketTargetPct = 0.4;
      p.DailyLossLimitPct = 1.75; p.DailyProfitTargetPct = 0.8; p.CooldownSeconds = 45;
      p.MaxCyclesPerDay = 12; p.StopATRMultiplier = 2.5; p.MinEntrySpacingATR = 0.2;
      p.MaxSpreadATRRatio = 0.12; p.MaxSpreadPrice = 0.04; p.MaxTotalLots = 0.05; p.MinSignalScore = 65;
   }
   else if(profile == "balanced")
   {
      p.MaxPositions = 3; p.MaxBasketRiskPct = 0.4; p.BasketTargetPct = 0.2;
      p.DailyLossLimitPct = 1.25; p.DailyProfitTargetPct = 0.6; p.CooldownSeconds = 90;
      p.MaxCyclesPerDay = 8; p.StopATRMultiplier = 2.5; p.MinEntrySpacingATR = 0.2;
      p.MaxSpreadATRRatio = 0.12; p.MaxSpreadPrice = 0.04; p.MaxTotalLots = 0.05; p.MinSignalScore = 70;
   }
   else
   {
      p.MaxPositions = 2; p.MaxBasketRiskPct = 0.2; p.BasketTargetPct = 0.12;
      p.DailyLossLimitPct = 0.75; p.DailyProfitTargetPct = 0.4; p.CooldownSeconds = 180;
      p.MaxCyclesPerDay = 4; p.StopATRMultiplier = 2.5; p.MinEntrySpacingATR = 0.2;
      p.MaxSpreadATRRatio = 0.12; p.MaxSpreadPrice = 0.04; p.MaxTotalLots = 0.05; p.MinSignalScore = 70;
   }
   return MbClampMetalPreset(p, false);
}

MbAccountPreset MbAccountPresetFromProfile(const string profile)
{
   MbAccountPreset p;
   ZeroMemory(p);
   if(profile == "aggressive")
   {
      p.AccountDailyLossLimitPct = 3.5; p.AccountDailyProfitTargetPct = 1.75;
      p.AccountMaxPeakDrawdownPct = 6.0; p.MaxCombinedOpenRiskPct = 1.5;
      p.MaxCombinedNotionalPct = 600; p.MaxConcurrentBaskets = 2;
      p.MinMarginLevelPct = 250; p.MaxMarginUsagePct = 25;
   }
   else if(profile == "balanced")
   {
      p.AccountDailyLossLimitPct = 2.5; p.AccountDailyProfitTargetPct = 1.25;
      p.AccountMaxPeakDrawdownPct = 5.0; p.MaxCombinedOpenRiskPct = 0.8;
      p.MaxCombinedNotionalPct = 400; p.MaxConcurrentBaskets = 2;
      p.MinMarginLevelPct = 300; p.MaxMarginUsagePct = 20;
   }
   else
   {
      p.AccountDailyLossLimitPct = 1.5; p.AccountDailyProfitTargetPct = 0.75;
      p.AccountMaxPeakDrawdownPct = 4.0; p.MaxCombinedOpenRiskPct = 0.4;
      p.MaxCombinedNotionalPct = 200; p.MaxConcurrentBaskets = 1;
      p.MinMarginLevelPct = 300; p.MaxMarginUsagePct = 15;
   }
   return MbClampAccountPreset(p);
}

bool MbValidateMetalVsAccount(const MbMetalPreset &metal, const MbAccountPreset &account, string &error)
{
   if(metal.DailyLossLimitPct > account.AccountDailyLossLimitPct + 1e-9)
   {
      error = "Per-metal DailyLossLimitPct exceeds AccountDailyLossLimitPct";
      return false;
   }
   if(metal.MaxBasketRiskPct > account.MaxCombinedOpenRiskPct + 1e-9)
   {
      error = "MaxBasketRiskPct exceeds MaxCombinedOpenRiskPct";
      return false;
   }
   error = "";
   return true;
}

#endif
