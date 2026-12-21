//+------------------------------------------------------------------+
//| MetalBasket.mq5 — multi-metal EA (Sessions 10–12)                |
//| Contexts, guards, remote config, lease, telemetry, dashboard.    |
//| Never reads or sends MT5 passwords. No network trade opens.      |
//+------------------------------------------------------------------+
#property copyright "MetalBasket"
#property version   "2.0.0"
#property strict
#property description "MetalBasket. Gold and silver. Local risk only. No MT5 passwords."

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
#include <MetalBasket/RemoteConfig.mqh>
#include <MetalBasket/License.mqh>
#include <MetalBasket/Telemetry.mqh>
#include <MetalBasket/Dashboard.mqh>
#include <MetalBasket/LinkStore.mqh>
#include <MetalBasket/Json.mqh>
#include <MetalBasket/Hmac.mqh>
#include <MetalBasket/Volatility.mqh>
#include <MetalBasket/PnL.mqh>
#include <MetalBasket/NewsFeed.mqh>
#include <MetalBasket/RefPrice.mqh>

input long   MagicBase            = 920001;
input string Profile              = "conservative"; // conservative|balanced|aggressive|volatile
input bool   AutoVolatileRegime   = true;           // tighten gold+silver when ATR percentile is elevated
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
input bool   UseNewsFilter = true;          // high-impact USD (MT5 calendar + optional Forex Factory JSON)
input string NewsCalendarFile = "";         // Common/Files path to Forex Factory-style JSON
input string NewsCalendarUrl = "";          // optional Forex Factory-style JSON URL (allow in WebRequest)
input bool   UseReferencePriceGate = true;  // block entries if broker drifts from the reference quote
input string ReferenceFeedFile = "MetalBasket\\feeds\\reference.json"; // Common/Files Oanda-style JSON
input string ReferenceFeedUrl = "";         // optional Oanda-style JSON URL (allow in WebRequest; no secrets in repo)
input double GoldMaxDriftPrice = 1.50;      // gold mid drift in price units; 0 disables the drift check
input double SilverMaxDriftPrice = 0.08;    // silver mid drift in price units
input int    ReferenceTimeoutMs = 4000;
input int    NewsBeforeMinutes = 30;
input int    NewsAfterMinutes = 30;
input int    RolloverExcludeMinutes = 15;
input int    FridayFlatMinutes = 30;
input bool   CloseBeforeWeekend = true;
input ENUM_MB_CORR_MODE CorrelationMode = MB_CORR_SAME_DIRECTION_FULL;
input ENUM_MB_METAL PriorityMetal = MB_METAL_XAU;
input bool   AllowRemoteStop = false;

