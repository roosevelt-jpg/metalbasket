#ifndef METALBASKET_EXPOSURE_CAP_MQH
#define METALBASKET_EXPOSURE_CAP_MQH

#include "Types.mqh"
#include "Config.mqh"
#include "HardLimits.mqh"

enum ENUM_MB_CORR_MODE
{
   MB_CORR_SAME_DIRECTION_FULL = 0,
   MB_CORR_BLOCK_OPPOSITE = 1
};

struct MbOpenRisk
{
   double openRiskMoney;     // sum of loss-to-stop of open bot positions
   double openNotionalMoney; // volume * contract * price (account ccy approx)
   int    activeBaskets;     // metals with open basket
   int    goldDirection;     // 1 buy, -1 sell, 0 flat
   int    silverDirection;
};

struct MbCapResult
{
   bool   allowed;
   double volume;       // possibly reduced
   string reason;       // CAP_SKIP / BLOCK_OPPOSITE / MAX_BASKETS / OK
};

double MbRoundLotDown(const double volume, const double vmin, const double vstep)
{
   if(volume < vmin)
      return 0;
   if(vstep <= 0)
      return vmin;
   const double steps = MathFloor((volume + 1e-12) / vstep);
   const double rounded = steps * vstep;
   if(rounded + 1e-12 < vmin)
      return 0;
   return rounded;
}

MbCapResult MbApplyExposureCap(const MbAccountPreset &preset,
                               const MbOpenRisk &open,
                               const ENUM_MB_METAL metal,
                               const int proposedDirection, // 1 or -1
                               const double equity,
                               const double proposedRiskMoney,
                               const double proposedNotionalMoney,
                               const double proposedVolume,
                               const double volumeMin,
                               const double volumeStep,
                               const ENUM_MB_CORR_MODE corrMode)
{
   MbCapResult result;
   result.allowed = false;
   result.volume = 0;
   result.reason = "CAP_SKIP";

   if(equity <= 0 || proposedVolume <= 0)
   {
      result.reason = "INVALID";
      return result;
   }

   const bool otherActive = (metal == MB_METAL_XAU) ? (open.silverDirection != 0) : (open.goldDirection != 0);
   if(preset.MaxConcurrentBaskets <= 1 && otherActive &&
      ((metal == MB_METAL_XAU && open.goldDirection == 0) || (metal == MB_METAL_XAG && open.silverDirection == 0)))
   {
      // Starting a new basket while the other metal already has one.
      result.reason = "MAX_BASKETS";
      return result;
   }

   if(corrMode == MB_CORR_BLOCK_OPPOSITE)
   {
      const int otherDir = (metal == MB_METAL_XAU) ? open.silverDirection : open.goldDirection;
      if(otherDir != 0 && otherDir != proposedDirection)
      {
         result.reason = "BLOCK_OPPOSITE";
         return result;
      }
   }

   const double maxRiskMoney = equity * preset.MaxCombinedOpenRiskPct / 100.0;
   const double maxNotionalMoney = equity * preset.MaxCombinedNotionalPct / 100.0;
   const double roomRisk = maxRiskMoney - open.openRiskMoney;
   const double roomNotional = maxNotionalMoney - open.openNotionalMoney;
   if(roomRisk <= 0 || roomNotional <= 0)
   {
      result.reason = "CAP_SKIP";
      return result;
   }

   double scale = 1.0;
   if(proposedRiskMoney > roomRisk && proposedRiskMoney > 0)
      scale = MathMin(scale, roomRisk / proposedRiskMoney);
   if(proposedNotionalMoney > roomNotional && proposedNotionalMoney > 0)
      scale = MathMin(scale, roomNotional / proposedNotionalMoney);

   double volume = MbRoundLotDown(proposedVolume * scale, volumeMin, volumeStep);
   if(volume <= 0)
   {
      result.reason = "CAP_SKIP";
      return result;
   }
   result.allowed = true;
   result.volume = volume;
   result.reason = (scale < 1.0 - 1e-9) ? "CAP_REDUCED" : "OK";
   return result;
}

ENUM_MB_METAL MbPriorityFirst(const ENUM_MB_METAL priority)
{
   return priority;
}

ENUM_MB_METAL MbPrioritySecond(const ENUM_MB_METAL priority)
{
   return priority == MB_METAL_XAU ? MB_METAL_XAG : MB_METAL_XAU;
}

#endif
