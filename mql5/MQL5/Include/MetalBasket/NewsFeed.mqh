#ifndef METALBASKET_NEWS_FEED_MQH
#define METALBASKET_NEWS_FEED_MQH

#include "Calendar.mqh"

// High-impact USD economic calendar via the terminal Calendar API.
// SPEC: news filter applies USD high-impact to both metals; fail closed when filter on and feed unavailable (live).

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

// When filter is off: always ok with newsGmt=0.
// Tester/optimization: API errors soft-fail to "no news" so Strategy Tester can run without a calendar DB.
MbNewsFeedResult MbResolveNewsForFilter(const bool useNewsFilter,
                                        const datetime nowGmt,
                                        const MbCalendarConfig &cfg,
                                        const bool testerOrOptimize,
                                        const int lookAheadHours = 72)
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
   out = MbFetchHighImpactUsdNews(nowGmt, before, after, lookAheadHours);
   if(!out.ok && testerOrOptimize)
   {
      out.ok = true;
      out.newsGmt = 0;
      out.reason = "";
   }
   return out;
}

#endif