MbMetalContext g_gold;
MbMetalContext g_silver;
MbAccountPreset g_account;
MbAccountGuard g_guard;
MbCalendarConfig g_calendar;
datetime g_next_news_gmt = 0;
MbLicense g_license;
string g_device_secret = "";
string g_device_id = "";
int g_settings_version = 0;
string g_used_nonces = "";
string g_link_status = "OFFLINE";
datetime g_last_inbox_at = 0;
string g_init_error = "";
int g_event_seq = 0;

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
   g_calendar.SilverRolloverExcludeMinutes = MathMax(RolloverExcludeMinutes, 25);
   g_calendar.SilverNewsBeforeMinutes = MathMax(NewsBeforeMinutes, 45);
   g_calendar.SilverNewsAfterMinutes = MathMax(NewsAfterMinutes, 45);
   g_calendar.BlockSilverAsia = true;
   g_calendar.FridayFlatMinutes = FridayFlatMinutes;
   g_calendar.CloseBeforeWeekend = CloseBeforeWeekend;
   MbLicenseInit(g_license);

   string did, dsec;
   if(MbLoadDevice(login, did, dsec))
   {
      g_device_id = did;
      g_device_secret = dsec;
   }

   Print("MetalBasket ready. Gold=", g_gold.symbol, " state=", MbStateName(g_gold.state),
         " Silver=", g_silver.symbol, " state=", MbStateName(g_silver.state),
         " Profile=", Profile, " Guard=", MbGuardName(g_guard.state),
         " EntryMode=", (EntryMode == MB_ENTRY_INTRABAR ? "INTRABAR" : "BAR_CLOSE"),
         " Confidence=", (ConfidenceSizing == MB_CONFIDENCE_ON ? "ON" : "OFF"),
         " AllowRemoteStop=", AllowRemoteStop);

   EventSetMillisecondTimer(250);
   WriteStateSnapshot();
   RefreshDashboard();
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   ProcessInbox();

   const double equity = AccountInfoDouble(ACCOUNT_EQUITY);
   const double marginLevel = AccountInfoDouble(ACCOUNT_MARGIN_LEVEL);
   const double margin = AccountInfoDouble(ACCOUNT_MARGIN);
   const double marginUsage = (equity > 0 && margin > 0) ? (100.0 * margin / equity) : 0;
   const datetime now = TimeCurrent();
   const double botDailyPnl = MbBotDailyPnl(g_gold.magic, g_silver.magic, now);
   MbGuardEvaluate(g_guard, g_account, equity, botDailyPnl, marginLevel, marginUsage, now);

   const bool tester = (bool)MQLInfoInteger(MQL_TESTER);
   const bool leaseOk = MbLicenseAllowsEntries(g_license, TimeCurrent(), tester);

   const datetime nowGmt = TimeGMT();
   const bool testerOrOpt = (bool)MQLInfoInteger(MQL_TESTER) || (bool)MQLInfoInteger(MQL_OPTIMIZATION);
   const MbNewsFeedResult newsFeed = MbResolveNewsForFilter(UseNewsFilter, nowGmt, g_calendar, testerOrOpt, 72,
                                                            NewsCalendarFile, NewsCalendarUrl);
   g_next_news_gmt = newsFeed.newsGmt;

   string goldCalReason = "";
   string silverCalReason = "";
   bool goldCloseOpen = false;
   bool silverCloseOpen = false;
   bool goldSessionOk = true;
   bool silverSessionOk = true;
   if(!newsFeed.ok)
   {
      goldSessionOk = false;
      silverSessionOk = false;
      goldCalReason = "NEWS_FEED";
      silverCalReason = "NEWS_FEED";
   }
   else
   {
      goldSessionOk = MbSessionAllowsEntriesForMetal(MB_METAL_XAU, nowGmt, g_next_news_gmt, g_calendar, goldCalReason, goldCloseOpen);
      silverSessionOk = MbSessionAllowsEntriesForMetal(MB_METAL_XAG, nowGmt, g_next_news_gmt, g_calendar, silverCalReason, silverCloseOpen);
   }

   // Reference-price pause: block new entries only. Open baskets still exit under existing rules.
   const bool liveAccount = (AccountInfoInteger(ACCOUNT_TRADE_MODE) != ACCOUNT_TRADE_MODE_DEMO);
   if(goldSessionOk && g_gold.enabled)
   {
      const MbRefGateResult goldRef = MbEvaluateReferenceGate(UseReferencePriceGate, liveAccount, testerOrOpt,
                                                              g_gold.symbol, GoldMaxDriftPrice,
                                                              ReferenceFeedFile, ReferenceFeedUrl, ReferenceTimeoutMs);
      if(!goldRef.allowEntries)
      {
         goldSessionOk = false;
         goldCalReason = goldRef.reason;
         goldCloseOpen = false;
      }
   }
   if(silverSessionOk && g_silver.enabled)
   {
      const MbRefGateResult silverRef = MbEvaluateReferenceGate(UseReferencePriceGate, liveAccount, testerOrOpt,
                                                                g_silver.symbol, SilverMaxDriftPrice,
                                                                ReferenceFeedFile, ReferenceFeedUrl, ReferenceTimeoutMs);
      if(!silverRef.allowEntries)
      {
         silverSessionOk = false;
         silverCalReason = silverRef.reason;
         silverCloseOpen = false;
      }
   }
   if((!goldSessionOk && goldCloseOpen) || (!silverSessionOk && silverCloseOpen))
   {
      string err;
      if(!goldSessionOk && goldCloseOpen && MbIsBasketActive(g_gold)) MbTransition(g_gold, MB_STATE_EXITING, TimeCurrent(), err);
      if(!silverSessionOk && silverCloseOpen && MbIsBasketActive(g_silver)) MbTransition(g_silver, MB_STATE_EXITING, TimeCurrent(), err);
   }
   if(MbGuardRequiresCloseAll(g_guard))
   {
      string err;
      if(MbIsBasketActive(g_gold)) MbTransition(g_gold, MB_STATE_EXITING, TimeCurrent(), err);
      if(MbIsBasketActive(g_silver)) MbTransition(g_silver, MB_STATE_EXITING, TimeCurrent(), err);
   }

   if(!goldSessionOk && g_gold.enabled && g_gold.state == MB_STATE_IDLE)
      g_gold.blockReason = goldCalReason;
   if(!silverSessionOk && g_silver.enabled && g_silver.state == MB_STATE_IDLE)
      g_silver.blockReason = silverCalReason;
   if(!leaseOk)
   {
      if(g_gold.state == MB_STATE_IDLE) g_gold.blockReason = g_license.reason;
      if(g_silver.state == MB_STATE_IDLE) g_silver.blockReason = g_license.reason;
   }
   if(goldSessionOk && leaseOk)
   {
      if(g_gold.blockReason == "WEEKEND_FLAT" || g_gold.blockReason == "ROLLOVER" || g_gold.blockReason == "NEWS_BLACKOUT" ||
         g_gold.blockReason == "NEWS_FEED" || g_gold.blockReason == "ASIA_SILVER" || g_gold.blockReason == "VOL_REGIME" ||
         g_gold.blockReason == "REF_PRICE_DRIFT" || g_gold.blockReason == "REF_PRICE_FEED" ||
         g_gold.blockReason == "LICENSE_EXPIRED" || g_gold.blockReason == "LICENSE_MISSING")
         g_gold.blockReason = "";
   }
   if(silverSessionOk && leaseOk)
   {
      if(g_silver.blockReason == "WEEKEND_FLAT" || g_silver.blockReason == "ROLLOVER" || g_silver.blockReason == "NEWS_BLACKOUT" ||
         g_silver.blockReason == "NEWS_FEED" || g_silver.blockReason == "ASIA_SILVER" || g_silver.blockReason == "VOL_REGIME" ||
         g_silver.blockReason == "REF_PRICE_DRIFT" || g_silver.blockReason == "REF_PRICE_FEED" ||
         g_silver.blockReason == "LICENSE_EXPIRED" || g_silver.blockReason == "LICENSE_MISSING")
         g_silver.blockReason = "";
   }

   // Fine-tune: tighten gold+silver presets from live ATR percentile when AutoVolatileRegime is on.
   MbApplyVolatileToContext(g_gold, Profile, AutoVolatileRegime);
   MbApplyVolatileToContext(g_silver, Profile, AutoVolatileRegime);

   UpdateLinkStatus();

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
   RefreshDashboard();
}

