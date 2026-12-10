#ifndef METALBASKET_JSON_MQH
#define METALBASKET_JSON_MQH

// Minimal JSON string helpers for MetalLink (no third-party dependency).

string MbJsonEscape(const string value)
{
   string out = value;
   StringReplace(out, "\\", "\\\\");
   StringReplace(out, "\"", "\\\"");
   StringReplace(out, "\n", "\\n");
   StringReplace(out, "\r", "\\r");
   StringReplace(out, "\t", "\\t");
   return out;
}

string MbJsonString(const string value)
{
   return "\"" + MbJsonEscape(value) + "\"";
}

string MbJsonNumber(const double value, const int digits = 2)
{
   return DoubleToString(value, digits);
}

string MbJsonBool(const bool value)
{
   return value ? "true" : "false";
}

string MbJsonNull()
{
   return "null";
}

// Extract a top-level string field "name":"value" (best-effort, for pair response).
string MbJsonGetString(const string json, const string name)
{
   const string key = "\"" + name + "\"";
   const int at = StringFind(json, key);
   if(at < 0)
      return "";
   const int colon = StringFind(json, ":", at + StringLen(key));
   if(colon < 0)
      return "";
   const int q1 = StringFind(json, "\"", colon + 1);
   if(q1 < 0)
      return "";
   const int q2 = StringFind(json, "\"", q1 + 1);
   if(q2 < 0)
      return "";
   return StringSubstr(json, q1 + 1, q2 - q1 - 1);
}

int MbJsonGetInt(const string json, const string name, const int fallback = 0)
{
   const string key = "\"" + name + "\"";
   const int at = StringFind(json, key);
   if(at < 0)
      return fallback;
   const int colon = StringFind(json, ":", at + StringLen(key));
   if(colon < 0)
      return fallback;
   string digits = "";
   for(int i = colon + 1; i < StringLen(json); i++)
   {
      const ushort ch = StringGetCharacter(json, i);
      if(ch == ' ' || ch == '\t' || ch == '\n' || ch == '\r')
         continue;
      if((ch >= '0' && ch <= '9') || ch == '-')
         digits += ShortToString(ch);
      else
         break;
   }
   if(digits == "")
      return fallback;
   return (int)StringToInteger(digits);
}

#endif
