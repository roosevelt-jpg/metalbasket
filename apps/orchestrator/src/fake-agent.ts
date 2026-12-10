import { decryptHostedSecret, type HostedEnvelopeColumns } from "@metalbasket/shared/kms";
import type { FastifyInstance } from "fastify";

/** Local fake host agent — pulls jobs, unwraps credentials via agent KMS identity, reports result. */
export async function runFakeAgentOnce(input: {
  app: FastifyInstance;
  hostName: string;
  token: string;
}): Promise<{
  jobId: string | null;
  decrypted: boolean;
  plaintextPresentInResponse: boolean;
}> {
  const headers = {
    "x-agent-token": input.token,
    "x-agent-host": input.hostName,
  };

  await input.app.inject({
    method: "POST",
    url: "/v1/agent/heartbeat",
    headers,
    payload: { cpuPct: 12, ramPct: 40, agentVersion: "fake-0.0.1" },
  });

  const jobsRes = await input.app.inject({
    method: "GET",
    url: "/v1/agent/jobs",
    headers,
  });
  const body = jobsRes.json() as {
    jobs: {
      id: string;
      type: string;
      instanceId: string | null;
      credentialEnvelope: HostedEnvelopeColumns | null;
    }[];
  };

  const raw = jobsRes.body;
  const plaintextPresentInResponse =
    raw.includes("SampleHostedPass") || raw.includes('"password"');

  const job = body.jobs[0];
  if (!job) {
    return { jobId: null, decrypted: false, plaintextPresentInResponse };
  }

  let decrypted = false;
  if (job.credentialEnvelope) {
    const plain = decryptHostedSecret(job.credentialEnvelope, "agent");
    decrypted = plain.length > 0;
    // Never send plaintext back to the orchestrator.
  }

  await input.app.inject({
    method: "POST",
    url: `/v1/agent/jobs/${job.id}/result`,
    headers,
    payload: {
      status: "SUCCEEDED",
      instanceStatus: "RUNNING",
    },
  });

  if (job.instanceId) {
    await input.app.inject({
      method: "POST",
      url: `/v1/agent/instances/${job.instanceId}/status`,
      headers,
      payload: { status: "RUNNING", memoryMb: 512 },
    });
  }

  return { jobId: job.id, decrypted, plaintextPresentInResponse };
}
