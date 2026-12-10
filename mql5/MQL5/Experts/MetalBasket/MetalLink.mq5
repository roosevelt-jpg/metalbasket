//+------------------------------------------------------------------+
//| MetalLink.mq5 — companion telemetry EA (Session 9)               |
//| Pairs with ingest, posts heartbeats, ships events, writes inbox. |
//| Never reads or sends MT5 passwords. Disabled in Strategy Tester. |
//+------------------------------------------------------------------+
#property copyright "MetalBasket"
#property version   "2.0.0"
#property strict
#property description "MetalLink companion. Telemetry only. No trade calls."

#include <MetalBasket/Json.mqh>
#include <MetalBasket/Hmac.mqh>
#include <MetalBasket/LinkStore.mqh>
#include <MetalBasket/LinkHttp.mqh>

input string ApiBaseUrl        = "http://127.0.0.1:4000"; // Ingest base URL (allow in WebRequest list)
input string DeviceToken       = "";                      // One-time pairing code from the dashboard
input int    HeartbeatSeconds  = 10;
input int    TimeoutMs         = 3000;
input long   BasketMagic       = 920001;                  // Must match MetalBasket magic for file paths
input string EaVersion         = "2.0.0";
input string LinkVersion       = "2.0.0";

string g_device_id = "";
string g_device_secret = "";
datetime g_next_beat = 0;
int g_backoff_seconds = 10;
ulong g_last_event_seq_sent = 0;
const int BACKOFF_MAX = 300;
const int EVENTS_CAP = 10000;

int OnInit()
{
   if(MQLInfoInteger(MQL_TESTER) || MQLInfoInteger(MQL_OPTIMIZATION))
   {
      Print("MetalLink is disabled in the Strategy Tester.");
      return INIT_FAILED;
   }
   if(ApiBaseUrl == "")
   {
      Print("MetalLink: ApiBaseUrl is required.");
      return INIT_PARAMETERS_INCORRECT;
   }
   // Never accept an MT5 password as an input — DeviceToken is a pairing code only.
   if(StringFind(DeviceToken, "password") >= 0)
   {
      Print("MetalLink: DeviceToken looks invalid. Paste the pairing code from the dashboard.");
      return INIT_PARAMETERS_INCORRECT;
   }

   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   if(MbLoadDevice(login, g_device_id, g_device_secret))
   {
      Print("MetalLink: loaded device ", g_device_id);
   }
   else if(DeviceToken != "")
   {
      if(!PairWithServer())
         Print("MetalLink: pairing deferred — will retry on timer.");
   }
   else
   {
      Print("MetalLink: no device file and no DeviceToken. Generate a pairing code in the dashboard.");
   }

   g_backoff_seconds = MathMax(HeartbeatSeconds, 10);
   g_next_beat = TimeCurrent();
   EventSetTimer(1);
   return INIT_SUCCEEDED;
}

void OnDeinit(const int reason)
{
   EventKillTimer();
}

void OnTimer()
{
   if(TimeCurrent() < g_next_beat)
      return;

   if(g_device_id == "" || g_device_secret == "")
   {
      if(DeviceToken != "" && PairWithServer())
      {
         g_backoff_seconds = MathMax(HeartbeatSeconds, 10);
      }
      else
      {
         ScheduleBackoff();
         return;
      }
   }

   const bool ok_hb = SendHeartbeat();
   const bool ok_ev = ShipEvents();
   if(ok_hb && ok_ev)
   {
      g_backoff_seconds = MathMax(HeartbeatSeconds, 10);
      g_next_beat = TimeCurrent() + g_backoff_seconds;
   }
   else
   {
      ScheduleBackoff();
   }
}

void ScheduleBackoff()
{
   g_backoff_seconds = MathMin(g_backoff_seconds * 2, BACKOFF_MAX);
   if(g_backoff_seconds < HeartbeatSeconds)
      g_backoff_seconds = HeartbeatSeconds;
   g_next_beat = TimeCurrent() + g_backoff_seconds;
   Print("MetalLink: backing off ", g_backoff_seconds, "s");
}

bool PairWithServer()
{
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const string server = AccountInfoString(ACCOUNT_SERVER);
   const string account_type = (AccountInfoInteger(ACCOUNT_TRADE_MODE) == ACCOUNT_TRADE_MODE_DEMO) ? "DEMO" : "LIVE";
   const string body =
      "{"
      + "\"pairingCode\":" + MbJsonString(DeviceToken) + ","
      + "\"mt5Login\":" + MbJsonString(IntegerToString(login)) + ","
      + "\"mt5Server\":" + MbJsonString(server) + ","
      + "\"accountType\":" + MbJsonString(account_type) + ","
      + "\"eaVersion\":" + MbJsonString(EaVersion) + ","
      + "\"linkVersion\":" + MbJsonString(LinkVersion) + ","
      + "\"terminalBuild\":" + MbJsonString(IntegerToString(TerminalInfoInteger(TERMINAL_BUILD)))
      + "}";

   MbHttpResult res = MbHttpPost(ApiBaseUrl, "/v1/ea/pair", body, TimeoutMs);
   if(res.status != 200)
   {
      Print("MetalLink: pair failed status=", res.status, " ", res.error, " ", res.body);
      return false;
   }
   g_device_id = MbJsonGetString(res.body, "deviceId");
   g_device_secret = MbJsonGetString(res.body, "deviceSecret");
   if(g_device_id == "" || g_device_secret == "")
   {
      Print("MetalLink: pair response missing credentials");
      return false;
   }
   if(!MbSaveDevice(login, g_device_id, g_device_secret))
   {
      Print("MetalLink: could not persist device credentials");
      return false;
   }
   Print("MetalLink: paired device ", g_device_id);
   return true;
}

