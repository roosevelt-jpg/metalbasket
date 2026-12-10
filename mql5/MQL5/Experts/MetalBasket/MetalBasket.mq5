//+------------------------------------------------------------------+
//| MetalBasket.mq5 — multi-metal core (Session 10)                  |
//| Symbol resolution, presets, per-metal state machines.            |
//| Trade execution / guards land in sessions 11–12.                 |
//| Never reads or sends MT5 passwords.                              |
//+------------------------------------------------------------------+
#property copyright "MetalBasket"
#property version   "2.0.0"
#property strict
#property description "MetalBasket core. Gold and silver contexts. No network trade commands."

#include <MetalBasket/Types.mqh>
#include <MetalBasket/HardLimits.mqh>
#include <MetalBasket/Config.mqh>
#include <MetalBasket/SymbolResolver.mqh>
#include <MetalBasket/MetalContext.mqh>
#include <MetalBasket/AccountGuard.mqh>
#include <MetalBasket/ExposureCap.mqh>
#include <MetalBasket/Calendar.mqh>
#include <MetalBasket/Risk.mqh>
#include <MetalBasket/Signals.mqh>
#include <MetalBasket/Execution.mqh>
#include <MetalBasket/LinkStore.mqh>
#include <MetalBasket/Json.mqh>

input long   MagicBase            = 920001;
input string Profile              = "conservative"; // conservative|balanced|aggressive
input bool   EnableGold           = true;
input bool   EnableSilver         = true;
input string GoldSymbol           = "XAUUSD";
input string SilverSymbol         = "XAGUSD";
input string GoldAliases          = "XAUUSD,GOLD,XAUUSDm,XAUUSD.";
input string SilverAliases        = "XAGUSD,SILVER,XAGUSDm,XAGUSD.";
input bool   AllowLiveTrading     = false;
input long   ConfirmLiveAccount   = 0;
input ENUM_MB_ENTRY_MODE EntryMode = MB_ENTRY_BAR_CLOSE;
input ENUM_MB_CONFIDENCE ConfidenceSizing = MB_CONFIDENCE_ON;
input int    NewsBeforeMinutes = 30;
input int    NewsAfterMinutes = 30;
input int    RolloverExcludeMinutes = 15;
input int    FridayFlatMinutes = 30;
input bool   CloseBeforeWeekend = true;
input ENUM_MB_CORR_MODE CorrelationMode = MB_CORR_SAME_DIRECTION_FULL;
input ENUM_MB_METAL PriorityMetal = MB_METAL_XAU;

MbMetalContext g_gold;
MbMetalContext g_silver;
MbAccountPreset g_account;
MbAccountGuard g_guard;
MbCalendarConfig g_calendar;
string g_init_error = "";