void ProcessInbox()
{
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const string inbox = MbReadTextFile(MbInboxFilePath(login, MagicBase));
   if(inbox == "")
      return;
   g_last_inbox_at = TimeCurrent();
   if(g_device_secret == "")
      return;
   if(!MbVerifyEnvelopeSignature(g_device_secret, inbox))
   {
      Print("MetalBasket: inbox BAD_SIGNATURE — ignored");
      g_event_seq++;
      MbTelemetryAppendEvent(login, MagicBase, "rej-sig-" + IntegerToString(g_event_seq), g_event_seq,
                             "SETTINGS_REJECTED", TimeToString(TimeGMT(), TIME_DATE|TIME_SECONDS),
                             "{\"reason\":\"BAD_SIGNATURE\"}");
      return;
   }

   MbRunState rs;
   MbParseRunState(inbox, rs);
   // Ack kill-switch once when fleet pause first lands (entries blocked; exits still allowed).
   const bool wasEntriesPaused = g_gold.paused && g_silver.paused;
   g_gold.paused = rs.fleetPaused || rs.accountPaused || rs.goldPaused;
   g_silver.paused = rs.fleetPaused || rs.accountPaused || rs.silverPaused;
   if(rs.fleetPaused && !wasEntriesPaused)
   {
      g_event_seq++;
      MbTelemetryAppendEvent(login, MagicBase, "kill-" + IntegerToString(g_event_seq), g_event_seq,
                             "KILL_SWITCH_APPLIED", TimeToString(TimeGMT(), TIME_DATE|TIME_SECONDS),
                             "{\"fleetPaused\":true,\"entriesBlocked\":true}");
   }

   const string leaseIso = MbJsonGetString(inbox, "expiresAt");
   if(leaseIso != "")
      MbLicenseApply(g_license, MbParseIsoRough(leaseIso), (bool)MQLInfoInteger(MQL_TESTER));

   MbRemoteSettings settings;
   MbRemoteApplyResult applied = MbParseSettings(inbox, settings, g_settings_version);
   if(applied.reason == "REPLAY_VERSION")
   {
      Print("MetalBasket: settings REPLAY_VERSION");
   }
   else if(applied.ok)
   {
      g_settings_version = settings.version;
      Print("MetalBasket: settings applied version ", g_settings_version);
   }

   // Command nonce gate (STOP_BASKET)
   MbRemoteCommand cmd;
   ZeroMemory(cmd);
   cmd.nonce = MbJsonGetString(inbox, "nonce");
   cmd.type = MbJsonGetString(inbox, "type");
   cmd.scope = MbJsonGetString(inbox, "scope");
   cmd.present = (cmd.type != "");
   const string expIso = MbJsonGetString(inbox, "expiresAt");
   // command expiresAt may collide with lease key — require command block presence
   if(StringFind(inbox, "\"command\"") >= 0 && cmd.nonce != "")
   {
      cmd.expiresAt = MbParseIsoRough(expIso);
      MbRemoteApplyResult stop = MbApplyRemoteStop(cmd, AllowRemoteStop, TimeCurrent(), g_used_nonces);
      if(!stop.ok)
         Print("MetalBasket: command ", stop.reason);
      else if(cmd.type == "STOP_BASKET")
      {
         string err;
         if(cmd.scope == "XAU" || cmd.scope == "ALL")
            if(MbIsBasketActive(g_gold)) MbTransition(g_gold, MB_STATE_EXITING, TimeCurrent(), err);
         if(cmd.scope == "XAG" || cmd.scope == "ALL")
            if(MbIsBasketActive(g_silver)) MbTransition(g_silver, MB_STATE_EXITING, TimeCurrent(), err);
      }
   }
}

