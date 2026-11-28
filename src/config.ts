import os from "node:os";
import path from "node:path";

export const PROTOCOL_VERSION = 3 as const;
export const SERVER_NAME = "synthv-agent-bridge";
export const SERVER_VERSION = "0.3.2";

export interface BridgePaths {
  readonly directory: string;
  readonly requestFile: string;
  readonly processingFile: string;
  readonly responseFile: string;
  readonly statusFile: string;
  readonly stopFile: string;
  readonly reloadFile: string;
  readonly installFile: string;
  readonly lockFile: string;
  readonly sessionFile: string;
  readonly sidebarClientStatusFile: string;
  readonly sidebarRuntimeStatusFile: string;
}

export interface BridgeConfig {
  /** The named channel (SYNTHV_AGENT_BRIDGE_INSTANCE), or null for the default one. */
  readonly instance: string | null;
  readonly paths: BridgePaths;
  readonly timeoutMs: number;
  readonly pollIntervalMs: number;
  readonly lockWaitMs: number;
  readonly staleRequestMs: number;
  readonly statusStaleMs: number;
}

function positiveInteger(
  value: string | undefined,
  fallback: number,
  variableName: string,
): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(
      `${variableName} must be a positive integer; received ${JSON.stringify(value)}`,
    );
  }
  return parsed;
}

/** A valid instance name (1-40 letters, digits, "_" or "-"), null when unset; anything else is an error. */
export function instanceName(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed === "") {
    return null;
  }
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(trimmed)) {
    throw new Error(
      "SYNTHV_AGENT_BRIDGE_INSTANCE must be 1-40 letters, digits, '_' or '-'; " +
        `received ${JSON.stringify(value)}`,
    );
  }
  return trimmed;
}

export function loadConfig(
  env: NodeJS.ProcessEnv = process.env,
  systemTempDirectory: string = os.tmpdir(),
): BridgeConfig {
  const directory = path.resolve(
    env.SYNTHV_AGENT_BRIDGE_DIR?.trim() || systemTempDirectory,
  );
  // A named channel: several SynthV instances in one host each store a name in their project and use
  // their own "synthv-agent-bridge.<name>.*" files; this server talks to the one named here.
  const instance = instanceName(env.SYNTHV_AGENT_BRIDGE_INSTANCE);
  const prefix = path.join(directory, instance === null ? SERVER_NAME : `${SERVER_NAME}.${instance}`);

  // A cold SynthV host loads the Lua executor and initializes the IPC directory
  // on the first request, which regularly costs more than a warm round trip.
  const timeoutMs = positiveInteger(
    env.SYNTHV_AGENT_BRIDGE_TIMEOUT_MS,
    30_000,
    "SYNTHV_AGENT_BRIDGE_TIMEOUT_MS",
  );
  const pollIntervalMs = positiveInteger(
    env.SYNTHV_AGENT_BRIDGE_POLL_MS,
    10,
    "SYNTHV_AGENT_BRIDGE_POLL_MS",
  );
  const lockWaitMs = positiveInteger(
    env.SYNTHV_AGENT_BRIDGE_LOCK_WAIT_MS,
    1_000,
    "SYNTHV_AGENT_BRIDGE_LOCK_WAIT_MS",
  );
  const staleRequestMs = positiveInteger(
    env.SYNTHV_AGENT_BRIDGE_STALE_REQUEST_MS,
    60_000,
    "SYNTHV_AGENT_BRIDGE_STALE_REQUEST_MS",
  );
  const statusStaleMs = positiveInteger(
    env.SYNTHV_AGENT_BRIDGE_STATUS_STALE_MS,
    5_000,
    "SYNTHV_AGENT_BRIDGE_STATUS_STALE_MS",
  );

  if (staleRequestMs <= timeoutMs) {
    throw new Error(
      "SYNTHV_AGENT_BRIDGE_STALE_REQUEST_MS must be greater than " +
        "SYNTHV_AGENT_BRIDGE_TIMEOUT_MS so an active request cannot be recovered as stale.",
    );
  }

  return {
    instance,
    paths: {
      directory,
      requestFile: `${prefix}.request.json`,
      processingFile: `${prefix}.processing.json`,
      responseFile: `${prefix}.response.json`,
      statusFile: `${prefix}.status.json`,
      stopFile: `${prefix}.stop`,
      reloadFile: `${prefix}.reload`,
      installFile: `${prefix}.install.json`,
      lockFile: `${prefix}.lock`,
      sessionFile: `${prefix}.session.json`,
      sidebarClientStatusFile: `${prefix}.sidebar.client-status.txt`,
      sidebarRuntimeStatusFile: `${prefix}.sidebar.runtime-status.txt`,
    },
    timeoutMs,
    pollIntervalMs,
    // Waiting for the single-writer lock must never outlast the request itself.
    lockWaitMs: Math.min(lockWaitMs, timeoutMs),
    staleRequestMs,
    statusStaleMs,
  };
}
