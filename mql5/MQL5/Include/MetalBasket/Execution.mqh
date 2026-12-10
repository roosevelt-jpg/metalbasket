#ifndef METALBASKET_EXECUTION_MQH
#define METALBASKET_EXECUTION_MQH

#include "Json.mqh"
#include "LinkStore.mqh"

// Session 11: latency logging helpers. Live OrderSend wiring stays demo-gated;
// this module records timing so unit tests and later VPS runs can assert p95.

struct MbEntryLatency
{
   ulong barCloseMs;
   ulong orderSendMs;
   ulong fillMs;
   long  barToSendMs;
   long  sendToFillMs;
};

void MbLatencyMarkBarClose(MbEntryLatency &lat)
{
   lat.barCloseMs = GetMicrosecondCount() / 1000;
   lat.orderSendMs = 0;
   lat.fillMs = 0;
   lat.barToSendMs = -1;
   lat.sendToFillMs = -1;
}

void MbLatencyMarkSend(MbEntryLatency &lat)
{
   lat.orderSendMs = GetMicrosecondCount() / 1000;
   if(lat.barCloseMs > 0)
      lat.barToSendMs = (long)(lat.orderSendMs - lat.barCloseMs);
}

void MbLatencyMarkFill(MbEntryLatency &lat)
{
   lat.fillMs = GetMicrosecondCount() / 1000;
   if(lat.orderSendMs > 0)
      lat.sendToFillMs = (long)(lat.fillMs - lat.orderSendMs);
}

string MbLatencyJson(const MbEntryLatency &lat, const string metal)
{
   return
      "{"
      + "\"eventId\":" + MbJsonString("lat-" + metal + "-" + IntegerToString((int)lat.barCloseMs)) + ","
      + "\"type\":" + MbJsonString("ENTRY_LATENCY") + ","
      + "\"data\":{"
      + "\"metal\":" + MbJsonString(metal) + ","
      + "\"barToSendMs\":" + IntegerToString((int)lat.barToSendMs) + ","
      + "\"sendToFillMs\":" + IntegerToString((int)lat.sendToFillMs)
      + "}}";
}

bool MbAppendLatencyEvent(const long login, const long magic, const MbEntryLatency &lat, const string metal)
{
   const string path = MbEventsFilePath(login, magic);
   MbEnsureFolder(path);
   int h = FileOpen(path, FILE_READ | FILE_WRITE | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      h = FileOpen(path, FILE_WRITE | FILE_TXT | FILE_ANSI | FILE_COMMON);
   if(h == INVALID_HANDLE)
      return false;
   FileSeek(h, 0, SEEK_END);
   FileWriteString(h, MbLatencyJson(lat, metal) + "\n");
   FileClose(h);
   return true;
}

#endif
