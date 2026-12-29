"use client";

import { CATEGORIES } from "@convex/lib/catalog";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { ViewTransition } from "react";
import { useBoardUrl } from "@/lib/use-board-url";
import { useLoans, useTools } from "@/lib/use-live";
import { useToday } from "@/lib/use-now";
import { useUrlChoice } from "@/lib/use-url-choice";
import { Button } from "../ui/button";
import { ChoiceBar } from "../ui/choice-bar";
import { Peg } from "./peg";
import { EmptyPlaces, WALL_GRID } from "./place";

export const WALL_LIST_ID = "wall-tools";

const FILTERS = { all: "Everything", ...CATEGORIES };
const AVAILABILITY = { any: "Any", now: "Available now" };

/** Every tool in the neighborhood, and where it is. */
export function Wall() {
  const today = useToday();
  const { toolId } = useBoardUrl();
  const tools = useTools();
  const myLoans = useLoans("borrower");
  const [category, setCategory] = useUrlChoice("category", FILTERS, "all");
  const [available, setAvailable] = useUrlChoice(
    "available",
    AVAILABILITY,
    "any",
  );
  const shown = tools?.filter(
    (tool) =>
      (category === "all" || tool.category === category) &&
      (available === "any" || tool.availability.status === "available"),
  );

  return (
    <section aria-labelledby="wall-title">
      <h1 id="wall-title" className="sr-only">
        Tools in your neighborhood
      </h1>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 lg:mt-4">
        <ChoiceBar
          label="Filter by category"
          options={FILTERS}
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
            {AVAILABILITY.now}
          </FieldLabel>
        </Field>
      </div>

      {shown?.length === 0 && (
        <div className="mt-8 animate-settle">
          {tools?.length === 0 ? (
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
        aria-busy={!shown}
        className={`mt-6 outline-none lg:mt-8 ${WALL_GRID}`}
      >
        {!shown?.length && <EmptyPlaces />}
        {shown?.map((tool) => (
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
    </section>
  );
}
