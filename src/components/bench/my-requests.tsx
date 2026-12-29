import { EmptyState } from "../ui/feedback";
import { BenchView } from "./bench";
import { MyLoans } from "./my-loans";

export function MyRequests() {
  return (
    <BenchView title="My requests">
      <MyLoans
        party="borrower"
        empty={
          <EmptyState title="You have not asked for anything yet">
            Pick a tool from the wall and the days you need it. The owner
            answers, and you get an email either way.
          </EmptyState>
        }
      />
    </BenchView>
  );
}
