export const TIME_ZONE = "America/New_York";

export const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export type DayName = (typeof DAYS)[number];
export type BlockPeriod = "morning" | "evening";
export type OffWindow = "sleep" | "nap";

export type Responsibility = {
  id: string;
  title: string;
  startsAtMinute: number;
  endsAtMinute: number;
  cadence: string;
  tone: "fixed" | "focus" | "maintenance" | "creative" | "open";
};

export type LionelBlockDefinition = {
  id: string;
  day: DayName;
  period: BlockPeriod;
  label: string;
  startsAtMinute: number;
  endsAtMinute: number;
  responsibilities: Responsibility[];
};

export type WeekBlock = LionelBlockDefinition & {
  dateKey: string;
  capacityMinutes: number;
  committedMinutes: number;
  openMinutesBeforeLogs: number;
};

export type ScheduleResolution =
  | {
      status: "active";
      timezone: typeof TIME_ZONE;
      at: string;
      localDateKey: string;
      localTime: string;
      day: DayName;
      minuteOfDay: number;
      block: LionelBlockDefinition;
      windowLabel: string;
      canSchedule: true;
      reason: null;
    }
  | {
      status: "blackout";
      timezone: typeof TIME_ZONE;
      at: string;
      localDateKey: string;
      localTime: string;
      day: DayName;
      minuteOfDay: number;
      blackout: OffWindow;
      windowLabel: string;
      canSchedule: false;
      reason: string;
    };

export type ScheduleCheck = {
  schedulable: boolean;
  timezone: typeof TIME_ZONE;
  startAt: string;
  endAt: string;
  reasons: string[];
  touchedBlocks: string[];
};

type LocalParts = {
  year: number;
  month: number;
  dayOfMonth: number;
  day: DayName;
  hour: number;
  minute: number;
};

const DAY_TO_INDEX = new Map<DayName, number>(DAYS.map((day, index) => [day, index]));
const BLOCK_STARTS = {
  morning: 6 * 60,
  evening: 16 * 60,
} satisfies Record<BlockPeriod, number>;
const BLOCK_ENDS = {
  morning: 14 * 60,
  evening: 24 * 60,
} satisfies Record<BlockPeriod, number>;

const fixedResponsibilities: Responsibility[] = [
  {
    id: "tuesday-evening-livestream",
    title: "Weekly livestream",
    startsAtMinute: 17 * 60,
    endsAtMinute: 18 * 60 + 30,
    cadence: "Tuesdays",
    tone: "creative",
  },
  {
    id: "thursday-evening-piano",
    title: "Piano lessons",
    startsAtMinute: 18 * 60,
    endsAtMinute: 21 * 60,
    cadence: "Thursdays",
    tone: "fixed",
  },
  {
    id: "sunday-morning-church",
    title: "Church",
    startsAtMinute: 9 * 60 + 30,
    endsAtMinute: 13 * 60 + 30,
    cadence: "Sundays",
    tone: "fixed",
  },
];

const blockPersonas: Record<string, string> = {
  "sunday-morning": "Church, review, and slower stewardship",
  "sunday-evening": "Weekly reset and launch prep",
  "monday-morning": "Fresh deep work and planning",
  "monday-evening": "Household admin and practical wins",
  "tuesday-morning": "Systems, errands, and maker work",
  "tuesday-evening": "Livestream energy and audience follow-through",
  "wednesday-morning": "Midweek push and unresolved work",
  "wednesday-evening": "Creative experiments and cleanup",
  "thursday-morning": "Lesson prep and business maintenance",
  "thursday-evening": "Piano lessons and teaching mode",
  "friday-morning": "Close loops and ship small",
  "friday-evening": "Social, music, and light creative work",
  "saturday-morning": "Home projects and spacious starts",
  "saturday-evening": "Recovery, play, and next-week notes",
};

