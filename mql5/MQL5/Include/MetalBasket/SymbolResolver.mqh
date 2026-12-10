#ifndef METALBASKET_SYMBOL_RESOLVER_MQH
#define METALBASKET_SYMBOL_RESOLVER_MQH

#include "Types.mqh"

// Resolve broker symbol names for gold/silver with aliases and optional suffix scan.
// Ambiguous matches fail closed.

string MbDefaultGoldAliases()
{
   return "XAUUSD,GOLD,XAUUSDm,XAUUSD.";
}

string MbDefaultSilverAliases()
{
   return "XAGUSD,SILVER,XAGUSDm,XAGUSD.";
}

bool MbSymbolExistsLocal(const string name)
{
   return (SymbolSelect(name, true) || SymbolInfoInteger(name, SYMBOL_EXIST) != 0);
}

void MbSplitCsv(const string csv, string &out[])
{
   ArrayResize(out, 0);
   string parts[];
   const int n = StringSplit(csv, ',', parts);
   for(int i = 0; i < n; i++)
   {
      string part = parts[i];
      StringTrimLeft(part);
      StringTrimRight(part);
      if(part == "")
         continue;
      const int sz = ArraySize(out);
      ArrayResize(out, sz + 1);
      out[sz] = part;
   }
}

string MbResolveMetalSymbol(const string preferred,
                            const string aliases_csv,
                            const string metal_base, // "XAU" or "XAG"
                            string &error)
{
   error = "";
   if(preferred != "" && MbSymbolExistsLocal(preferred))
      return preferred;

   string aliases[];
   MbSplitCsv(aliases_csv, aliases);
   for(int i = 0; i < ArraySize(aliases); i++)
   {
      if(MbSymbolExistsLocal(aliases[i]))
         return aliases[i];
   }

   // Scan Market Watch / available symbols for base metal + USD/account quote with any suffix.
   string matches[];
   ArrayResize(matches, 0);
   const int total = SymbolsTotal(false);
   for(int s = 0; s < total; s++)
   {
      const string name = SymbolName(s, false);
      string upper = name;
      StringToUpper(upper);
      if(StringFind(upper, metal_base) != 0 && StringFind(upper, metal_base) < 0)
         continue;
      // Accept names that start with metal base or contain it as a token prefix.
      if(!(StringFind(upper, metal_base) == 0 || StringFind(upper, metal_base) >= 0))
         continue;
      if(StringFind(upper, metal_base) < 0)
         continue;
      // Must look like XAU/XAG + USD (or account currency) with optional suffix.
      if(StringFind(upper, metal_base + "USD") < 0 && StringFind(upper, "USD") < 0)
      {
         // Allow GOLD / SILVER style already covered by aliases.
         if(metal_base == "XAU" && StringFind(upper, "GOLD") < 0)
            continue;
         if(metal_base == "XAG" && StringFind(upper, "SILVER") < 0)
            continue;
      }
      if(!MbSymbolExistsLocal(name))
         continue;
      const int m = ArraySize(matches);
      // Deduplicate
      bool seen = false;
      for(int j = 0; j < m; j++)
         if(matches[j] == name) { seen = true; break; }
      if(seen)
         continue;
      ArrayResize(matches, m + 1);
      matches[m] = name;
   }

   if(ArraySize(matches) == 1)
      return matches[0];
   if(ArraySize(matches) == 0)
   {
      error = "Symbol not found for " + metal_base + ". Set an explicit symbol input.";
      return "";
   }
   error = "Ambiguous symbols for " + metal_base + ". Set an explicit symbol input.";
   return "";
}

bool MbFillSymbolSpec(const string symbol, MbSymbolSpec &spec)
{
   ZeroMemory(spec);
   spec.symbol = symbol;
   if(symbol == "" || !MbSymbolExistsLocal(symbol))
   {
      spec.resolved = false;
      return false;
   }
   SymbolSelect(symbol, true);
   spec.resolved = true;
   spec.contractSize = SymbolInfoDouble(symbol, SYMBOL_TRADE_CONTRACT_SIZE);
   spec.tickValue = SymbolInfoDouble(symbol, SYMBOL_TRADE_TICK_VALUE);
   spec.tickSize = SymbolInfoDouble(symbol, SYMBOL_TRADE_TICK_SIZE);
   spec.digits = (int)SymbolInfoInteger(symbol, SYMBOL_DIGITS);
   spec.volumeMin = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MIN);
   spec.volumeStep = SymbolInfoDouble(symbol, SYMBOL_VOLUME_STEP);
   spec.volumeMax = SymbolInfoDouble(symbol, SYMBOL_VOLUME_MAX);
   spec.stopsLevel = (int)SymbolInfoInteger(symbol, SYMBOL_TRADE_STOPS_LEVEL);
   spec.freezeLevel = (int)SymbolInfoInteger(symbol, SYMBOL_TRADE_FREEZE_LEVEL);
   return true;
}

#endif
