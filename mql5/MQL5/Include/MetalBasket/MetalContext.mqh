#ifndef METALBASKET_METAL_CONTEXT_MQH
#define METALBASKET_METAL_CONTEXT_MQH

#include "Types.mqh"
#include "Config.mqh"
#include "SymbolResolver.mqh"

// Per-metal state machine transitions (session 10). Entries/exits land in session 11.

void MbInitContext(MbMetalContext &ctx,
                   const ENUM_MB_METAL metal,
                   const bool enabled,
                   const string preferred_symbol,
                   const string aliases,
                   const long magic,
                   const MbMetalPreset &preset,
                   string &error)
{
   ZeroMemory(ctx);
   ctx.metal = metal;
   ctx.enabled = enabled;
   ctx.magic = magic;
   ctx.preset = preset;
   ctx.state = MB_STATE_INIT;
   ctx.paused = false;
   ctx.blockReason = "";
   ctx.cycleId = "";
   ctx.cyclesToday = 0;
   ctx.cooldownUntil = 0;
   ctx.lastBarTime = 0;
   ctx.lastSignalScore = 0;
   error = "";

   if(!enabled)
   {
      ctx.state = MB_STATE_IDLE;
      ctx.symbol = "";
      return;
   }

   const string base = metal == MB_METAL_XAU ? "XAU" : "XAG";
   const string resolved = MbResolveMetalSymbol(preferred_symbol, aliases, base, error);
   if(resolved == "")
   {
      ctx.state = MB_STATE_HALTED;
      ctx.blockReason = error;
      return;
   }
   ctx.symbol = resolved;
   if(!MbFillSymbolSpec(resolved, ctx.spec))
   {
      error = "Failed to read symbol specs for " + resolved;
      ctx.state = MB_STATE_HALTED;
      ctx.blockReason = error;
      return;
   }
   ctx.state = MB_STATE_IDLE;
}

string MbNewCycleId(const ENUM_MB_METAL metal, const datetime now, const int seq)
{
   const string day = TimeToString(now, TIME_DATE);
   string compact = day;
   StringReplace(compact, ".", "");
   return MbMetalName(metal) + "-" + compact + "-" + StringFormat("%04d", seq);
}

bool MbCanEnter(const MbMetalContext &ctx, const datetime now, string &reason)
{
   reason = "";
   if(!ctx.enabled)
   {
      reason = "DISABLED";
      return false;
   }
   if(ctx.paused)
   {
      reason = "PAUSED";
      return false;
   }
   if(ctx.state == MB_STATE_HALTED || ctx.state == MB_STATE_RECOVERY || ctx.state == MB_STATE_DAILY_LOCK)
   {
      reason = MbStateName(ctx.state);
      return false;
   }
   if(ctx.state == MB_STATE_COOLDOWN && now < ctx.cooldownUntil)
   {
      reason = "COOLDOWN";
      return false;
   }
   if(ctx.cyclesToday >= ctx.preset.MaxCyclesPerDay)
   {
      reason = "MAX_CYCLES";
      return false;
   }
   if(ctx.state != MB_STATE_IDLE && ctx.state != MB_STATE_COOLDOWN)
   {
      reason = "BUSY_" + MbStateName(ctx.state);
      return false;
   }
   return true;
}

bool MbTransition(MbMetalContext &ctx, const ENUM_MB_STATE next, const datetime now, string &error)
{
   error = "";
   const ENUM_MB_STATE cur = ctx.state;

   // Protective exits and halt are always allowed.
   if(next == MB_STATE_HALTED || next == MB_STATE_EXITING || next == MB_STATE_RECOVERY)
   {
      ctx.state = next;
      return true;
   }

   if(cur == MB_STATE_HALTED && next != MB_STATE_IDLE)
   {
      error = "HALTED requires operator reset to IDLE when flat";
      return false;
   }

   if(cur == MB_STATE_IDLE && next == MB_STATE_ENTERING)
   {
      string reason;
      if(!MbCanEnter(ctx, now, reason))
      {
         error = reason;
         return false;
      }
      ctx.cyclesToday++;
      ctx.cycleId = MbNewCycleId(ctx.metal, now, ctx.cyclesToday);
      ctx.state = MB_STATE_ENTERING;
      return true;
   }

   if(cur == MB_STATE_ENTERING && next == MB_STATE_MANAGING)
   {
      ctx.state = MB_STATE_MANAGING;
      return true;
   }

   if(cur == MB_STATE_MANAGING && next == MB_STATE_EXITING)
   {
      ctx.state = MB_STATE_EXITING;
      return true;
   }

   if(cur == MB_STATE_EXITING && next == MB_STATE_COOLDOWN)
   {
      ctx.state = MB_STATE_COOLDOWN;
      ctx.cooldownUntil = now + ctx.preset.CooldownSeconds;
      ctx.cycleId = "";
      return true;
   }

   if(cur == MB_STATE_COOLDOWN && next == MB_STATE_IDLE)
   {
      if(now < ctx.cooldownUntil)
      {
         error = "COOLDOWN active";
         return false;
      }
      ctx.state = MB_STATE_IDLE;
      return true;
   }

   if(next == MB_STATE_DAILY_LOCK)
   {
      ctx.state = MB_STATE_DAILY_LOCK;
      return true;
   }

   if(cur == MB_STATE_DAILY_LOCK && next == MB_STATE_IDLE)
   {
      ctx.state = MB_STATE_IDLE;
      return true;
   }

   if(cur == MB_STATE_HALTED && next == MB_STATE_IDLE)
   {
      ctx.state = MB_STATE_IDLE;
      ctx.blockReason = "";
      return true;
   }

   // Allow COOLDOWN → ENTERING only after cooldown elapsed (fresh signal path via IDLE preferred).
   if(cur == MB_STATE_COOLDOWN && next == MB_STATE_ENTERING)
   {
      if(now < ctx.cooldownUntil)
      {
         error = "COOLDOWN active";
         return false;
      }
      ctx.state = MB_STATE_IDLE;
      return MbTransition(ctx, MB_STATE_ENTERING, now, error);
   }

   error = "Illegal transition " + MbStateName(cur) + " -> " + MbStateName(next);
   return false;
}

bool MbIsBasketActive(const MbMetalContext &ctx)
{
   return ctx.state == MB_STATE_ENTERING || ctx.state == MB_STATE_MANAGING || ctx.state == MB_STATE_EXITING;
}

#endif
