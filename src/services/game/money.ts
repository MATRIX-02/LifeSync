/**
 * What a payment means for the month, in plain numbers. Pure: the Money Hub
 * water level and the money moments both read from here, so they always agree.
 */
import type { Budget, Transaction } from "@/src/types/finance";

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface BudgetState {
	budget: Budget;
	spent: number;
	limit: number;
}

export interface MonthMoney {
	income: number;
	spent: number;
	budgets: BudgetState[];
	/** What the month has to run on: the budgets when set, otherwise income. */
	source: "budget" | "income" | "none";
	limit: number;
	left: number;
	/** 0 to 1, how full the pond is. Full when there's nothing to measure against. */
	level: number;
	/** Days left, today included. */
	daysLeft: number;
	perDay: number;
}

const between = (t: Transaction, from: string, to: string) => {
	const d = String(t.date).slice(0, 10);
	return d >= from && d <= to;
};

const sum = (list: Transaction[]) => list.reduce((n, t) => n + t.amount, 0);

/** The window a budget is measured over right now. */
function windowOf(budget: Budget, now: Date): [string, string] {
	const y = now.getFullYear();
	const m = now.getMonth();
	if (budget.period === "yearly") return [`${y}-01-01`, `${y}-12-31`];
	if (budget.period === "weekly") {
		const monday = new Date(y, m, now.getDate() - ((now.getDay() + 6) % 7));
		return [key(monday), key(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6))];
	}
	return [key(new Date(y, m, 1)), key(new Date(y, m + 1, 0))];
}

export function budgetState(budget: Budget, transactions: Transaction[], now = new Date()): BudgetState {
	const [from, to] = windowOf(budget, now);
	return {
		budget,
		limit: budget.amount,
		spent: sum(transactions.filter((t) => t.type === "expense" && t.category === budget.category && between(t, from, to))),
	};
}

export function monthMoney(transactions: Transaction[], budgets: Budget[], now = new Date()): MonthMoney {
	const from = key(new Date(now.getFullYear(), now.getMonth(), 1));
	const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
	const month = transactions.filter((t) => between(t, from, key(end)));
	const income = sum(month.filter((t) => t.type === "income"));
	const spent = sum(month.filter((t) => t.type === "expense"));
	const states = budgets.filter((b) => b.isActive !== false).map((b) => budgetState(b, transactions, now));

	const monthly = states.filter((s) => s.budget.period === "monthly");
	const daysLeft = end.getDate() - now.getDate() + 1;
	const source = monthly.length ? "budget" : income > 0 ? "income" : "none";
	const limit = source === "budget" ? monthly.reduce((n, s) => n + s.limit, 0) : source === "income" ? income : 0;
	const used = source === "budget" ? monthly.reduce((n, s) => n + s.spent, 0) : spent;
	const left = limit - used;
	return {
		income,
		spent,
		budgets: states,
		source,
		limit,
		left,
		level: limit > 0 ? Math.max(0, Math.min(1, left / limit)) : 1,
		daysLeft,
		perDay: Math.max(0, left / daysLeft),
	};
}

export type Verdict =
	| { kind: "fine" }
	/** This payment took a budget past its limit, or further past it. */
	| { kind: "over"; budget: BudgetState; by: number }
	/** This payment crossed the budget's own warning line. */
	| { kind: "near"; budget: BudgetState; percent: number }
	/** The month has now cost more than it brought in. */
	| { kind: "minus"; by: number };

/** Judges one payment. `transactions` already includes it. */
export function judgeSpend(spend: Transaction, transactions: Transaction[], budgets: Budget[], now = new Date()): Verdict {
	const budget = budgets.find((b) => b.category === spend.category && b.isActive !== false);
	if (budget && budget.amount > 0) {
		const [from, to] = windowOf(budget, now);
		if (between(spend, from, to)) {
			const state = budgetState(budget, transactions, now);
			if (state.spent > state.limit) return { kind: "over", budget: state, by: state.spent - state.limit };
			const line = (state.limit * (budget.alertThreshold || 80)) / 100;
			if (state.spent >= line && state.spent - spend.amount < line) {
				return { kind: "near", budget: state, percent: Math.round((100 * state.spent) / state.limit) };
			}
		}
	}
	const month = monthMoney(transactions, budgets, now);
	const inMonth = between(spend, key(new Date(now.getFullYear(), now.getMonth(), 1)), key(now));
	const by = month.spent - month.income;
	// Only when this payment is the one that tips it, and only with income to compare to.
	if (inMonth && month.income > 0 && by > 0 && by - spend.amount <= 0) return { kind: "minus", by };
	return { kind: "fine" };
}