void UpdateLinkStatus()
{
   if(g_last_inbox_at <= 0)
   {
      g_link_status = "OFFLINE";
      return;
   }
   const int age = (int)(TimeCurrent() - g_last_inbox_at);
   if(age <= 30) g_link_status = "ONLINE";
   else if(age <= 300) g_link_status = "STALE";
   else g_link_status = "OFFLINE";
}

void RefreshDashboard()
{
   const string text = MbDashboardRender(g_gold, g_silver, g_guard, g_license, g_link_status,
                                         AccountInfoDouble(ACCOUNT_EQUITY), 0.0, 0.0);
   MbDashboardShow(text);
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
      + "\"nextNews\":" + (g_next_news_gmt > 0 ? MbJsonString(TimeToString(g_next_news_gmt, TIME_DATE|TIME_SECONDS)) : MbJsonNull()) + ","
      + "\"settings\":{\"appliedVersion\":0,\"profile\":" + MbJsonString(Profile) + "},"
      + "\"versions\":{\"ea\":" + MbJsonString("2.0.0") + ",\"link\":" + MbJsonString("2.0.0") + ",\"terminal\":" + IntegerToString(TerminalInfoInteger(TERMINAL_BUILD)) + "}"
      + "}";

   MbWriteTextFile(MbStateFilePath(login, MagicBase), body);
}

//+------------------------------------------------------------------+