int OnInit()
{
   if(!EnableGold && !EnableSilver)
   {
      Print("MetalBasket: enable at least one metal.");
      return INIT_PARAMETERS_INCORRECT;
   }

   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const long mode = AccountInfoInteger(ACCOUNT_TRADE_MODE);
   if(mode != ACCOUNT_TRADE_MODE_DEMO)
   {
      if(!AllowLiveTrading || ConfirmLiveAccount != login)
      {
         Print("MetalBasket: live trading blocked. Demo only unless AllowLiveTrading and ConfirmLiveAccount match.");
         return INIT_FAILED;
      }
   }

   if(AccountInfoInteger(ACCOUNT_MARGIN_MODE) != ACCOUNT_MARGIN_MODE_RETAIL_HEDGING)
   {
      Print("MetalBasket: netting accounts are not supported. Use a hedging account.");
      return INIT_FAILED;
   }

   g_account = MbAccountPresetFromProfile(Profile);
   const MbMetalPreset gold_preset = MbGoldPreset(Profile);
   const MbMetalPreset silver_preset = MbSilverPreset(Profile);

   string err = "";
   if(EnableGold && !MbValidateMetalVsAccount(gold_preset, g_account, err))
   {
      Print("MetalBasket: ", err);
      return INIT_PARAMETERS_INCORRECT;
   }
   if(EnableSilver && !MbValidateMetalVsAccount(silver_preset, g_account, err))
   {
      Print("MetalBasket: ", err);
      return INIT_PARAMETERS_INCORRECT;
   }

   MbInitContext(g_gold, MB_METAL_XAU, EnableGold, GoldSymbol, GoldAliases, MagicBase, gold_preset, g_init_error);
   if(EnableGold && g_gold.state == MB_STATE_HALTED)
   {
      Print("MetalBasket gold: ", g_init_error);
      return INIT_FAILED;
   }
   MbInitContext(g_silver, MB_METAL_XAG, EnableSilver, SilverSymbol, SilverAliases, MagicBase + 1, silver_preset, g_init_error);
   if(EnableSilver && g_silver.state == MB_STATE_HALTED)
   {
      Print("MetalBasket silver: ", g_init_error);
      return INIT_FAILED;
   }

   MbGuardInit(g_guard, AccountInfoDouble(ACCOUNT_EQUITY), TimeCurrent());
   MbCalendarDefaults(g_calendar);
   g_calendar.NewsBeforeMinutes = NewsBeforeMinutes;
   g_calendar.NewsAfterMinutes = NewsAfterMinutes;
   g_calendar.RolloverExcludeMinutes = RolloverExcludeMinutes;
   g_calendar.FridayFlatMinutes = FridayFlatMinutes;
   g_calendar.CloseBeforeWeekend = CloseBeforeWeekend;

   Print("MetalBasket ready. Gold=", g_gold.symbol, " state=", MbStateName(g_gold.state),
         " Silver=", g_silver.symbol, " state=", MbStateName(g_silver.state),
         " Profile=", Profile, " Guard=", MbGuardName(g_guard.state),
         " EntryMode=", (EntryMode == MB_ENTRY_INTRABAR ? "INTRABAR" : "BAR_CLOSE"),
         " Confidence=", (ConfidenceSizing == MB_CONFIDENCE_ON ? "ON" : "OFF"));

   EventSetMillisecondTimer(250);
   WriteStateSnapshot();
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   const double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   const double marginLevel = AccountInfoDouble(ACCOUNT_MARGIN_LEVEL);
   const double margin = AccountInfoDouble(ACCOUNT_MARGIN);
   const double marginUsage = (equity > 0 && margin > 0) ? (100.0 * margin / equity) : 0;
   // Bot daily PnL is filled from basket accounting in a later pass; 0 keeps guard OK in core boot.
   MbGuardEvaluate(g_guard, g_account, equity, 0.0, marginLevel, marginUsage, TimeCurrent());

   string calReason;
   bool closeOpen = false;
   const bool sessionOk = MbSessionAllowsEntries(TimeGMT(), 0, g_calendar, calReason, closeOpen);
   if(!sessionOk && closeOpen)
   {
      // Weekend flat: request exits; actual closes land with Execution in a later hardening pass.
      string err;
      if(MbIsBasketActive(g_gold)) MbTransition(g_gold, MB_STATE_EXITING, TimeCurrent(), err);
      if(MbIsBasketActive(g_silver)) MbTransition(g_silver, MB_STATE_EXITING, TimeCurrent(), err);
   }
   if(MbGuardRequiresCloseAll(g_guard))
   {
      string err;
      if(MbIsBasketActive(g_gold)) MbTransition(g_gold, MB_STATE_EXITING, TimeCurrent(), err);
      if(MbIsBasketActive(g_silver)) MbTransition(g_silver, MB_STATE_EXITING, TimeCurrent(), err);
   }

   // Entry path is gated by sessionOk + guard + caps; OrderSend stays local-only (no network trade cmds).
   if(!sessionOk && g_gold.enabled && g_gold.state == MB_STATE_IDLE)
      g_gold.blockReason = calReason;
   if(!sessionOk && g_silver.enabled && g_silver.state == MB_STATE_IDLE)
      g_silver.blockReason = calReason;
   if(sessionOk)
   {
      if(g_gold.blockReason == "WEEKEND_FLAT" || g_gold.blockReason == "ROLLOVER" || g_gold.blockReason == "NEWS_BLACKOUT")
         g_gold.blockReason = "";
      if(g_silver.blockReason == "WEEKEND_FLAT" || g_silver.blockReason == "ROLLOVER" || g_silver.blockReason == "NEWS_BLACKOUT")
         g_silver.blockReason = "";
   }
   // PriorityMetal / CorrelationMode / ConfidenceSizing / EntryMode are consulted when signal+size run.

   if(g_gold.enabled && g_gold.state == MB_STATE_COOLDOWN && TimeCurrent() >= g_gold.cooldownUntil)
   {
      string error;
      MbTransition(g_gold, MB_STATE_IDLE, TimeCurrent(), error);
   }
   if(g_silver.enabled && g_silver.state == MB_STATE_COOLDOWN && TimeCurrent() >= g_silver.cooldownUntil)
   {
      string error;
      MbTransition(g_silver, MB_STATE_IDLE, TimeCurrent(), error);
   }
   WriteStateSnapshot();
}

void OnTick()
{
   // Chart-symbol ticks only; OnTimer drives both metals.
}

string MetalJson(const MbMetalContext &ctx)
{
   return
      "{"
      + "\"metal\":" + MbJsonString(MbMetalName(ctx.metal)) + ","
      + "\"symbol\":" + MbJsonString(ctx.symbol) + ","
      + "\"enabled\":" + MbJsonBool(ctx.enabled) + ","
      + "\"state\":" + MbJsonString(MbStateName(ctx.state)) + ","
      + "\"paused\":" + MbJsonBool(ctx.paused) + ","
      + "\"blockReason\":" + (ctx.blockReason == "" ? MbJsonNull() : MbJsonString(ctx.blockReason)) + ","
      + "\"cycleId\":" + MbJsonString(ctx.cycleId) + ","
      + "\"cyclesToday\":" + IntegerToString(ctx.cyclesToday) + ","
      + "\"positions\":[]"
      + "}";
}

void WriteStateSnapshot()
{
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   string iso = TimeToString(TimeGMT(), TIME_DATE | TIME_SECONDS);
   StringReplace(iso, ".", "-");
   StringReplace(iso, " ", "T");
   iso += ".000Z";

   const string body =
      "{"
      + "\"eaTime\":" + MbJsonString(iso) + ","
      + "\"account\":{"
      + "\"login\":" + MbJsonString(IntegerToString(login)) + ","
      + "\"equity\":" + MbJsonNumber(AccountInfoDouble(ACCOUNT_EQUITY), 2) + ","
      + "\"balance\":" + MbJsonNumber(AccountInfoDouble(ACCOUNT_BALANCE), 2)
      + "},"
      + "\"guard\":{\"state\":" + MbJsonString(MbGuardName(g_guard.state)) + ",\"reason\":" + MbJsonString(g_guard.reason) + "},"
      + "\"metals\":[" + MetalJson(g_gold) + "," + MetalJson(g_silver) + "],"
      + "\"settings\":{\"appliedVersion\":0,\"profile\":" + MbJsonString(Profile) + "},"
      + "\"versions\":{\"ea\":" + MbJsonString("2.0.0") + ",\"link\":" + MbJsonString("2.0.0") + ",\"terminal\":" + IntegerToString(TerminalInfoInteger(TERMINAL_BUILD)) + "}"
      + "}";

   MbWriteTextFile(MbStateFilePath(login, MagicBase), body);
}

//+------------------------------------------------------------------+