string BuildHeartbeatFromStateOrFallback()
{
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const string state_path = MbStateFilePath(login, BasketMagic);
   const string state = MbReadTextFile(state_path);
   if(state != "" && StringFind(state, "\"eaTime\"") >= 0)
      return state;

   // Fallback sample-shaped snapshot so pairing and link health work before MetalBasket writes state.json.
   const string ea_time = TimeToString(TimeGMT(), TIME_DATE | TIME_SECONDS);
   string iso = ea_time;
   StringReplace(iso, ".", "-");
   StringReplace(iso, " ", "T");
   iso += ".000Z";

   return
      "{"
      + "\"eaTime\":" + MbJsonString(iso) + ","
      + "\"account\":{"
      + "\"login\":" + MbJsonString(IntegerToString(login)) + ","
      + "\"equity\":" + MbJsonNumber(AccountInfoDouble(ACCOUNT_EQUITY), 2) + ","
      + "\"balance\":" + MbJsonNumber(AccountInfoDouble(ACCOUNT_BALANCE), 2)
      + "},"
      + "\"guard\":{\"state\":" + MbJsonString("OK") + "},"
      + "\"metals\":["
      + "{\"metal\":\"XAU\",\"state\":\"IDLE\"},"
      + "{\"metal\":\"XAG\",\"state\":\"IDLE\"}"
      + "]"
      + "}";
}

bool SendHeartbeat()
{
   const string body = BuildHeartbeatFromStateOrFallback();
   MbHttpResult res = MbHttpPost(ApiBaseUrl, "/v1/ea/heartbeat", body, TimeoutMs, g_device_id, g_device_secret);
   if(res.status == 429)
   {
      Print("MetalLink: heartbeat rate limited");
      return false;
   }
   if(res.status != 200)
   {
      Print("MetalLink: heartbeat failed status=", res.status, " ", res.error, " ", res.body);
      return false;
   }
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   if(!MbWriteTextFile(MbInboxFilePath(login, BasketMagic), res.body))
   {
      Print("MetalLink: failed to write inbox.json");
      return false;
   }
   return true;
}

bool ShipEvents()
{
   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const string path = MbEventsFilePath(login, BasketMagic);
   if(!FileIsExist(path, FILE_COMMON))
      return true;

   int h = FileOpen(path, FILE_READ | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return true;

   string batch = "";
   int count = 0;
   ulong max_seq = g_last_event_seq_sent;
   while(!FileIsEnding(h) && count < 200)
   {
      const string line = FileReadString(h);
      if(line == "")
         continue;
      const int seq = MbJsonGetInt(line, "seq", 0);
      if((ulong)seq <= g_last_event_seq_sent)
         continue;
      if(batch != "")
         batch += ",";
      batch += line;
      count++;
      if((ulong)seq > max_seq)
         max_seq = (ulong)seq;
   }
   FileClose(h);
   if(count == 0)
   {
      RotateEventsIfNeeded(path);
      return true;
   }

   const string body = "{\"events\":[" + batch + "]}";
   MbHttpResult res = MbHttpPost(ApiBaseUrl, "/v1/ea/events", body, TimeoutMs, g_device_id, g_device_secret);
   if(res.status != 200)
   {
      Print("MetalLink: events failed status=", res.status, " ", res.error);
      return false;
   }
   g_last_event_seq_sent = max_seq;
   RotateEventsIfNeeded(path);
   return true;
}

void RotateEventsIfNeeded(const string path)
{
   int h = FileOpen(path, FILE_READ | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return;
   int lines = 0;
   while(!FileIsEnding(h))
   {
      FileReadString(h);
      lines++;
   }
   FileClose(h);
   if(lines <= EVENTS_CAP)
      return;

   const long login = AccountInfoInteger(ACCOUNT_LOGIN);
   const string archive = MbEventsArchivePath(login, BasketMagic);
   FileCopy(path, FILE_COMMON, archive, FILE_REWRITE | FILE_COMMON);
   FileDelete(path, FILE_COMMON);
   Print("MetalLink: rotated events.jsonl (", lines, " lines) to archive");
}

void OnTick()
{
   // Heartbeats run on the timer so a stalled WebRequest cannot block ticks.
}

//+------------------------------------------------------------------+
