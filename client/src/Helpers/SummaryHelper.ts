import {
	BankData,
	FxRates,
	ManualAccount,
	ProviderInfo,
	SavingsAccount,
	Trading212Data,
} from "../Types/FinanceTypes";
import { toGBP } from "./CurrencyHelper";
import { titleCase } from "./FormatHelper";
import { estimateBalance } from "./LoanHelper";

export type Group = "cash" | "investments" | "cards" | "loans";

export const GROUPS: Record<Group, { label: string; colour: string; liability: boolean }> = {
	cash: { label: "Cash", colour: "var(--c-cash)", liability: false },
	investments: { label: "Investments", colour: "var(--c-invest)", liability: false },
	cards: { label: "Credit cards", colour: "var(--c-cards)", liability: true },
	loans: { label: "Mortgage & loans", colour: "var(--c-loans)", liability: true },
};

/** Concrete light-mode hex for each group (matches --c-* in index.css). */
export const GROUP_ACCENTS: Record<Group, string> = {
	cash: "#0ea5e9",
	investments: "#8b5cf6",
	cards: "#f59e0b",
	loans: "#e0457b",
};

export const GROUP_ORDER: Array<Group> = ["cash", "investments", "cards", "loans"];

export type SummaryRow = {
	id: string;
	institution: string;
	name: string;
	detail: string;
	group: Group;
	/** Positive for assets, negative for debts, in `currency`. null when unknown. */
	value: number | null;
	currency: string;
	/** `value` converted to GBP; null when unknown or no exchange rate. */
	gbpValue: number | null;
	href: string;
};

export type Summary = {
	rows: Array<SummaryRow>;
	totals: Record<Group, number>;
	assets: number;
	liabilities: number;
	netWorth: number;
	/** Some balances were converted from another currency. */
	hasForeignCurrency: boolean;
	/** Some balances couldn't be converted and are left out of totals. */
	hasUnconvertible: boolean;
};

export const buildSummary = (
	providers: Array<ProviderInfo>,
	bankData: Record<string, BankData>,
	trading212: Trading212Data,
	manualAccounts: Array<ManualAccount>,
	savingsAccounts: Array<SavingsAccount>,
	fx: FxRates | null
): Summary => {
	const rows: Array<Omit<SummaryRow, "gbpValue">> = [];

	providers.forEach((provider) => {
		const data = bankData[provider.key];
		if (data?.status !== "loaded") return;
		data.accounts.forEach((account) => {
			const isCard = account.kind === "card";
			rows.push({
				id: `${provider.key}-${account.id}`,
				institution: provider.name,
				name: account.name || titleCase(account.type),
				detail: `${provider.name} · ${isCard ? "Credit card" : titleCase(account.type || "Account")}`,
				group: isCard ? "cards" : "cash",
				value:
					account.current === null ? null : isCard ? -Math.abs(account.current) : account.current,
				currency: account.currency,
				href: `/banks/${provider.key}`,
			});
		});
	});

	if (trading212.status === "loaded") {
		trading212.portfolios.forEach((portfolio) => {
			if ("error" in portfolio) return;
			rows.push({
				id: `t212-${portfolio.key}`,
				institution: "Trading 212",
				name: portfolio.name,
				detail: `Trading 212 · ${portfolio.positions.length} holdings`,
				group: "investments",
				value: portfolio.totalValue,
				currency: portfolio.currency,
				href: "/investments",
			});
		});
	}

	savingsAccounts.forEach((account) => {
		rows.push({
			id: `savings-${account.id}`,
			institution: account.provider || "Savings",
			name: account.name,
			detail: `${account.provider || "Savings"} · Savings`,
			group: "cash",
			value: account.balance,
			currency: "GBP",
			href: "/savings",
		});
	});

	manualAccounts.forEach((account) => {
		const estimate = estimateBalance(account);
		rows.push({
			id: `manual-${account.id}`,
			institution: account.lender || "Lender",
			name: account.name,
			detail: `${account.lender} · ${account.kind === "mortgage" ? "Mortgage" : "Loan"}`,
			group: "loans",
			value: estimate === null ? null : -estimate,
			currency: "GBP",
			href: "/loans",
		});
	});

	const converted: Array<SummaryRow> = rows.map((row) => ({
		...row,
		gbpValue: row.value === null ? null : toGBP(row.value, row.currency, fx),
	}));

	const totals: Record<Group, number> = { cash: 0, investments: 0, cards: 0, loans: 0 };
	converted.forEach((row) => {
		if (row.gbpValue !== null) totals[row.group] += row.gbpValue;
	});

	const assets = totals.cash + totals.investments;
	const liabilities = -(totals.cards + totals.loans);

	return {
		rows: converted,
		totals,
		assets,
		liabilities,
		netWorth: assets - liabilities,
		hasForeignCurrency: converted.some((row) => row.currency !== "GBP" && row.gbpValue !== null),
		hasUnconvertible: converted.some((row) => row.value !== null && row.gbpValue === null),
	};
};
