import { SPEEDS } from "./types";

export interface PlaybackModel {
  length: number;
  index: number;
  playing: boolean;
  speed: number;
}

export type PlaybackAction =
  | { type: "play" | "pause" | "toggle" | "stepForward" | "stepBack" | "reset" }
  | { type: "seek"; index: number }
  | { type: "setSpeed"; speed: number }
  | { type: "setLength"; length: number }
  | { type: "advance"; steps: number };

function clampSpeed(speed: number) {
  return Math.min(SPEEDS[SPEEDS.length - 1], Math.max(SPEEDS[0], speed));
}

function clampIndex(index: number, length: number) {
  return Math.min(Math.max(0, length - 1), Math.max(0, Math.trunc(index)));
}

export function initialPlayback(length: number, speed = 2, autoplay = false): PlaybackModel {
  return { length, index: 0, playing: autoplay && length > 1, speed: clampSpeed(Number.isNaN(speed) ? 2 : speed) };
}

function move(state: PlaybackModel, index: number, playing = state.playing): PlaybackModel {
  const next = clampIndex(index, state.length);
  return { ...state, index: next, playing: playing && next < state.length - 1 };
}

export function playbackReducer(state: PlaybackModel, action: PlaybackAction): PlaybackModel {
  switch (action.type) {
    case "play":
      return move(state, state.index >= state.length - 1 ? 0 : state.index, true);
    case "pause":
      return state.playing ? { ...state, playing: false } : state;
    case "toggle":
      return playbackReducer(state, { type: state.playing ? "pause" : "play" });
    case "stepForward":
      return move(state, state.index + 1, false);
    case "stepBack":
      return move(state, state.index - 1, false);
    case "seek":
      return Number.isNaN(action.index) ? state : move(state, action.index);
    case "reset":
      return move(state, 0, false);
    case "setSpeed":
      return Number.isNaN(action.speed) ? state : { ...state, speed: clampSpeed(action.speed) };
    case "setLength":
      return initialPlayback(action.length, state.speed);
    case "advance":
      return state.playing ? move(state, state.index + action.steps) : state;
  }
}