export const BLOCK_DEFINITIONS: LionelBlockDefinition[] = DAYS.flatMap((day) =>
  (["morning", "evening"] as const).map((period) => {
    const id = blockId(day, period);

    return {
      id,
      day,
      period,
      label: `${day} ${capitalize(period)} Lionel`,
      startsAtMinute: BLOCK_STARTS[period],
      endsAtMinute: BLOCK_ENDS[period],
      responsibilities: [
        {
          id: `${id}-persona`,
          title: blockPersonas[id],
          startsAtMinute: BLOCK_STARTS[period],
          endsAtMinute: BLOCK_STARTS[period] + 45,
          cadence: "Weekly orientation",
          tone: "focus",
        },
        ...fixedResponsibilities.filter((responsibility) => {
          if (id === "tuesday-evening") return responsibility.id === "tuesday-evening-livestream";
          if (id === "thursday-evening") return responsibility.id === "thursday-evening-piano";
          if (id === "sunday-morning") return responsibility.id === "sunday-morning-church";
          return false;
        }),
      ],
    };
  }),
);

export function blockId(day: DayName, period: BlockPeriod) {
  return `${day.toLowerCase()}-${period}`;
}

export function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

export function minutesToClock(totalMinutes: number) {
  const normalized = totalMinutes === 24 * 60 ? 0 : totalMinutes;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

export function localParts(input: Date | string): LocalParts {
  const date = typeof input === "string" ? new Date(input) : input;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));

  return {
    year: Number(parts.year),
    month: Number(parts.month),
    dayOfMonth: Number(parts.day),
    day: parts.weekday as DayName,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
  };
}

export function localDateKey(input: Date | string) {
  const parts = localParts(input);
  return dateKey(parts.year, parts.month, parts.dayOfMonth);
}

export function localTimeLabel(input: Date | string) {
  const parts = localParts(input);
  const minuteOfDay = parts.hour * 60 + parts.minute;
  return minutesToClock(minuteOfDay);
}

export function dateKey(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function addDaysToDateKey(key: string, days: number) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return date.toISOString().slice(0, 10);
}

export function getMondayWeekStartKey(input: Date | string = new Date()) {
  const parts = localParts(input);
  const dayIndex = DAY_TO_INDEX.get(parts.day) ?? 0;
  const daysSinceMonday = (dayIndex + 6) % 7;
  return addDaysToDateKey(dateKey(parts.year, parts.month, parts.dayOfMonth), -daysSinceMonday);
}

export function getWeekDates(weekStartKey = getMondayWeekStartKey()) {
  return Array.from({ length: 7 }, (_, index) => addDaysToDateKey(weekStartKey, index));
}

export function findBlock(day: DayName, period: BlockPeriod) {
  return BLOCK_DEFINITIONS.find((block) => block.day === day && block.period === period);
}

export function getBlockById(id: string) {
  return BLOCK_DEFINITIONS.find((block) => block.id === id);
}

export function getScheduleResolution(input: Date | string = new Date()): ScheduleResolution {
  const date = typeof input === "string" ? new Date(input) : input;
  const parts = localParts(date);
  const minuteOfDay = parts.hour * 60 + parts.minute;
  const base = {
    timezone: TIME_ZONE as typeof TIME_ZONE,
    at: date.toISOString(),
    localDateKey: dateKey(parts.year, parts.month, parts.dayOfMonth),
    localTime: minutesToClock(minuteOfDay),
    day: parts.day,
    minuteOfDay,
  };

  if (minuteOfDay >= 6 * 60 && minuteOfDay < 14 * 60) {
    const block = findBlock(parts.day, "morning");
    if (!block) throw new Error(`No morning block for ${parts.day}`);

    return {
      ...base,
      status: "active",
      block,
      windowLabel: `${minutesToClock(block.startsAtMinute)}-${minutesToClock(block.endsAtMinute)}`,
      canSchedule: true,
      reason: null,
    };
  }

  if (minuteOfDay >= 14 * 60 && minuteOfDay < 16 * 60) {
    return {
      ...base,
      status: "blackout",
      blackout: "nap",
      windowLabel: "2:00 PM-4:00 PM",
      canSchedule: false,
      reason: "Nap window is protected.",
    };
  }

  if (minuteOfDay >= 16 * 60) {
    const block = findBlock(parts.day, "evening");
    if (!block) throw new Error(`No evening block for ${parts.day}`);

    return {
      ...base,
      status: "active",
      block,
      windowLabel: `${minutesToClock(block.startsAtMinute)}-${minutesToClock(block.endsAtMinute)}`,
      canSchedule: true,
      reason: null,
    };
  }

  return {
    ...base,
    status: "blackout",
    blackout: "sleep",
    windowLabel: "12:00 AM-6:00 AM",
    canSchedule: false,
    reason: "Sleep window is protected.",
  };
}

