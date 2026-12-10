#ifndef METALBASKET_HMAC_MQH
#define METALBASKET_HMAC_MQH

// HMAC-SHA256 and SHA-256 helpers for MetalLink request signing.
// Uses MQL5 CryptEncode. Keyed CryptEncode computes HMAC when the key array is non-empty.

string MbBytesToHex(const uchar &bytes[])
{
   string hex = "";
   const int n = ArraySize(bytes);
   for(int i = 0; i < n; i++)
      hex += StringFormat("%02x", bytes[i]);
   return hex;
}

bool MbStringToUtf8(const string text, uchar &out[])
{
   const int chars = StringToCharArray(text, out, 0, WHOLE_ARRAY, CP_UTF8);
   if(chars <= 0)
      return false;
   // StringToCharArray includes a trailing 0 byte; drop it for hashing.
   if(ArraySize(out) > 0 && out[ArraySize(out) - 1] == 0)
      ArrayResize(out, ArraySize(out) - 1);
   return ArraySize(out) >= 0;
}

string MbSha256Hex(const string text)
{
   uchar data[];
   uchar digest[];
   uchar empty_key[];
   if(!MbStringToUtf8(text, data))
      return "";
   if(!CryptEncode(CRYPT_HASH_SHA256, data, empty_key, digest))
      return "";
   return MbBytesToHex(digest);
}

string MbHmacSha256Hex(const string secret, const string message)
{
   uchar key[];
   uchar data[];
   uchar digest[];
   if(!MbStringToUtf8(secret, key))
      return "";
   if(!MbStringToUtf8(message, data))
      return "";
   if(!CryptEncode(CRYPT_HASH_SHA256, data, key, digest))
      return "";
   return MbBytesToHex(digest);
}

// Request MAC: HMAC-SHA256(secret, timestamp + "\n" + method + "\n" + path + "\n" + sha256(body))
string MbRequestMac(const string secret,
                    const string timestamp,
                    const string method,
                    const string path,
                    const string body)
{
   const string body_hash = MbSha256Hex(body);
   if(body_hash == "")
      return "";
   const string material = timestamp + "\n" + method + "\n" + path + "\n" + body_hash;
   return MbHmacSha256Hex(secret, material);
}

#endif
