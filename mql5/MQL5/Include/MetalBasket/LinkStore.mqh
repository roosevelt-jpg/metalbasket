#ifndef METALBASKET_LINK_STORE_MQH
#define METALBASKET_LINK_STORE_MQH

#include "Json.mqh"

// Device credentials under Common/Files/MetalBasket/<login>/device.json
// Never stores MT5 passwords.

string MbDeviceFilePath(const long login)
{
   return "MetalBasket\\" + IntegerToString(login) + "\\device.json";
}

string MbStateFilePath(const long login, const long magic)
{
   return "MetalBasket\\" + IntegerToString(login) + "\\" + IntegerToString(magic) + "\\state.json";
}

string MbEventsFilePath(const long login, const long magic)
{
   return "MetalBasket\\" + IntegerToString(login) + "\\" + IntegerToString(magic) + "\\events.jsonl";
}

string MbInboxFilePath(const long login, const long magic)
{
   return "MetalBasket\\" + IntegerToString(login) + "\\" + IntegerToString(magic) + "\\inbox.json";
}

string MbEventsArchivePath(const long login, const long magic)
{
   return "MetalBasket\\" + IntegerToString(login) + "\\" + IntegerToString(magic) + "\\events.archive.jsonl";
}

bool MbEnsureFolder(const string relative_file)
{
   string path = relative_file;
   StringReplace(path, "/", "\\");
   int slash = StringFind(path, "\\");
   while(slash >= 0)
   {
      const string dir = StringSubstr(path, 0, slash);
      FolderCreate(dir, FILE_COMMON);
      slash = StringFind(path, "\\", slash + 1);
   }
   return true;
}

bool MbWriteTextFile(const string relative_path, const string contents)
{
   MbEnsureFolder(relative_path);
   const string tmp = relative_path + ".tmp";
   int h = FileOpen(tmp, FILE_WRITE | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return false;
   FileWriteString(h, contents);
   FileClose(h);
   FileDelete(relative_path, FILE_COMMON);
   return FileMove(tmp, 0, relative_path, FILE_REWRITE | FILE_COMMON);
}

string MbReadTextFile(const string relative_path)
{
   if(!FileIsExist(relative_path, FILE_COMMON))
      return "";
   int h = FileOpen(relative_path, FILE_READ | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return "";
   string out = "";
   while(!FileIsEnding(h))
      out += FileReadString(h) + (FileIsEnding(h) ? "" : "\n");
   FileClose(h);
   return out;
}

bool MbSaveDevice(const long login, const string device_id, const string device_secret)
{
   const string path = MbDeviceFilePath(login);
   const string json =
      "{"
      + "\"deviceId\":" + MbJsonString(device_id) + ","
      + "\"deviceSecret\":" + MbJsonString(device_secret) + ","
      + "\"login\":" + MbJsonString(IntegerToString(login))
      + "}";
   return MbWriteTextFile(path, json);
}

bool MbLoadDevice(const long login, string &device_id, string &device_secret)
{
   const string json = MbReadTextFile(MbDeviceFilePath(login));
   if(json == "")
      return false;
   device_id = MbJsonGetString(json, "deviceId");
   device_secret = MbJsonGetString(json, "deviceSecret");
   return (device_id != "" && device_secret != "");
}

#endif
