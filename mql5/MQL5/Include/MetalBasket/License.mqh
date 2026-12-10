#ifndef METALBASKET_LICENSE_MQH
#define METALBASKET_LICENSE_MQH

struct MbLicense
{
   datetime expiresAt;
   bool     valid;
   string   reason;
};

void MbLicenseInit(MbLicense &lic)
{
   lic.expiresAt = 0;
   lic.valid = true; // Strategy Tester / first boot: allow until a lease arrives
   lic.reason = "";
}

void MbLicenseApply(MbLicense &lic, const datetime expiresAt, const bool tester)
{
   if(tester)
   {
      lic.valid = true;
      lic.reason = "";
      lic.expiresAt = expiresAt;
      return;
   }
   lic.expiresAt = expiresAt;
   lic.valid = true;
   lic.reason = "";
}

bool MbLicenseAllowsEntries(MbLicense &lic, const datetime now, const bool tester)
{
   if(tester)
      return true;
   if(lic.expiresAt <= 0)
   {
      // No lease yet: fail closed for live after grace is handled by caller; default block entries.
      lic.valid = false;
      lic.reason = "LICENSE_MISSING";
      return false;
   }
   if(now > lic.expiresAt)
   {
      lic.valid = false;
      lic.reason = "LICENSE_EXPIRED";
      return false;
   }
   lic.valid = true;
   lic.reason = "";
   return true;
}

#endif
