#ifndef METALBASKET_REFPRICE_MQH
#define METALBASKET_REFPRICE_MQH

#include "Types.mqh"
#include "Json.mqh"
#include "LinkStore.mqh"

// Compare the broker quote to an external reference (Oanda-style JSON).
// Blocks new entries on drift or, on a live account, when the feed errors.
// Open baskets still exit under existing rules. This gate does not prevent losses.

struct MbRefQuote
{
   bool   ok;
   double bid;
   double ask;
   double mid;
   string source; // sample | file | url
   bool   sample;
};

struct MbRefGateResult
{
   bool   allowEntries;
   string reason; // "", REF_PRICE_DRIFT, REF_PRICE_FEED
   double brokerMid;
   double refMid;
   double drift;
};

string MbNormalizeInstrument(const string symbol)
{
   string s = symbol;
   StringToUpper(s);
   StringReplace(s, "/", "");
   StringReplace(s, "_", "");
   StringReplace(s, ".", "");
   StringReplace(s, "M", "");
   if(StringFind(s, "XAU") >= 0 || StringFind(s, "GOLD") >= 0)
      return "XAUUSD";
   if(StringFind(s, "XAG") >= 0 || StringFind(s, "SILVER") >= 0)
      return "XAGUSD";
   return s;
}

double MbJsonGetDoubleNear(const string json, const int from, const string name)
{
   const string key = "\"" + name + "\"";
   const int at = StringFind(json, key, from);
   if(at < 0)
      return 0.0;
   const int colon = StringFind(json, ":", at + StringLen(key));
   if(colon < 0)
      return 0.0;
   string digits = "";
   bool seen = false;
   for(int i = colon + 1; i < StringLen(json); i++)
   {
      const ushort ch = StringGetCharacter(json, i);
      if(!seen && (ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r' || ch == '"'))
         continue;
      if((ch >= '0' && ch <= '9') || ch == '.' || ch == '-' || ch == '+')
      {
         digits += ShortToString(ch);
         seen = true;
         continue;
      }
      if(seen)
         break;
   }
   if(digits == "")
      return 0.0;
   return StringToDouble(digits);
}

bool MbParseSimpleQuote(const string json, const string instrument, double &bid, double &ask)
{
   bid = 0.0;
   ask = 0.0;
   const int at = StringFind(json, "\"" + instrument + "\"");
   if(at < 0)
      return false;
   bid = MbJsonGetDoubleNear(json, at, "bid");
   ask = MbJsonGetDoubleNear(json, at, "ask");
   if(bid <= 0.0 && ask <= 0.0)
   {
      const double mid = MbJsonGetDoubleNear(json, at, "mid");
      if(mid > 0.0)
      {
         bid = mid;
         ask = mid;
      }
   }
   return (bid > 0.0 || ask > 0.0);
}

bool MbParseOandaStyleQuote(const string json, const string instrument, double &bid, double &ask)
{
   bid = 0.0;
   ask = 0.0;
   // Oanda instruments use an underscore: XAU_USD / XAG_USD.
   string oanda = instrument;
   if(instrument == "XAUUSD")
      oanda = "XAU_USD";
   if(instrument == "XAGUSD")
      oanda = "XAG_USD";
   int at = StringFind(json, "\"" + oanda + "\"");
   if(at < 0)
      at = StringFind(json, "\"" + instrument + "\"");
   if(at < 0)
      return false;
   const int bidsAt = StringFind(json, "\"bids\"", at);
   const int asksAt = StringFind(json, "\"asks\"", at);
   if(bidsAt >= 0)
      bid = MbJsonGetDoubleNear(json, bidsAt, "price");
   if(asksAt >= 0)
      ask = MbJsonGetDoubleNear(json, asksAt, "price");
   if(bid <= 0.0)
      bid = MbJsonGetDoubleNear(json, at, "bid");
   if(ask <= 0.0)
      ask = MbJsonGetDoubleNear(json, at, "ask");
   return (bid > 0.0 || ask > 0.0);
}

MbRefQuote MbParseReferenceQuote(const string json, const string symbol)
{
   MbRefQuote q;
   q.ok = false;
   q.bid = 0.0;
   q.ask = 0.0;
   q.mid = 0.0;
   q.source = "";
   q.sample = (StringFind(json, "\"sample\":true") >= 0) || (StringFind(json, "Sample") >= 0);
   if(json == "")
      return q;
   const string instrument = MbNormalizeInstrument(symbol);
   double bid = 0.0, ask = 0.0;
   if(!MbParseSimpleQuote(json, instrument, bid, ask))
      MbParseOandaStyleQuote(json, instrument, bid, ask);
   if(bid <= 0.0 && ask <= 0.0)
      return q;
   if(bid <= 0.0)
      bid = ask;
   if(ask <= 0.0)
      ask = bid;
   q.ok = true;
   q.bid = bid;
   q.ask = ask;
   q.mid = 0.5 * (bid + ask);
   q.source = q.sample ? "sample" : "file";
   return q;
}

string MbHttpGetText(const string url, const int timeoutMs)
{
   if(url == "")
      return "";
   char data[];
   char response[];
   string responseHeaders;
   ArrayResize(data, 0);
   ResetLastError();
   const int code = WebRequest("GET", url, "", timeoutMs, data, response, responseHeaders);
   if(code != 200)
      return "";
   return CharArrayToString(response, 0, WHOLE_ARRAY, CP_UTF8);
}

MbRefQuote MbLoadReferenceQuote(const string symbol,
                                const string feedFile,
                                const string feedUrl,
                                const int timeoutMs)
{
   MbRefQuote q;
   q.ok = false;
   q.bid = 0.0;
   q.ask = 0.0;
   q.mid = 0.0;
   q.source = "";
   q.sample = false;

   if(feedFile != "")
   {
      const string body = MbReadTextFile(feedFile);
      q = MbParseReferenceQuote(body, symbol);
      if(q.ok)
      {
         q.source = q.sample ? "sample" : "file";
         return q;
      }
   }
   if(feedUrl != "")
   {
      const string body = MbHttpGetText(feedUrl, timeoutMs);
      q = MbParseReferenceQuote(body, symbol);
      if(q.ok)
      {
         q.source = q.sample ? "sample" : "url";
         return q;
      }
   }
   return q;
}

double MbBrokerMid(const string symbol)
{
   const double bid = SymbolInfoDouble(symbol, SYMBOL_BID);
   const double ask = SymbolInfoDouble(symbol, SYMBOL_ASK);
   if(bid <= 0.0 && ask <= 0.0)
      return 0.0;
   if(bid <= 0.0)
      return ask;
   if(ask <= 0.0)
      return bid;
   return 0.5 * (bid + ask);
}

MbRefGateResult MbEvaluateReferenceGate(const bool enabled,
                                        const bool liveAccount,
                                        const bool testerOrOptimize,
                                        const string symbol,
                                        const double maxDriftPrice,
                                        const string feedFile,
                                        const string feedUrl,
                                        const int timeoutMs)
{
   MbRefGateResult out;
   out.allowEntries = true;
   out.reason = "";
   out.brokerMid = 0.0;
   out.refMid = 0.0;
   out.drift = 0.0;
   if(!enabled)
      return out;

   const MbRefQuote ref = MbLoadReferenceQuote(symbol, feedFile, feedUrl, timeoutMs);
   out.brokerMid = MbBrokerMid(symbol);
   if(!ref.ok || out.brokerMid <= 0.0)
   {
      // Live: fail closed. Tester may continue so Strategy Tester can run without a feed.
      if(liveAccount && !testerOrOptimize)
      {
         out.allowEntries = false;
         out.reason = "REF_PRICE_FEED";
      }
      return out;
   }

   out.refMid = ref.mid;
   out.drift = MathAbs(out.brokerMid - out.refMid);
   const double limit = MathMax(0.0, maxDriftPrice);
   if(limit > 0.0 && out.drift > limit)
   {
      out.allowEntries = false;
      out.reason = "REF_PRICE_DRIFT";
   }
   return out;
}

#endif
