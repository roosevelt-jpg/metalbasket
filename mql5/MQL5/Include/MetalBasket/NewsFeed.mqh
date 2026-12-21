#ifndef METALBASKET_NEWS_FEED_MQH
#define METALBASKET_NEWS_FEED_MQH

#include "Calendar.mqh"
#include "LinkStore.mqh"

// High-impact USD economic calendar via the terminal Calendar API (MT5 / broker calendar,
// which commonly mirrors Forex Factory-style prints) plus an optional Forex Factory JSON file/URL.
// SPEC: news filter applies USD high-impact to both metals; fail closed when filter on and feed unavailable (live).
// This pause blocks new entries around those events. It does not prevent losses.

struct MbNewsFeedResult
{
   bool     ok;          // false = Calendar API error
   datetime newsGmt;     // 0 = none in window; else active or next high-impact USD event
   string   reason;      // empty, or NEWS_FEED when ok=false
};

bool MbCalendarEventIsHighImpactUsd(const MqlCalendarValue &value)
{
   MqlCalendarEvent ev;
   if(!CalendarEventById(value.event_id, ev))
      return false;
   if(ev.importance != CALENDAR_IMPORTANCE_HIGH)
      return false;
   MqlCalendarCountry country;
   if(!CalendarCountryById(ev.country_id, country))
      return false;
   // USD events (US + any country quoting USD high-impact).
   if(country.currency == "USD")
      return true;
   if(country.code == "US" || country.code == "USA")
      return true;
   return false;
}

// Look back far enough to catch an in-progress blackout; look ahead for the next print.
MbNewsFeedResult MbFetchHighImpactUsdNews(const datetime nowGmt,
                                          const int newsBeforeMinutes,
                                          const int newsAfterMinutes,
                                          const int lookAheadHours)
{
   MbNewsFeedResult out;
   out.ok = true;
   out.newsGmt = 0;
   out.reason = "";

   const int beforeSec = MathMax(0, newsBeforeMinutes) * 60;
   const int afterSec = MathMax(0, newsAfterMinutes) * 60;
   const int aheadSec = MathMax(1, lookAheadHours) * 3600;
   const datetime from = nowGmt - afterSec - 3600;
   const datetime to = nowGmt + aheadSec;

   MqlCalendarValue values[];
   const int n = CalendarValueHistory(values, from, to, NULL, "USD");
   if(n < 0)
   {
      out.ok = false;
      out.reason = "NEWS_FEED";
      return out;
   }

   datetime active = 0;
   datetime upcoming = 0;
   for(int i = 0; i < n; i++)
   {
      if(!MbCalendarEventIsHighImpactUsd(values[i]))
         continue;
      const datetime t = values[i].time;
      if(t <= 0)
         continue;
      if(nowGmt >= t - beforeSec && nowGmt <= t + afterSec)
      {
         if(active == 0 || MathAbs((long)(t - nowGmt)) < MathAbs((long)(active - nowGmt)))
            active = t;
      }
      else if(t > nowGmt)
      {
         if(upcoming == 0 || t < upcoming)
            upcoming = t;
      }
   }

   out.newsGmt = (active != 0) ? active : upcoming;
   return out;
}

bool MbFfImpactHigh(const string chunk)
{
   string u = chunk;
   StringToUpper(u);
   return (StringFind(u, "\"IMPACT\":\"HIGH\"") >= 0) || (StringFind(u, "\"IMPACT\": \"HIGH\"") >= 0)
          || (StringFind(u, "\"IMPORTANCE\":\"HIGH\"") >= 0);
}

bool MbFfUsdCountry(const string chunk)
{
   string u = chunk;
   StringToUpper(u);
   return (StringFind(u, "\"COUNTRY\":\"USD\"") >= 0) || (StringFind(u, "\"COUNTRY\": \"USD\"") >= 0)
          || (StringFind(u, "\"CURRENCY\":\"USD\"") >= 0) || (StringFind(u, "\"COUNTRYCODE\":\"US\"") >= 0);
}

datetime MbParseIsoRoughNews(const string iso)
{
   // Accepts 2026-12-10T15:00:00Z or 2026-12-10 15:00:00. Offset suffixes are ignored (treated as given clock).
   string s = iso;
   StringReplace(s, "T", " ");
   StringReplace(s, "-", ".");
   const int z = StringFind(s, "Z");
   if(z >= 0)
      s = StringSubstr(s, 0, z);
   const int plus = StringFind(s, "+");
   if(plus >= 10)
      s = StringSubstr(s, 0, plus);
   return StringToTime(s);
}

