import { buildWeekBlocks, getMondayWeekStartKey, type WeekBlock } from "@/lib/schedule";
import type { WorkLog } from "@/lib/store";

export type BlockReport = WeekBlock & {
  loggedMinutes: number;
  logCount: number;
  allocatedMinutes: number;
  remainingMinutes: number;
  utilization: number;
  status: "open" | "balanced" | "busy" | "swamped";
  logs: WorkLog[];
};

export type WeeklyReport = {
  weekStart: string;
  weekEnd: string;
  totals: {
    loggedMinutes: number;
    committedMinutes: number;
    capacityMinutes: number;
    logCount: number;
    busiestBlock: string | null;
    openBlock: string | null;
  };
  blocks: BlockReport[];
};

export function buildWeeklyReport(logs: WorkLog[], weekStart = getMondayWeekStartKey()): WeeklyReport {
  const blocks = buildWeekBlocks(weekStart).map((block) => {
    const blockLogs = logs.filter((log) => log.blockId === block.id && log.localDateKey === block.dateKey);
    const loggedMinutes = blockLogs.reduce((total, log) => total + log.durationMinutes, 0);
    const allocatedMinutes = loggedMinutes + block.committedMinutes;
    const remainingMinutes = Math.max(0, block.capacityMinutes - allocatedMinutes);
    const utilization = Math.min(1, allocatedMinutes / block.capacityMinutes);

    return {
      ...block,
      loggedMinutes,
      logCount: blockLogs.length,
      allocatedMinutes,
      remainingMinutes,
      utilization,
      status: getBlockStatus(utilization, remainingMinutes),
      logs: blockLogs.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt)),
    };
  });

  const totals = blocks.reduce(
    (acc, block) => ({
      loggedMinutes: acc.loggedMinutes + block.loggedMinutes,
      committedMinutes: acc.committedMinutes + block.committedMinutes,
      capacityMinutes: acc.capacityMinutes + block.capacityMinutes,
      logCount: acc.logCount + block.logCount,
    }),
    { loggedMinutes: 0, committedMinutes: 0, capacityMinutes: 0, logCount: 0 },
  );

  const busiestBlock =
    [...blocks].sort((a, b) => b.allocatedMinutes - a.allocatedMinutes)[0]?.label ?? null;
  const openBlock =
    [...blocks].sort((a, b) => b.remainingMinutes - a.remainingMinutes)[0]?.label ?? null;

  return {
    weekStart,
    weekEnd: addDays(weekStart, 6),
    totals: {
      ...totals,
      busiestBlock,
      openBlock,
    },
    blocks,
  };
}

function getBlockStatus(utilization: number, remainingMinutes: number): BlockReport["status"] {
  if (utilization >= 0.88 || remainingMinutes <= 45) return "swamped";
  if (utilization >= 0.68) return "busy";
  if (utilization <= 0.25) return "open";
  return "balanced";
}

function addDays(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days, 12)).toISOString().slice(0, 10);
}