export function buildWeekBlocks(weekStartKey = getMondayWeekStartKey()): WeekBlock[] {
  const weekDates = getWeekDates(weekStartKey);
  const dateByDay = new Map<DayName, string>(
    weekDates.map((key) => {
      const date = new Date(`${key}T12:00:00Z`);
      const day = DAYS[date.getUTCDay()];
      return [day, key];
    }),
  );

  return BLOCK_DEFINITIONS.map((block) => {
    const capacityMinutes = block.endsAtMinute - block.startsAtMinute;
    const committedMinutes = sumFixedCommitmentMinutes(block);

    return {
      ...block,
      dateKey: dateByDay.get(block.day) ?? weekStartKey,
      capacityMinutes,
      committedMinutes,
      openMinutesBeforeLogs: Math.max(0, capacityMinutes - committedMinutes),
    };
  }).sort((a, b) => {
    const dateDelta = a.dateKey.localeCompare(b.dateKey);
    if (dateDelta !== 0) return dateDelta;
    return a.startsAtMinute - b.startsAtMinute;
  });
}

export function sumFixedCommitmentMinutes(block: LionelBlockDefinition) {
  return block.responsibilities
    .filter((responsibility) => responsibility.id !== `${block.id}-persona`)
    .reduce((total, responsibility) => total + responsibility.endsAtMinute - responsibility.startsAtMinute, 0);
}

export function checkScheduleWindow(startAt: string, endAt: string): ScheduleCheck {
  const start = new Date(startAt);
  const end = new Date(endAt);

  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end <= start) {
    return {
      schedulable: false,
      timezone: TIME_ZONE,
      startAt,
      endAt,
      reasons: ["Provide a valid startAt and endAt, with endAt after startAt."],
      touchedBlocks: [],
    };
  }

  const reasons = new Set<string>();
  const touchedBlocks = new Set<string>();
  const samples = buildIntervalSamples(start, end);

  for (const sample of samples) {
    const resolution = getScheduleResolution(sample);

    if (resolution.status === "blackout") {
      reasons.add(resolution.reason);
      continue;
    }

    touchedBlocks.add(resolution.block.label);

    const overlapping = resolution.block.responsibilities.find((responsibility) => {
      if (responsibility.id === `${resolution.block.id}-persona`) return false;
      return resolution.minuteOfDay >= responsibility.startsAtMinute && resolution.minuteOfDay < responsibility.endsAtMinute;
    });

    if (overlapping) {
      reasons.add(`${resolution.block.label} already has ${overlapping.title}.`);
    }
  }

  return {
    schedulable: reasons.size === 0,
    timezone: TIME_ZONE,
    startAt: start.toISOString(),
    endAt: end.toISOString(),
    reasons: Array.from(reasons),
    touchedBlocks: Array.from(touchedBlocks),
  };
}

function buildIntervalSamples(start: Date, end: Date) {
  const samples = [start];
  const stepMs = 5 * 60 * 1000;
  let cursor = new Date(Math.ceil((start.valueOf() + 1) / stepMs) * stepMs);

  while (cursor < end) {
    samples.push(cursor);
    cursor = new Date(cursor.valueOf() + stepMs);
  }

  samples.push(new Date(end.valueOf() - 1));
  return samples;
}