datetime MbExtractJsonDate(const string chunk)
{
   string keys[3];
   keys[0] = "\"date\"";
   keys[1] = "\"time\"";
   keys[2] = "\"datetime\"";
   for(int k = 0; k < 3; k++)
   {
      const int at = StringFind(chunk, keys[k]);
      if(at < 0)
         continue;
      const int q1 = StringFind(chunk, "\"", at + StringLen(keys[k]) + 1);
      if(q1 < 0)
         continue;
      const int q2 = StringFind(chunk, "\"", q1 + 1);
      if(q2 < 0)
         continue;
      const datetime t = MbParseIsoRoughNews(StringSubstr(chunk, q1 + 1, q2 - q1 - 1));
      if(t > 0)
         return t;
   }
   return 0;
}

// Parse Forex Factory-style JSON (array or {events:[...]}) for high-impact USD prints.
MbNewsFeedResult MbFetchForexFactoryNews(const string json,
                                         const datetime nowGmt,
                                         const int newsBeforeMinutes,
                                         const int newsAfterMinutes)
{
   MbNewsFeedResult out;
   out.ok = false;
   out.newsGmt = 0;
   out.reason = "NEWS_FEED";
   if(json == "")
      return out;
   out.ok = true;
   out.reason = "";

   const int beforeSec = MathMax(0, newsBeforeMinutes) * 60;
   const int afterSec = MathMax(0, newsAfterMinutes) * 60;
   datetime active = 0;
   datetime upcoming = 0;
   int from = 0;
   while(from < StringLen(json))
   {
      const int obj = StringFind(json, "{", from);
      if(obj < 0)
         break;
      const int end = StringFind(json, "}", obj + 1);
      if(end < 0)
         break;
      const string chunk = StringSubstr(json, obj, end - obj + 1);
      from = end + 1;
      if(!MbFfImpactHigh(chunk) || !MbFfUsdCountry(chunk))
         continue;
      const datetime t = MbExtractJsonDate(chunk);
      if(t <= 0)
         continue;
      if(nowGmt >= t - beforeSec && nowGmt <= t + afterSec)
      {
         if(active == 0 || MathAbs((long)(t - nowGmt)) < MathAbs((long)(active - nowGmt)))
            active = t;
      }
      else if(t > nowGmt)
      {
         if(upcoming == 0 || t < upcoming)
            upcoming = t;
      }
   }
   out.newsGmt = (active != 0) ? active : upcoming;
   return out;
}

string MbHttpGetNews(const string url, const int timeoutMs)
{
   if(url == "")
      return "";
   char data[];
   char response[];
   string headers;
   ArrayResize(data, 0);
   ResetLastError();
   const int code = WebRequest("GET", url, "", timeoutMs, data, response, headers);
   if(code != 200)
      return "";
   return CharArrayToString(response, 0, WHOLE_ARRAY, CP_UTF8);
}

datetime MbEarlierNews(const datetime a, const datetime b)
{
   if(a <= 0)
      return b;
   if(b <= 0)
      return a;
   return (a < b) ? a : b;
}

// When filter is off: always ok with newsGmt=0.
// Tester/optimization: API errors soft-fail to "no news" so Strategy Tester can run without a calendar DB.
MbNewsFeedResult MbResolveNewsForFilter(const bool useNewsFilter,
                                        const datetime nowGmt,
                                        const MbCalendarConfig &cfg,
                                        const bool testerOrOptimize,
                                        const int lookAheadHours = 72,
                                        const string ffFile = "",
                                        const string ffUrl = "")
{
   MbNewsFeedResult out;
   out.ok = true;
   out.newsGmt = 0;
   out.reason = "";
   if(!useNewsFilter)
      return out;

   // Use the wider silver windows when fetching so one feed covers both metals' blackouts.
   const int before = MathMax(cfg.NewsBeforeMinutes, cfg.SilverNewsBeforeMinutes);
   const int after = MathMax(cfg.NewsAfterMinutes, cfg.SilverNewsAfterMinutes);
   MbNewsFeedResult mt5 = MbFetchHighImpactUsdNews(nowGmt, before, after, lookAheadHours);

   MbNewsFeedResult ff;
   ff.ok = false;
   ff.newsGmt = 0;
   ff.reason = "NEWS_FEED";
   string ffJson = "";
   if(ffFile != "")
      ffJson = MbReadTextFile(ffFile);
   if(ffJson == "" && ffUrl != "")
      ffJson = MbHttpGetNews(ffUrl, 4000);
   if(ffJson != "")
      ff = MbFetchForexFactoryNews(ffJson, nowGmt, before, after);

   if(mt5.ok || ff.ok)
   {
      out.ok = true;
      out.reason = "";
      out.newsGmt = MbEarlierNews(mt5.ok ? mt5.newsGmt : 0, ff.ok ? ff.newsGmt : 0);
      return out;
   }

   out.ok = false;
   out.reason = "NEWS_FEED";
   if(testerOrOptimize)
   {
      out.ok = true;
      out.newsGmt = 0;
      out.reason = "";
   }
   return out;
}

#endif
