import * as React from "react";

type Fn<A extends unknown[], R> = (...args: A) => R;

export function memo<A extends unknown[], R>(fn: Fn<A, R>): Fn<A, R> {
  const cache = (React as unknown as { cache?: <T extends Fn<any, any>>(f: T) => T }).cache;
  return cache ? cache(fn) : fn;
}
