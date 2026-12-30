"use client";

import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { ViewTransition } from "react";
import { useBoardUrl } from "@/lib/use-board-url";
import { useLoans } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import {
  AVAILABILITY_FILTERS,
  CATEGORY_FILTERS,
  useWallFilters,
  type WallTools,
} from "@/lib/use-wall";
import { Button } from "../ui/button";
import { ChoiceBar } from "../ui/choice-bar";
import { ShowMore } from "../ui/show-more";
import { Peg } from "./peg";
import { EmptyPlaces, WALL_GRID } from "./place";

export const WALL_LIST_ID = "wall-tools";

/** The tools in the neighborhood, and where they are. */
export function Wall({ tools, isFiltered, ...pages }: WallTools) {
  const today = useToday();
  const { toolId } = useBoardUrl();
  const myLoans = useLoans("borrower");
  const { category, setCategory, available, setAvailable } = useWallFilters();
  const isEmpty = !tools?.length;

  return (
    <section aria-labelledby="wall-title">
      <h1 id="wall-title" className="sr-only">
        Tools in your neighborhood
      </h1>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 lg:mt-4">
        <ChoiceBar
          label="Filter by category"
          options={CATEGORY_FILTERS}
          value={category}
          onChange={setCategory}
        />
        <Field className="h-10 flex-row items-center">
          <Switch
            checked={available === "now"}
            onCheckedChange={(isOn) => setAvailable(isOn ? "now" : "any")}
            className="border-white bg-transparent transition-colors duration-200 data-checked:border-tool data-checked:bg-tool"
          >
            <SwitchThumb className="bg-white data-checked:bg-ink" />
          </Switch>
          <FieldLabel className="cursor-pointer text-[0.9375rem] font-bold text-white">
            {AVAILABILITY_FILTERS.now}
          </FieldLabel>
        </Field>
      </div>

      {isEmpty && !pages.isLoading && (
        <div className="mt-8 animate-settle">
          {!isFiltered ? (
            <p className="text-lg font-bold">
              Nothing hangs here yet. Got a tool to share? Yours would be the
              first.
            </p>
          ) : (
            <>
              <p className="mb-4 text-lg font-bold">
                No tools match these filters
              </p>
              <Button
                variant="board"
                onClick={() => {
                  setCategory("all");
                  setAvailable("any");
                }}
              >
                Show all tools
              </Button>
            </>
          )}
        </div>
      )}
      <ul
        id={WALL_LIST_ID}
        tabIndex={-1}
        aria-label="Tools"
        aria-busy={isEmpty && pages.isLoading}
        className={`mt-6 outline-none lg:mt-8 ${WALL_GRID}`}
      >
        {isEmpty && <EmptyPlaces />}
        {tools?.map((tool) => (
          <ViewTransition key={tool._id} update="peg">
            <Peg
              tool={tool}
              today={today}
              isPicked={tool._id === toolId}
              loans={myLoans}
            />
          </ViewTransition>
        ))}
      </ul>
      {!isEmpty && (
        <ShowMore variant="board" pages={pages}>
          Show more tools
        </ShowMore>
      )}
    </section>
  );
}
