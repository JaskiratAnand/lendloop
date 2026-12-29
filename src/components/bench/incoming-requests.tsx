import { EmptyState } from "../ui/feedback";
import { BenchView } from "./bench";
import { MyLoans } from "./my-loans";

export function IncomingRequests() {
  return (
    <BenchView title="Incoming requests">
      <MyLoans
        party="lender"
        empty={
          <EmptyState title="No requests yet">
            When a neighbor asks for one of your tools, you get an email and can
            answer here.
          </EmptyState>
        }
      />
    </BenchView>
  );
}
