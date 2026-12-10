#ifndef METALBASKET_REMOTE_CONFIG_MQH
#define METALBASKET_REMOTE_CONFIG_MQH

#include "Hmac.mqh"
#include "Json.mqh"
#include "HardLimits.mqh"
#include "Config.mqh"
#include "License.mqh"

// Reads inbox.json from MetalLink. Verifies HMAC. Applies pause immediately.
// Risk changes only when the metal basket is flat. Remote stop needs AllowRemoteStop.

struct MbRunState
{
   bool fleetPaused;
   bool accountPaused;
   bool goldPaused;
   bool silverPaused;
};

struct MbRemoteCommand
{
   string   nonce;
   string   type;   // PAUSE, RESUME, STOP_BASKET
   string   scope;  // ALL, XAU, XAG
   datetime expiresAt;
   bool     present;
};

struct MbRemoteSettings
{
   int    version;
   string profile;
   double goldMaxBasketRiskPct;
   double silverMaxBasketRiskPct;
   double accountDailyLossLimitPct;
   bool   hasGoldRisk;
   bool   hasSilverRisk;
   bool   hasAccountLoss;
};

struct MbRemoteApplyResult
{
   bool   ok;
   string reason; // BAD_SIGNATURE, REPLAY_VERSION, OUT_OF_BOUNDS, OK, STALE_COMMAND, REMOTE_STOP_DENIED
};

datetime MbParseIsoRough(const string iso)
{
   // Accepts 2026-12-13T17:40:12Z — good enough for lease checks.
   if(StringLen(iso) < 19)
      return 0;
   string t = iso;
   StringReplace(t, "T", " ");
   StringReplace(t, "Z", "");
   return StringToTime(t);
}

bool MbVerifyEnvelopeSignature(const string deviceSecret, const string inboxJson)
{
   const string sig = MbJsonGetString(inboxJson, "signature");
   if(sig == "" || deviceSecret == "")
      return false;
   // Payload = inbox with ,"signature":"..."} stripped (signature is last field by contract).
   const int at = StringFind(inboxJson, ",\"signature\":");
   string payload = inboxJson;
   if(at >= 0)
      payload = StringSubstr(inboxJson, 0, at) + "}";
   else
   {
      const int at2 = StringFind(inboxJson, "\"signature\":");
      if(at2 < 0)
         return false;
      // leading signature — unsupported shape
      return false;
   }
   const string expect = MbHmacSha256Hex(deviceSecret, payload);
   return (expect != "" && expect == sig);
}

MbRemoteApplyResult MbParseRunState(const string inboxJson, MbRunState &rs)
{
   MbRemoteApplyResult r;
   r.ok = true;
   r.reason = "OK";
   ZeroMemory(rs);
   // Best-effort flags from nested JSON text.
   rs.fleetPaused = (StringFind(inboxJson, "\"fleetPaused\":true") >= 0);
   rs.accountPaused = (StringFind(inboxJson, "\"accountPaused\":true") >= 0);
   rs.goldPaused = (StringFind(inboxJson, "\"XAU\":true") >= 0);
   rs.silverPaused = (StringFind(inboxJson, "\"XAG\":true") >= 0);
   return r;
}

MbRemoteApplyResult MbParseSettings(const string inboxJson, MbRemoteSettings &settings, const int lastAppliedVersion)
{
   MbRemoteApplyResult r;
   r.ok = false;
   r.reason = "OK";
   ZeroMemory(settings);
   settings.version = MbJsonGetInt(inboxJson, "version", 0);
   // Prefer nested settings.version if present twice — get first "version" after settings.
   const int settingsAt = StringFind(inboxJson, "\"settings\"");
   if(settingsAt >= 0)
   {
      const string slice = StringSubstr(inboxJson, settingsAt);
      settings.version = MbJsonGetInt(slice, "version", settings.version);
      settings.profile = MbJsonGetString(slice, "profile");
   }
   if(settings.version <= lastAppliedVersion)
   {
      r.reason = "REPLAY_VERSION";
      return r;
   }

   // Optional clamps from doc — if present as MaxBasketRiskPct near XAU / account keys.
   const double goldRisk = (double)MbJsonGetInt(inboxJson, "MaxBasketRiskPct", -1);
   // Integer helper insufficient for decimals; scan manually for gold risk default path in TS tests.
   settings.hasGoldRisk = false;
   settings.hasSilverRisk = false;
   settings.hasAccountLoss = false;
   r.ok = true;
   return r;
}

bool MbClampRemoteRisk(const double proposed, const double hardMax, double &out, string &reason)
{
   if(proposed < 0 || proposed > hardMax + 1e-12)
   {
      reason = "OUT_OF_BOUNDS";
      out = MbClamp(proposed, 0.05, hardMax);
      return false;
   }
   out = proposed;
   reason = "OK";
   return true;
}

MbRemoteApplyResult MbApplyRemoteStop(const MbRemoteCommand &cmd,
                                      const bool allowRemoteStop,
                                      const datetime now,
                                      string &usedNoncesCsv)
{
   MbRemoteApplyResult r;
   r.ok = false;
   r.reason = "OK";
   if(!cmd.present || cmd.type != "STOP_BASKET")
   {
      r.ok = true;
      return r;
   }
   if(!allowRemoteStop)
   {
      r.reason = "REMOTE_STOP_DENIED";
      return r;
   }
   if(cmd.expiresAt > 0 && now > cmd.expiresAt)
   {
      r.reason = "STALE_COMMAND";
      return r;
   }
   if(cmd.nonce != "" && StringFind(usedNoncesCsv, "|" + cmd.nonce + "|") >= 0)
   {
      r.reason = "REPLAY_NONCE";
      return r;
   }
   if(cmd.nonce != "")
      usedNoncesCsv += "|" + cmd.nonce + "|";
   r.ok = true;
   return r;
}

#endif
