#ifndef METALBASKET_CALENDAR_MQH
#define METALBASKET_CALENDAR_MQH

// Session / news / rollover / weekend gates. Pure time rules; calendar feed wired later.

struct MbCalendarConfig
{
   int  NewsBeforeMinutes;
   int  NewsAfterMinutes;
   int  RolloverExcludeMinutes;
   int  FridayFlatMinutes;
   bool CloseBeforeWeekend;
   int  RolloverHourGmt; // broker rollover approx, default 21
};

void MbCalendarDefaults(MbCalendarConfig &cfg)
{
   cfg.NewsBeforeMinutes = 30;
   cfg.NewsAfterMinutes = 30;
   cfg.RolloverExcludeMinutes = 15;
   cfg.FridayFlatMinutes = 30;
   cfg.CloseBeforeWeekend = true;
   cfg.RolloverHourGmt = 21;
}

bool MbInNewsBlackout(const datetime now, const datetime newsTime, const MbCalendarConfig &cfg)
{
   if(newsTime <= 0)
      return false;
   const int before = cfg.NewsBeforeMinutes * 60;
   const int after = cfg.NewsAfterMinutes * 60;
   return (now >= newsTime - before && now <= newsTime + after);
}

bool MbInRolloverWindow(const datetime nowGmt, const MbCalendarConfig &cfg)
{
   MqlDateTime t;
   TimeToStruct(nowGmt, t);
   const int minutes = t.hour * 60 + t.min;
   const int center = cfg.RolloverHourGmt * 60;
   const int half = cfg.RolloverExcludeMinutes;
   return (minutes >= center - half && minutes <= center + half);
}

bool MbWeekendOrFridayFlat(const datetime nowGmt, const MbCalendarConfig &cfg, bool &shouldCloseOpen)
{
   shouldCloseOpen = false;
   MqlDateTime t;
   TimeToStruct(nowGmt, t);
   // 0=Sunday ... 5=Friday 6=Saturday in MQL? day_of_week: 0 Sunday
   if(t.day_of_week == 0 || t.day_of_week == 6)
   {
      shouldCloseOpen = cfg.CloseBeforeWeekend;
      return true;
   }
   if(t.day_of_week == 5)
   {
      const int minutes = t.hour * 60 + t.min;
      const int flatFrom = 24 * 60 - cfg.FridayFlatMinutes;
      if(minutes >= flatFrom)
      {
         shouldCloseOpen = cfg.CloseBeforeWeekend;
         return true;
      }
   }
   return false;
}

bool MbSessionAllowsEntries(const datetime nowGmt,
                            const datetime nextNewsGmt,
                            const MbCalendarConfig &cfg,
                            string &reason,
                            bool &closeOpen)
{
   reason = "";
   closeOpen = false;
   if(MbWeekendOrFridayFlat(nowGmt, cfg, closeOpen))
   {
      reason = "WEEKEND_FLAT";
      return false;
   }
   if(MbInRolloverWindow(nowGmt, cfg))
   {
      reason = "ROLLOVER";
      return false;
   }
   if(MbInNewsBlackout(nowGmt, nextNewsGmt, cfg))
   {
      reason = "NEWS_BLACKOUT";
      return false;
   }
   return true;
}

#endif
