import { describe, expect, it } from "vitest";
import { initialPlayback, playbackReducer } from "../src/lab/player/playbackReducer";

describe("playbackReducer", () => {
  it("advances to the final frame, pauses, and restarts from the beginning", () => {
    const start = initialPlayback(5, 4, true);
    const end = playbackReducer(start, { type: "advance", steps: 7 });
    expect(start).toMatchObject({ index: 0, playing: true });
    expect(end).toMatchObject({ index: 4, playing: false });
    expect(playbackReducer(end, { type: "play" })).toEqual(start);
  });

  it("steps while pausing and clamps manual seeks", () => {
    const start = initialPlayback(4, 2, true);
    const step = playbackReducer(start, { type: "stepForward" });
    expect(step).toMatchObject({ index: 1, playing: false });
    const back = playbackReducer(step, { type: "stepBack" });
    expect(back).toMatchObject({ index: 0, playing: false });
    expect(playbackReducer(back, { type: "stepBack" }).index).toBe(0);
    expect(playbackReducer(start, { type: "seek", index: -5 }).index).toBe(0);
    expect(playbackReducer(start, { type: "seek", index: Infinity })).toMatchObject({ index: 3, playing: false });
  });

  it("clamps speed, keeps the speed on reset, and stops when length changes", () => {
    const start = initialPlayback(8, 100, true);
    expect(start.speed).toBe(64);
    const slower = playbackReducer(start, { type: "setSpeed", speed: 0 });
    expect(slower.speed).toBe(0.5);
    const reset = playbackReducer(slower, { type: "reset" });
    expect(reset).toEqual({ length: 8, index: 0, playing: false, speed: 0.5 });
    const shorter = playbackReducer(slower, { type: "setLength", length: 2 });
    expect(shorter).toEqual({ length: 2, index: 0, playing: false, speed: 0.5 });
  });

  it.each([0, 1])("stays paused when length is %i", (length) => {
    const start = initialPlayback(length, 2, true);
    expect(playbackReducer(start, { type: "toggle" })).toMatchObject({ index: 0, playing: false });
  });
});
