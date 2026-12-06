export const simulationStep=1/60;

export const timeConfig = {
  worldTimeScale: 20,
  initialWorldTime: 6 * 60 * 60,
  checkpointSeconds: 15,
  maxSkipSeconds: 24 * 60 * 60,
};

export type TimeState = { worldTime: number; playTime: number };

export function readTimeState(value?: unknown): TimeState {
  const saved = value && typeof value === 'object' ? value as Partial<TimeState> : {};
  const seconds = (time: unknown, fallback: number) =>
    typeof time === 'number' && Number.isFinite(time) && time >= 0 ? time : fallback;
  return {
    worldTime: seconds(saved.worldTime, timeConfig.initialWorldTime),
    playTime: seconds(saved.playTime, 0),
  };
}

const twoDigits = (n: number) => String(n).padStart(2, '0');

export function worldTimeText(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const day = Math.floor(minutes / 1440) + 1;
  return `第${day}日 ${twoDigits(Math.floor(minutes / 60) % 24)}:${twoDigits(minutes % 60)}`;
}

export function timeText(seconds: number) {
  if (seconds === Infinity) return '不限时';
  const whole = Math.max(0, Math.floor(seconds));
  return `${twoDigits(Math.floor(whole / 60))}:${twoDigits(whole % 60)}`;
}

export class RaidClock {
  private seconds = 0;

  constructor(readonly id: string, readonly duration: number) {}

  get elapsed() { return this.seconds; }
  get remaining() { return Math.max(0, this.duration - this.seconds); }

  advance(seconds: number) {
    if (Number.isFinite(seconds) && seconds > 0) this.seconds = Math.min(this.duration, this.seconds + seconds);
  }
}

type PauseReason = 'raid-pause' | 'loading' | 'page-hide' | 'viewmodel';

export class TimeManager {
  private last: number;
  private readonly pauses = new Set<PauseReason>();
  private currentRaid?: RaidClock;

  constructor(private readonly state: () => TimeState | undefined,
    private readonly now: () => number = () => performance.now(),
    private readonly worldTimeScale = timeConfig.worldTimeScale) {
    this.last = now();
  }

  get paused() { return this.pauses.size > 0; }
  get raid() { return this.currentRaid; }

  update() {
    const now = this.now();
    const seconds = Math.max(0, (now - this.last) / 1000);
    this.last = now;
    const state = this.state();
    if (this.paused || !state) return;
    state.worldTime += seconds * this.worldTimeScale;
    state.playTime += seconds;
    this.currentRaid?.advance(seconds);
  }

  pause(reason: PauseReason) {
    this.update();
    this.pauses.add(reason);
  }

  resume(reason: PauseReason) {
    this.update();
    this.pauses.delete(reason);
  }

  skipWorldTime(seconds: number) {
    const state=this.state();
    if (!state || this.currentRaid || !Number.isFinite(seconds) || seconds<=0 || seconds>timeConfig.maxSkipSeconds) return false;
    this.update();
    state.worldTime+=seconds;
    return true;
  }

  startRaid(clock: RaidClock) {
    this.update();
    this.currentRaid = clock;
    return this.currentRaid;
  }

  endRaid() {
    this.currentRaid = undefined;
    this.update();
  }
}
