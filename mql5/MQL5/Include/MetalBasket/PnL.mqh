#ifndef METALBASKET_PNL_MQH
#define METALBASKET_PNL_MQH

// Bot daily P&L: realized deals + open floating for our magics since broker-day start.
// Used by AccountDailyLossLimitPct / AccountDailyProfitTargetPct (SPEC).

datetime MbBrokerDayStart(const datetime now)
{
   MqlDateTime t;
   TimeToStruct(now, t);
   t.hour = 0;
   t.min = 0;
   t.sec = 0;
   return StructToTime(t);
}

bool MbMagicOwned(const long magic, const long magicGold, const long magicSilver)
{
   return magic == magicGold || magic == magicSilver;
}

double MbSumOpenBotPnl(const long magicGold, const long magicSilver)
{
   double sum = 0.0;
   const int total = PositionsTotal();
   for(int i = 0; i < total; i++)
   {
      const ulong ticket = PositionGetTicket(i);
      if(ticket == 0)
         continue;
      if(!PositionSelectByTicket(ticket))
         continue;
      const long magic = (long)PositionGetInteger(POSITION_MAGIC);
      if(!MbMagicOwned(magic, magicGold, magicSilver))
         continue;
      sum += PositionGetDouble(POSITION_PROFIT);
      sum += PositionGetDouble(POSITION_SWAP);
   }
   return sum;
}

double MbSumClosedBotPnl(const long magicGold, const long magicSilver, const datetime dayStart, const datetime now)
{
   double sum = 0.0;
   if(dayStart <= 0 || now < dayStart)
      return 0.0;
   if(!HistorySelect(dayStart, now + 1))
      return 0.0;
   const int total = HistoryDealsTotal();
   for(int i = 0; i < total; i++)
   {
      const ulong ticket = HistoryDealGetTicket(i);
      if(ticket == 0)
         continue;
      const long magic = (long)HistoryDealGetInteger(ticket, DEAL_MAGIC);
      if(!MbMagicOwned(magic, magicGold, magicSilver))
         continue;
      const long dtype = HistoryDealGetInteger(ticket, DEAL_TYPE);
      if(dtype != DEAL_TYPE_BUY && dtype != DEAL_TYPE_SELL)
         continue;
      sum += HistoryDealGetDouble(ticket, DEAL_PROFIT);
      sum += HistoryDealGetDouble(ticket, DEAL_SWAP);
      sum += HistoryDealGetDouble(ticket, DEAL_COMMISSION);
      sum += HistoryDealGetDouble(ticket, DEAL_FEE);
   }
   return sum;
}

double MbBotDailyPnl(const long magicGold, const long magicSilver, const datetime now)
{
   const datetime dayStart = MbBrokerDayStart(now);
   return MbSumClosedBotPnl(magicGold, magicSilver, dayStart, now) + MbSumOpenBotPnl(magicGold, magicSilver);
}

#endif
