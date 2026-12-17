// @vitest-environment jsdom
import { act, cleanup, fireEvent, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useKeyboardShortcuts } from "../src/lab/player/useKeyboardShortcuts";
import { usePlayback } from "../src/lab/player/usePlayback";

let now: number;
let hidden: boolean;
let nextRequestId: number;
const callbacks = new Map<number, FrameRequestCallback>();

beforeEach(() => {
  now = 0;
  hidden = false;
  nextRequestId = 0;
  callbacks.clear();
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    const id = ++nextRequestId;
    callbacks.set(id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => callbacks.delete(id));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function frame(elapsed: number) {
  act(() => {
    now += elapsed;
    const scheduled = [...callbacks.values()];
    callbacks.clear();
    scheduled.forEach((callback) => callback(now));
  });
}

it("accumulates fractional operations at half speed", () => {
  const { result } = renderHook(() => usePlayback(5, { initialSpeed: 0.5, autoplay: true }));
  frame(500);
  frame(1499);
  expect(result.current.index).toBe(0);
  frame(1);
  expect(result.current.index).toBe(1);
  frame(2010);
  expect(result.current.index).toBe(2);
});

it("catches up at 64 operations per second and stops scheduling at the end", () => {
  const { result } = renderHook(() => usePlayback(65, { initialSpeed: 64, autoplay: true }));
  frame(375);
  expect(result.current.index).toBe(24);
  frame(625);
  expect(result.current).toMatchObject({ index: 64, atEnd: true, playing: false });
  expect(callbacks.size).toBe(0);
  act(() => result.current.play());
  expect(result.current).toMatchObject({ index: 0, atEnd: false, playing: true });
});

it("keeps the partial operation when the speed changes during playback", () => {
  const { result } = renderHook(() => usePlayback(5, { initialSpeed: 1, autoplay: true }));
  frame(500);
  act(() => result.current.setSpeed(2));
  frame(249);
  expect(result.current.index).toBe(0);
  frame(1);
  expect(result.current.index).toBe(1);
});

it("resets and pauses when the frame count changes", () => {
  const { result, rerender } = renderHook((length) => usePlayback(length, { autoplay: true }), { initialProps: 20 });
  frame(1000);
  expect(result.current.index).toBe(2);
  rerender(3);
  expect(result.current).toMatchObject({ index: 0, playing: false });
  expect(callbacks.size).toBe(0);
  rerender(0);
  expect(result.current).toMatchObject({ index: 0, playing: false, atEnd: true });
});

it("pauses while hidden and resumes only on request", () => {
  const { result } = renderHook(() => usePlayback(20, { autoplay: true }));
  frame(500);
  hidden = true;
  fireEvent(document, new Event("visibilitychange"));
  expect(result.current).toMatchObject({ index: 1, playing: false });
  expect(callbacks.size).toBe(0);
  hidden = false;
  fireEvent(document, new Event("visibilitychange"));
  frame(1000);
  expect(result.current.index).toBe(1);
  act(() => result.current.play());
  frame(500);
  expect(result.current.index).toBe(2);
});

it("handles keyboard shortcuts and ignores controls, modifiers, and disabled listeners", () => {
  const { result, rerender } = renderHook((enabled) => {
    const playback = usePlayback(5);
    useKeyboardShortcuts(playback, { enabled });
    return playback;
  }, { initialProps: true });

  expect(fireEvent.keyDown(window, { key: " " })).toBe(false);
  expect(result.current.playing).toBe(true);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(result.current).toMatchObject({ index: 1, playing: false });
  fireEvent.keyDown(window, { key: "ArrowLeft" });
  expect(result.current.index).toBe(0);
  fireEvent.keyDown(window, { key: "End" });
  expect(result.current.index).toBe(4);
  fireEvent.keyDown(window, { key: "Home" });
  expect(result.current.index).toBe(0);
  fireEvent.keyDown(window, { key: "+" });
  expect(result.current.speed).toBe(4);
  fireEvent.keyDown(window, { key: "-" });
  expect(result.current.speed).toBe(2);

  for (const tag of ["input", "select", "textarea"]) {
    const field = document.createElement(tag);
    document.body.append(field);
    field.focus();
    expect(fireEvent.keyDown(field, { key: "ArrowRight" })).toBe(true);
    field.remove();
  }
  fireEvent.keyDown(window, { key: "ArrowRight", ctrlKey: true });
  fireEvent.keyDown(window, { key: "+", shiftKey: true });
  expect(result.current).toMatchObject({ index: 0, speed: 2 });
  const button = document.createElement("button");
  document.body.append(button);
  button.focus();
  expect(fireEvent.keyDown(button, { key: " " })).toBe(true);
  expect(result.current.playing).toBe(false);
  button.remove();
  rerender(false);
  fireEvent.keyDown(window, { key: "ArrowRight" });
  expect(result.current.index).toBe(0);
});
