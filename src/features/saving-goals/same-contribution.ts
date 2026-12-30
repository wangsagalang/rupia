import type { Tables } from "@/types/db";

type ContributionContent = Pick<
  Tables<"goal_contributions">,
  "goal_id" | "amount" | "contributed_on" | "note"
>;

/** Benar bila kiriman ulang berisi setoran yang sama dengan yang tersimpan. */
export function isSameContribution(
  saved: ContributionContent,
  sent: ContributionContent,
): boolean {
  return (
    saved.goal_id === sent.goal_id &&
    Number(saved.amount) === Number(sent.amount) &&
    saved.contributed_on === sent.contributed_on &&
    saved.note === sent.note
  );
}
