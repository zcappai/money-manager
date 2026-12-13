import { FxRates, Transaction } from "../Types/FinanceTypes";
import { toGBP } from "./CurrencyHelper";
import { titleCase } from "./FormatHelper";

export type SourcedTransaction = Transaction & {
	providerKey: string;
	institution: string;
	accountName: string;
	accountKind: "account" | "card";
};

const CATEGORY_LABELS: Record<string, string> = {
	PURCHASE: "Purchases",
	DIRECT_DEBIT: "Direct debits",
	STANDING_ORDER: "Standing orders",
	BILL_PAYMENT: "Bills",
	ATM: "Cash withdrawals",
	FEE_CHARGE: "Fees",
	INTEREST: "Interest",
	TRANSFER: "Transfers",
	CREDIT: "Income",
	DEBIT: "Other",
};

/** Best available category: TrueLayer's classification, else the bank's type. */
export const categoryOf = (t: Transaction) =>
	t.classification[0] || CATEGORY_LABELS[t.category] || titleCase(t.category || "Other");

/**
 * Money moving between your own accounts isn't spending or income:
 * transfers, and credit card repayments (seen as money out of the bank and
 * money into the card). Card repayments from a bank are spotted by the card
 * provider's name appearing in the transaction.
 */
export const isInternalMovement = (t: SourcedTransaction, cardProviderNames: Array<string>) => {
	if (t.category === "TRANSFER") return true;
	if (t.accountKind === "card" && t.amount > 0) return true;
	if (t.accountKind === "account" && t.amount < 0) {
		const text = `${t.merchant} ${t.description}`.toUpperCase();
		return cardProviderNames.some((name) => text.includes(name));
	}
	return false;
};

/** Search patterns for card repayments, e.g. "AMERICAN EXPRESS" and "AMEX". */
export const cardProviderPatterns = (providers: Array<{ key: string; name: string }>) =>
	providers.flatMap((p) => [p.name.toUpperCase(), p.key.toUpperCase()]);

export type MonthKey = string; // YYYY-MM

export const monthKey = (iso: string) => {
	const date = new Date(iso);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

export const monthLabel = (key: MonthKey, short = false) => {
	const [year, month] = key.split("-").map(Number);
	return new Date(year, month - 1, 1).toLocaleDateString("en-GB", {
		month: short ? "short" : "long",
		year: short ? undefined : "numeric",
	});
};

/** The months fully or partly covered by data since `from`, newest first. */
export const monthsSince = (from: Date, today = new Date()): Array<{ key: MonthKey; partial: boolean }> => {
	const months: Array<{ key: MonthKey; partial: boolean }> = [];
	const cursor = new Date(today.getFullYear(), today.getMonth(), 1);
	while (cursor >= new Date(from.getFullYear(), from.getMonth(), 1)) {
		const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
		const isCurrent = cursor.getFullYear() === today.getFullYear() && cursor.getMonth() === today.getMonth();
		months.push({ key, partial: isCurrent || cursor < from });
		cursor.setMonth(cursor.getMonth() - 1);
	}
	return months;
};

export type MonthTotals = { spent: number; income: number; byCategory: Array<{ category: string; amount: number }> };

export const totalsFor = (transactions: Array<SourcedTransaction>, fx: FxRates | null): MonthTotals => {
	let spent = 0;
	let income = 0;
	const categories = new Map<string, number>();
	transactions.forEach((t) => {
		const gbp = toGBP(t.amount, t.currency, fx);
		if (gbp === null) return;
		if (gbp < 0) {
			spent += -gbp;
			const category = categoryOf(t);
			categories.set(category, (categories.get(category) ?? 0) - gbp);
		} else {
			income += gbp;
		}
	});
	return {
		spent,
		income,
		byCategory: Array.from(categories.entries())
			.map(([category, amount]) => ({ category, amount }))
			.sort((a, b) => b.amount - a.amount),
	};
};
