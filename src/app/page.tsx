"use client";

import {
  Activity,
  CalendarClock,
  Check,
  Clock3,
  Command,
  Flame,
  Gauge,
  Loader2,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Period = "morning" | "evening";

type Responsibility = {
  id: string;
  title: string;
  startsAtMinute: number;
  endsAtMinute: number;
  cadence: string;
  tone: string;
};

type BlockReport = {
  id: string;
  day: string;
  period: Period;
  label: string;
  dateKey: string;
  startsAtMinute: number;
  endsAtMinute: number;
  responsibilities: Responsibility[];
  capacityMinutes: number;
  committedMinutes: number;
  openMinutesBeforeLogs: number;
  loggedMinutes: number;
  logCount: number;
  allocatedMinutes: number;
  remainingMinutes: number;
  utilization: number;
  status: "open" | "balanced" | "busy" | "swamped";
  logs: WorkLog[];
};

type WeeklyReport = {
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

type CurrentBlock =
  | {
      status: "active";
      timezone: string;
      at: string;
      localDateKey: string;
      localTime: string;
      day: string;
      block: {
        id: string;
        label: string;
        responsibilities: Responsibility[];
      };
      windowLabel: string;
      canSchedule: true;
    }
  | {
      status: "blackout";
      timezone: string;
      at: string;
      localDateKey: string;
      localTime: string;
      day: string;
      blackout: "sleep" | "nap";
      windowLabel: string;
      canSchedule: false;
      reason: string;
    };

type WorkLog = {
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
  day: string;
  period: Period | "off";
  blackout: "sleep" | "nap" | null;
  createdAt: string;
};

type ViewMode = "week" | "report" | "api";

const statusLabels: Record<BlockReport["status"], string> = {
  open: "Open",
  balanced: "Balanced",
  busy: "Busy",
  swamped: "Swamped",
};

export default function Home() {
  const [report, setReport] = useState<WeeklyReport | null>(null);
  const [logs, setLogs] = useState<WorkLog[]>([]);
  const [current, setCurrent] = useState<CurrentBlock | null>(null);
  const [mode, setMode] = useState<ViewMode>("week");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    durationMinutes: "10",
    notes: "",
    occurredAt: "",
  });

  async function refresh() {
    setError(null);
    const [reportResponse, logsResponse, currentResponse] = await Promise.all([
      fetch("/api/report", { cache: "no-store" }),
      fetch("/api/logs?limit=8", { cache: "no-store" }),
      fetch("/api/blocks/current", { cache: "no-store" }),
    ]);

    if (!reportResponse.ok || !logsResponse.ok || !currentResponse.ok) {
      throw new Error("The schedule desk could not refresh.");
    }

    setReport(await reportResponse.json());
    setLogs((await logsResponse.json()).logs);
    setCurrent(await currentResponse.json());
  }

  useEffect(() => {
    refresh()
      .catch((nextError: Error) => setError(nextError.message))
      .finally(() => setLoading(false));
  }, []);

  const currentBlockReport = useMemo(() => {
    if (!report || !current || current.status !== "active") return null;
    return report.blocks.find((block) => block.id === current.block.id && block.dateKey === current.localDateKey) ?? null;
  }, [current, report]);

  async function submitLog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.title.trim()) return;

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/logs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          durationMinutes: Number(form.durationMinutes),
          notes: form.notes || undefined,
          occurredAt: form.occurredAt ? new Date(form.occurredAt).toISOString() : undefined,
          source: "gui",
        }),
      });

      if (!response.ok) {
        const payload = await response.json();
        throw new Error(payload.error ?? "Could not log that task.");
      }

      setForm((previous) => ({ ...previous, title: "", notes: "" }));
      await refresh();
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "Could not log that task.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteLog(id: string) {
    setError(null);
    const response = await fetch(`/api/logs/${id}`, { method: "DELETE" });

    if (!response.ok) {
      setError("Could not delete that log.");
      return;
    }

    await refresh();
  }

  return (
    <main>
      <section className="top-band">
        <div className="shell">
          <header className="masthead">
            <div>
              <p className="eyebrow">America/New_York · 14 weekly handoffs</p>
              <h1>Intertemporal System 2</h1>
            </div>
            <button className="icon-button" type="button" onClick={() => void refresh()} aria-label="Refresh">
              <RefreshCw size={18} />
            </button>
          </header>

          <div className="workspace">
            <section className="dispatch-panel" aria-label="Current Lionel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Current window</p>
                  <h2>{current ? getCurrentTitle(current) : "Loading..."}</h2>
                </div>
                {current?.status === "active" ? <ShieldCheck size={28} /> : <Moon size={28} />}
              </div>

              <div className="current-grid">
                <Metric label="Local time" value={current?.localTime ?? "--"} icon={<Clock3 size={18} />} />
                <Metric
                  label="Window"
                  value={current ? compactWindowLabel(current.windowLabel) : "--"}
                  icon={<CalendarClock size={18} />}
                />
                <Metric
                  label="Logged"
                  value={currentBlockReport ? formatMinutes(currentBlockReport.loggedMinutes) : "--"}
                  icon={<Activity size={18} />}
                />
                <Metric
                  label="Remaining"
                  value={currentBlockReport ? formatMinutes(currentBlockReport.remainingMinutes) : "--"}
                  icon={<Gauge size={18} />}
                />
              </div>

              {current?.status === "active" ? (
                <ul className="responsibility-list">
                  {current.block.responsibilities.map((responsibility) => (
                    <li key={responsibility.id}>
                      <span>{responsibility.title}</span>
                      <strong>
                        {minutesToClock(responsibility.startsAtMinute)}-{minutesToClock(responsibility.endsAtMinute)}
                      </strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="blackout-note">{current?.reason ?? "Protected time."}</div>
              )}
            </section>

            <form className="log-panel" onSubmit={submitLog}>
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Task ledger</p>
                  <h2>Log finished work</h2>
                </div>
                <Plus size={28} />
              </div>

              <label>
                <span>Task</span>
                <input
                  value={form.title}
                  onChange={(event) => setForm((previous) => ({ ...previous, title: event.target.value }))}
                  placeholder="Cleaned the car"
                />
              </label>

              <div className="form-row">
                <label>
                  <span>Minutes</span>
                  <input
                    min="1"
                    max="1440"
                    type="number"
                    value={form.durationMinutes}
                    onChange={(event) =>
                      setForm((previous) => ({ ...previous, durationMinutes: event.target.value }))
                    }
                  />
                </label>
                <label>
                  <span>Occurred</span>
                  <input
                    type="datetime-local"
                    value={form.occurredAt}
                    onChange={(event) => setForm((previous) => ({ ...previous, occurredAt: event.target.value }))}
                  />
                </label>
              </div>

              <label>
                <span>Notes</span>
                <textarea
                  value={form.notes}
                  onChange={(event) => setForm((previous) => ({ ...previous, notes: event.target.value }))}
                  rows={3}
                  placeholder="Optional context"
                />
              </label>

              <button className="primary-button" type="submit" disabled={saving || !form.title.trim()}>
                {saving ? <Loader2 className="spin" size={18} /> : <Check size={18} />}
                <span>{saving ? "Logging" : "Log task"}</span>
              </button>

              {error ? <p className="error-line">{error}</p> : null}
            </form>

            <section className="orbit-panel" aria-label="Weekly orbit">
              <WeekOrbit blocks={report?.blocks ?? []} activeId={current?.status === "active" ? current.block.id : null} />
            </section>
          </div>
        </div>
      </section>

      <section className="content-band">
        <div className="shell">
          <div className="mode-bar" role="tablist" aria-label="Workspace view">
            {(["week", "report", "api"] as const).map((nextMode) => (
              <button
                key={nextMode}
                type="button"
                className={mode === nextMode ? "active" : ""}
                onClick={() => setMode(nextMode)}
              >
                {nextMode === "week" ? <CalendarClock size={16} /> : null}
                {nextMode === "report" ? <Flame size={16} /> : null}
                {nextMode === "api" ? <Command size={16} /> : null}
                <span>{capitalize(nextMode)}</span>
              </button>
            ))}
          </div>

          {loading ? <div className="loading-state">Loading the week...</div> : null}
          {!loading && report && mode === "week" ? <WeekGrid report={report} /> : null}
          {!loading && report && mode === "report" ? <ReportView report={report} logs={logs} onDelete={deleteLog} /> : null}
          {!loading && mode === "api" ? <ApiView /> : null}
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="metric">
      {icon}
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function WeekOrbit({ blocks, activeId }: { blocks: BlockReport[]; activeId: string | null }) {
  const ordered = blocks.length ? blocks : Array.from({ length: 14 }, (_, index) => null);

  return (
    <div className="orbit">
      <div className="orbit-core">
        <strong>14</strong>
        <span>Lionels</span>
      </div>
      {ordered.map((block, index) => {
        const angle = (index / 14) * Math.PI * 2 - Math.PI / 2;
        const x = Math.cos(angle) * 42 + 50;
        const y = Math.sin(angle) * 42 + 50;
        const isActive = block?.id === activeId;

        return (
          <div
            className={`orbit-node ${isActive ? "active" : ""} ${block?.status ?? "loading"}`}
            key={block?.id ?? index}
            style={{ left: `${x}%`, top: `${y}%` }}
            title={block?.label}
          >
            {block ? `${block.day.slice(0, 2)} ${block.period.charAt(0).toUpperCase()}` : ""}
          </div>
        );
      })}
    </div>
  );
}

function WeekGrid({ report }: { report: WeeklyReport }) {
  return (
    <div className="block-grid">
      {report.blocks.map((block) => (
        <article className={`block-card ${block.status}`} key={`${block.dateKey}-${block.id}`}>
          <div className="block-card-top">
            <div>
              <p>{block.dateKey}</p>
              <h3>{block.label}</h3>
            </div>
            <span>{statusLabels[block.status]}</span>
          </div>

          <div className="capacity-line" aria-label={`${Math.round(block.utilization * 100)} percent allocated`}>
            <span style={{ width: `${Math.round(block.utilization * 100)}%` }} />
          </div>

          <div className="block-stats">
            <strong>{formatMinutes(block.loggedMinutes)}</strong>
            <span>logged</span>
            <strong>{formatMinutes(block.committedMinutes)}</strong>
            <span>fixed</span>
            <strong>{formatMinutes(block.remainingMinutes)}</strong>
            <span>open</span>
          </div>

          <ul className="mini-list">
            {block.responsibilities.map((responsibility) => (
              <li key={responsibility.id}>
                <span>{responsibility.title}</span>
                <strong>
                  {minutesToClock(responsibility.startsAtMinute)}-{minutesToClock(responsibility.endsAtMinute)}
                </strong>
              </li>
            ))}
          </ul>
        </article>
      ))}
    </div>
  );
}

function ReportView({
  report,
  logs,
  onDelete,
}: {
  report: WeeklyReport;
  logs: WorkLog[];
  onDelete: (id: string) => void;
}) {
  return (
    <div className="report-layout">
      <section className="summary-strip">
        <Metric label="Logged" value={formatMinutes(report.totals.loggedMinutes)} icon={<Activity size={18} />} />
        <Metric label="Fixed" value={formatMinutes(report.totals.committedMinutes)} icon={<CalendarClock size={18} />} />
        <Metric label="Capacity" value={formatMinutes(report.totals.capacityMinutes)} icon={<Gauge size={18} />} />
        <Metric label="Entries" value={String(report.totals.logCount)} icon={<Check size={18} />} />
      </section>

      <section className="insight-grid">
        <article>
          <p className="eyebrow">Most loaded</p>
          <h3>{report.totals.busiestBlock ?? "No data"}</h3>
        </article>
        <article>
          <p className="eyebrow">Most available</p>
          <h3>{report.totals.openBlock ?? "No data"}</h3>
        </article>
      </section>

      <section className="log-list" aria-label="Recent logs">
        {logs.length ? (
          logs.map((log) => (
            <article key={log.id} className="log-item">
              <div>
                <p>{formatDateTime(log.occurredAt)}</p>
                <h3>{log.title}</h3>
                <span>{log.blockLabel}</span>
              </div>
              <strong>{formatMinutes(log.durationMinutes)}</strong>
              <button type="button" className="icon-button subtle" onClick={() => onDelete(log.id)} aria-label="Delete log">
                <Trash2 size={16} />
              </button>
            </article>
          ))
        ) : (
          <div className="empty-state">No logs yet.</div>
        )}
      </section>
    </div>
  );
}

function ApiView() {
  return (
    <div className="api-grid">
      <Endpoint method="GET" path="/api/blocks/current" />
      <Endpoint method="GET" path="/api/blocks?weekStart=2026-06-01" />
      <Endpoint method="POST" path="/api/logs" body={'{ "title": "Cleaned the car", "durationMinutes": 10 }'} />
      <Endpoint method="GET" path="/api/report?weekStart=2026-06-01" />
      <Endpoint
        method="POST"
        path="/api/schedule/check"
        body={'{ "startAt": "2026-06-02T17:00:00-04:00", "endAt": "2026-06-02T18:00:00-04:00" }'}
      />
    </div>
  );
}

function Endpoint({ method, path, body }: { method: string; path: string; body?: string }) {
  return (
    <article className="endpoint-card">
      <div>
        <strong>{method}</strong>
        <code>{path}</code>
      </div>
      {body ? <pre>{body}</pre> : null}
    </article>
  );
}

function getCurrentTitle(current: CurrentBlock) {
  if (current.status === "active") return current.block.label;
  return `${current.day} ${capitalize(current.blackout)} Window`;
}

function minutesToClock(totalMinutes: number) {
  const normalized = totalMinutes === 24 * 60 ? 0 : totalMinutes;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function compactWindowLabel(value: string) {
  return value
    .replaceAll(":00 ", " ")
    .replaceAll("12 AM", "Midnight");
}

function formatMinutes(minutes: number) {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return remainder ? `${hours}h ${remainder}m` : `${hours}h`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
