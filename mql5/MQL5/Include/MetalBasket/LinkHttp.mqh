#ifndef METALBASKET_LINK_HTTP_MQH
#define METALBASKET_LINK_HTTP_MQH

#include "Hmac.mqh"

// Thin WebRequest wrapper. Never sends MT5 passwords.

struct MbHttpResult
{
   int    status;
   string body;
   string error;
};

string MbTrimTrailingSlash(const string url)
{
   string out = url;
   while(StringLen(out) > 0 && StringGetCharacter(out, StringLen(out) - 1) == '/')
      out = StringSubstr(out, 0, StringLen(out) - 1);
   return out;
}

MbHttpResult MbHttpPost(const string base_url,
                        const string path,
                        const string body,
                        const int timeout_ms,
                        const string device_id = "",
                        const string device_secret = "")
{
   MbHttpResult result;
   result.status = 0;
   result.body = "";
   result.error = "";

   const string url = MbTrimTrailingSlash(base_url) + path;
   string headers = "Content-Type: application/json\r\n";
   if(device_id != "" && device_secret != "")
   {
      const string ts = IntegerToString((long)TimeGMT());
      const string mac = MbRequestMac(device_secret, ts, "POST", path, body);
      if(mac == "")
      {
         result.error = "HMAC failed";
         return result;
      }
      headers += "X-Device-Id: " + device_id + "\r\n";
      headers += "X-Timestamp: " + ts + "\r\n";
      headers += "X-Signature: " + mac + "\r\n";
   }

   char data[];
   char response[];
   string response_headers;
   StringToCharArray(body, data, 0, WHOLE_ARRAY, CP_UTF8);
   if(ArraySize(data) > 0 && data[ArraySize(data) - 1] == 0)
      ArrayResize(data, ArraySize(data) - 1);

   ResetLastError();
   const int code = WebRequest("POST", url, headers, timeout_ms, data, response, response_headers);
   if(code == -1)
   {
      result.error = "WebRequest failed err=" + IntegerToString(GetLastError()) +
                     " (allow the API URL under Tools > Options > Expert Advisors)";
      return result;
   }
   result.status = code;
   result.body = CharArrayToString(response, 0, WHOLE_ARRAY, CP_UTF8);
   return result;
}

#endif
