// Integration contract for the playback engine used by every Sorting Lab view.

export interface PlaybackState {
  /** Current frame index in [0, length - 1]. */
  index: number;
  playing: boolean;
  /** Operations per second. */
  speed: number;
  /** True when index === length - 1. */
  atEnd: boolean;
}

export interface PlaybackControls {
  play(): void; // restarts from 0 when at the end
  pause(): void;
  toggle(): void;
  stepForward(): void; // pauses
  stepBack(): void; // pauses
  seek(index: number): void; // clamps
  reset(): void; // index 0, paused
  setSpeed(speed: number): void; // clamps to SPEEDS range
}

export type Playback = PlaybackState & PlaybackControls;

/** Speed presets in operations per second, offered by the speed control. */
export const SPEEDS = [0.5, 1, 2, 4, 8, 16, 32, 64] as const;
