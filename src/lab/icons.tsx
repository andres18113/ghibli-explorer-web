import {
  ArrowDownToLine, ArrowDownWideNarrow, ArrowLeftRight, ArrowUpFromLine, Bubbles, CalendarDays, CheckCheck, Clock3, Copy,
  Flag, GitMerge, HandGrab, Lamp, ListChecks, MapPin, MoveRight, Repeat, Scale, Scissors, Shuffle, Sparkles, Star,
  TrendingUp, Type, Zap, type LucideIcon,
} from "lucide-react";
import type { SortAlgorithmId, SortOp } from "../domain";

/** Each algorithm's picture: bubbles rise, a hand lifts a card, two branches merge, a spark splits the range. */
export const ALGORITHM_ICON: Record<SortAlgorithmId, LucideIcon> = {
  bubble: Bubbles,
  insertion: HandGrab,
  merge: GitMerge,
  quick: Zap,
};

export const OP_ICON: Record<SortOp["kind"], LucideIcon> = {
  start: Flag,
  pass: Repeat,
  compare: Scale,
  swap: ArrowLeftRight,
  lift: ArrowUpFromLine,
  shift: MoveRight,
  drop: ArrowDownToLine,
  split: Scissors,
  copy: Copy,
  merge: GitMerge,
  pivot: Lamp,
  place: MapPin,
  sorted: CheckCheck,
  done: Sparkles,
};

export const KEY_ICON: Record<string, LucideIcon> = {
  durationMinutes: Clock3,
  releaseYear: CalendarDays,
  rating: Star,
  title: Type,
};

export const SHAPE_ICON: Record<string, LucideIcon> = {
  shuffled: Shuffle,
  nearlySorted: TrendingUp,
  reversed: ArrowDownWideNarrow,
  sorted: ListChecks,
};
