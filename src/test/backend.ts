import { vi, type Mock } from "vitest";

type Args = Record<string, unknown>;
type Query = (args: Args) => unknown;
type Mutation = (args: Args) => Promise<unknown>;

/** Stands in for Convex: tests set what queries return and read what was sent. */
class FakeBackend {
  private queries = new Map<string, Query>();
  private mutations = new Map<string, Mock<Mutation>>();
  private results = new Map<string, unknown>();
  private listeners = new Set<() => void>();

  /** `name` is written like "tools:list". */
  answer(name: string, query: Query) {
    this.queries.set(name, query);
  }

  mutation(name: string): Mock<Mutation> {
    const known = this.mutations.get(name);
    if (known) return known;
    const mutation = vi.fn<Mutation>(async () => null);
    this.mutations.set(name, mutation);
    return mutation;
  }

  /** Like Convex, hands out the same object until the data changes. */
  read(name: string, args: Args): unknown {
    const key = name + JSON.stringify(args);
    if (!this.results.has(key)) {
      this.results.set(key, this.queries.get(name)?.(args));
    }
    return this.results.get(key);
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Asks every query again, like Convex does after a change. */
  refresh() {
    this.results.clear();
    this.listeners.forEach((listener) => listener());
  }

  reset() {
    this.queries.clear();
    this.mutations.clear();
    this.results.clear();
  }
}

export const backend = new FakeBackend();
