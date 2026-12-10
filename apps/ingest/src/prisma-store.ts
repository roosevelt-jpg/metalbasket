import { prisma } from "@metalbasket/db";
import { decryptString, encryptString, hashPairingCode } from "@metalbasket/shared/crypto";
import type { HeartbeatBody, IngestEvent, IngestStore, Pairing } from "./store.js";

export function prismaStore(): IngestStore {
  return {
    async findPairing(code): Promise<Pairing | null> {
      const device = await prisma.device.findFirst({
        where: { pairingCodeHash: hashPairingCode(code), status: "PENDING" },
        include: { tradingAccount: true },
      });
      if (!device?.pairingExpiresAt) return null;
      return {
        id: device.id,
        tradingAccountId: device.tradingAccountId,
        secret: "",
        status: device.status,
        login: device.tradingAccount.mt5Login,
        server: device.tradingAccount.mt5Server,
        code,
        expiresAt: device.pairingExpiresAt,
      };
    },
    async completePairing(deviceId, secret) {
      await prisma.device.update({
        where: { id: deviceId },
        data: {
          deviceSecretEnc: encryptString(secret),
          status: "PAIRED",
          pairingCodeHash: null,
          pairingExpiresAt: null,
        },
      });
    },
    async findDevice(deviceId) {
      const device = await prisma.device.findUnique({
        where: { id: deviceId },
        include: { tradingAccount: true },
      });
      if (!device?.deviceSecretEnc) return null;
      return {
        id: device.id,
        tradingAccountId: device.tradingAccountId,
        secret: decryptString(device.deviceSecretEnc),
        status: device.status,
        login: device.tradingAccount.mt5Login,
        server: device.tradingAccount.mt5Server,
      };
    },
    async saveHeartbeat(device, body: HeartbeatBody) {
      const equity = body.account.equity;
      const balance = body.account.balance;
      const gold = body.metals.find((metal) => metal.metal === "XAU")?.state ?? null;
      const silver = body.metals.find((metal) => metal.metal === "XAG")?.state ?? null;
      await prisma.telemetrySnapshot.create({
        data: {
          tradingAccountId: device.tradingAccountId,
          eaTime: new Date(body.eaTime),
          json: body,
          sampleData: false,
        },
      });
      await prisma.accountStatus.upsert({
        where: { tradingAccountId: device.tradingAccountId },
        create: {
          tradingAccountId: device.tradingAccountId,
          lastSeenAt: new Date(),
          equity,
          balance,
          guardState: body.guard.state,
          goldState: gold,
          silverState: silver,
          linkHealth: "ONLINE",
          sampleData: false,
        },
        update: {
          lastSeenAt: new Date(),
          equity,
          balance,
          guardState: body.guard.state,
          goldState: gold,
          silverState: silver,
          linkHealth: "ONLINE",
        },
      });
      await prisma.device.update({ where: { id: device.id }, data: { lastSeenAt: new Date() } });
    },
    async saveEvents(device, events: IngestEvent[]) {
      let max = 0;
      for (const event of events) {
        const existing = await prisma.tradeEvent.findUnique({
          where: { tradingAccountId_eventId: { tradingAccountId: device.tradingAccountId, eventId: event.eventId } },
        });
        if (existing) {
          max = Math.max(max, existing.seq);
          continue;
        }
        await prisma.tradeEvent.create({
          data: {
            tradingAccountId: device.tradingAccountId,
            eventId: event.eventId,
            seq: event.seq,
            type: event.type,
            eaTime: new Date(event.eaTime),
            json: event.data ?? {},
            sampleData: false,
          },
        });
        max = Math.max(max, event.seq);
      }
      return max;
    },
  };
}
