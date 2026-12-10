#ifndef METALBASKET_TELEMETRY_MQH
#define METALBASKET_TELEMETRY_MQH

#include "LinkStore.mqh"
#include "Json.mqh"
#include "Types.mqh"
#include "AccountGuard.mqh"
#include "License.mqh"

// Atomic state.json + append-only events.jsonl under Common/Files.

bool MbTelemetryWriteState(const long login,
                           const long magic,
                           const string eaTimeIso,
                           const string accountJson,
                           const string guardJson,
                           const string metalsJson,
                           const string settingsJson,
                           const string versionsJson)
{
   const string body =
      "{"
      + "\"eaTime\":" + MbJsonString(eaTimeIso) + ","
      + "\"account\":" + accountJson + ","
      + "\"guard\":" + guardJson + ","
      + "\"metals\":" + metalsJson + ","
      + "\"settings\":" + settingsJson + ","
      + "\"versions\":" + versionsJson
      + "}";
   return MbWriteTextFile(MbStateFilePath(login, magic), body);
}

bool MbTelemetryAppendEvent(const long login,
                            const long magic,
                            const string eventId,
                            const int seq,
                            const string type,
                            const string eaTimeIso,
                            const string dataJson)
{
   const string path = MbEventsFilePath(login, magic);
   MbEnsureFolder(path);
   const string line =
      "{"
      + "\"eventId\":" + MbJsonString(eventId) + ","
      + "\"seq\":" + IntegerToString(seq) + ","
      + "\"type\":" + MbJsonString(type) + ","
      + "\"eaTime\":" + MbJsonString(eaTimeIso) + ","
      + "\"data\":" + dataJson
      + "}";
   int h = FileOpen(path, FILE_READ | FILE_WRITE | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      h = FileOpen(path, FILE_WRITE | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return false;
   FileSeek(h, 0, SEEK_END);
   FileWriteString(h, line + "\n");
   FileClose(h);
   return true;
}

#endif
