import { promises as fs } from "node:fs";
import path from "node:path";
import { getBlockById, getScheduleResolution, localDateKey, type BlockPeriod, type DayName } from "@/lib/schedule";

export type WorkLog = {
  id: string;
  title: string;
  notes: string | null;
  tags: string[];
  source: string;
  durationMinutes: number;
  occurredAt: string;
  localDateKey: string;
  blockId: string | null;
  blockLabel: string;
  day: DayName;
  period: BlockPeriod | "off";
  blackout: "sleep" | "nap" | null;
  createdAt: string;
};

export type CreateLogInput = {
  title: string;
  durationMinutes: number;
  occurredAt?: string;
  notes?: string | null;
  tags?: string[];
  source?: string;
  blockId?: string;
};

type DataFile = {
  logs: WorkLog[];
};

const REDIS_LOG_KEY = "intertemporal-system2:v1:logs";
const localDataPath = path.join(process.cwd(), ".data", "intertemporal.json");

export async function listLogs(options: { weekStart?: string; limit?: number } = {}) {
  const logs = await readLogs();
  const weekStart = options.weekStart;
  const filtered = weekStart
    ? logs.filter((log) => log.localDateKey >= weekStart && log.localDateKey <= addDays(weekStart, 6))
    : logs;

  return filtered
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, options.limit ?? filtered.length);
}

export async function createLog(input: CreateLogInput) {
  const now = new Date();
  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : now;
  const resolution = getScheduleResolution(occurredAt);
  const overrideBlock = input.blockId ? getBlockById(input.blockId) : null;
  const activeBlock = resolution.status === "active" ? resolution.block : overrideBlock;

  const log: WorkLog = {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    notes: input.notes?.trim() || null,
    tags: Array.from(new Set((input.tags ?? []).map((tag) => tag.trim()).filter(Boolean))),
    source: input.source?.trim() || "agent",
    durationMinutes: input.durationMinutes,
    occurredAt: occurredAt.toISOString(),
    localDateKey: localDateKey(occurredAt),
    blockId: activeBlock?.id ?? null,
    blockLabel:
      activeBlock?.label ??
      `${resolution.day} ${resolution.status === "blackout" ? resolution.blackout : "Off"} Window`,
    day: activeBlock?.day ?? resolution.day,
    period: activeBlock?.period ?? "off",
    blackout: resolution.status === "blackout" && !overrideBlock ? resolution.blackout : null,
    createdAt: now.toISOString(),
  };

  const logs = await readLogs();
  await writeLogs([log, ...logs]);
  return log;
}

export async function deleteLog(id: string) {
  const logs = await readLogs();
  const nextLogs = logs.filter((log) => log.id !== id);
  await writeLogs(nextLogs);
  return { deleted: nextLogs.length !== logs.length };
}

async function readLogs(): Promise<WorkLog[]> {
  const redisConfig = getRedisConfig();

  if (redisConfig) {
    const { Redis } = await import("@upstash/redis");
    const redis = new Redis(redisConfig);
    return ((await redis.get<WorkLog[]>(REDIS_LOG_KEY)) ?? []).filter(Boolean);
  }

  try {
    const raw = await fs.readFile(localDataPath, "utf8");
    const parsed = JSON.parse(raw) as DataFile;
    return parsed.logs ?? [];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

async function writeLogs(logs: WorkLog[]) {
  const redisConfig = getRedisConfig();

  if (redisConfig) {
    const { Redis } = await import("@upstash/redis");
    const redis = new Redis(redisConfig);
    await redis.set(REDIS_LOG_KEY, logs);
    return;
  }

  await fs.mkdir(path.dirname(localDataPath), { recursive: true });
  await fs.writeFile(localDataPath, JSON.stringify({ logs }, null, 2));
}

function getRedisConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

  if (!url || !token) return null;
  return { url, token };
}

function addDays(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days, 12)).toISOString().slice(0, 10);
}
