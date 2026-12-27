import { useFinanceStore } from "@/src/context/financeStoreDB";
import { useMoments } from "@/src/context/momentStore";
import { react } from "@/src/context/reactionStore";
import { judgeSpend, monthMoney } from "@/src/services/game/money";
import type { Transaction } from "@/src/types/finance";

/** Plays the right moment for a payment that has just been saved. */
export function playMoneyMoment(
	saved: Pick<Transaction, "type" | "amount" | "category" | "date">,
	categoryName: string,
) {
	const { transactions, budgets, currency } = useFinanceStore.getState();
	const show = useMoments.getState().show;
	const money = (n: number) => `${currency}${Math.round(Math.abs(n)).toLocaleString("en-IN")}`;
	const month = monthMoney(transactions, budgets);

	if (saved.type === "income") {
		react("joy");
		show({
			kind: "income",
			amount: `+${money(saved.amount)}`,
			line: month.source === "income" ? `${money(month.left)} to work with this month` : `${money(month.income)} earned this month`,
		});
		return;
	}
	if (saved.type !== "expense") {
		react("calm");
		show({ kind: "spent", line: `${money(saved.amount)} moved` });
		return;
	}

	const verdict = judgeSpend(saved as Transaction, transactions, budgets);
	react(verdict.kind === "fine" ? "calm" : verdict.kind === "near" ? "worry" : "sad");
	const left = month.source === "none" ? null : month.left;
	const daily = month.perDay > 0 ? `About ${money(month.perDay)} a day keeps the rest of the month on track.` : "Try to pause extra spending until next month.";
	if (verdict.kind === "over") {
		show({ kind: "over", title: `${categoryName} is over by ${money(verdict.by)}`, line: `${money(verdict.budget.spent)} spent of ${money(verdict.budget.limit)}`, tip: daily });
	} else if (verdict.kind === "minus") {
		show({ kind: "over", title: `Spending has passed your income`, line: `${money(verdict.by)} more out than in this month`, tip: "Worth a look at what can wait until next month." });
	} else if (verdict.kind === "near") {
		show({ kind: "near", title: `${categoryName} is ${verdict.percent}% used`, line: `${money(verdict.budget.limit - verdict.budget.spent)} left in this budget`, tip: daily });
	} else {
		show({ kind: "spent", line: left !== null && left > 0 ? `${money(saved.amount)} noted. ${money(left)} left this month` : `${money(saved.amount)} noted` });
	}
}
