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

MbMetalContext g_gold;
MbMetalContext g_silver;
MbAccountPreset g_account;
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

   Print("MetalBasket core ready. Gold=", g_gold.symbol, " state=", MbStateName(g_gold.state),
         " Silver=", g_silver.symbol, " state=", MbStateName(g_silver.state),
         " Profile=", Profile, " EntryMode=", (EntryMode == MB_ENTRY_INTRABAR ? "INTRABAR" : "BAR_CLOSE"),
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
   // Session 10: keep contexts warm and refresh telemetry snapshot.
   // New-bar signal evaluation and OrderSend arrive in session 11.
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
      + "\"guard\":{\"state\":" + MbJsonString("OK") + "},"
      + "\"metals\":[" + MetalJson(g_gold) + "," + MetalJson(g_silver) + "],"
      + "\"settings\":{\"appliedVersion\":0,\"profile\":" + MbJsonString(Profile) + "},"
      + "\"versions\":{\"ea\":" + MbJsonString("2.0.0") + ",\"link\":" + MbJsonString("2.0.0") + ",\"terminal\":" + IntegerToString(TerminalInfoInteger(TERMINAL_BUILD)) + "}"
      + "}";

   MbWriteTextFile(MbStateFilePath(login, MagicBase), body);
}

//+------------------------------------------------------------------+
