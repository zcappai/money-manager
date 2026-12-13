export type ProviderInfo = {
	key: string;
	name: string;
	hasToken: boolean;
};

export type AccountKind = "account" | "card";

export type BankAccount = {
	id: string;
	providerKey: string;
	kind: AccountKind;
	name: string;
	type: string;
	currency: string;
	/** Account: current balance (negative when overdrawn). Card: amount owed. */
	current: number | null;
	available: number | null;
	creditLimit: number | null;
};

export type Transaction = {
	id: string;
	timestamp: string;
	description: string;
	merchant: string;
	category: string;
	/** TrueLayer's [category, sub-category], e.g. ["Shopping", "Groceries"]; may be empty. */
	classification: Array<string>;
	/** Negative for money out, positive for money in. */
	amount: number;
	currency: string;
};

export type BankData =
	| { status: "disconnected" }
	| { status: "loading" }
	| { status: "error"; error: string }
	| { status: "loaded"; accounts: Array<BankAccount>; consentExpiresAt: string | null };

export type Position = {
	ticker: string;
	name: string;
	quantity: number;
	averagePrice: number;
	currentPrice: number;
	instrumentCurrency: string;
	value: number;
	cost: number;
	profitLoss: number;
};

export type Portfolio = {
	key: string;
	name: string;
	currency: string;
	totalValue: number;
	cash: number;
	invested: number;
	unrealizedProfitLoss: number;
	realizedProfitLoss: number;
	positions: Array<Position>;
};

export type PortfolioResult =
	| Portfolio
	| { key: string; name: string; error: string };

export type Trading212Data =
	| { status: "loading" }
	| { status: "error"; error: string }
	| { status: "loaded"; portfolios: Array<PortfolioResult> };

export type ManualAccount = {
	id: string;
	name: string;
	lender: string;
	kind: "mortgage" | "loan";
	originalAmount: number | null;
	balance: number | null;
	balanceDate: string | null;
	interestRate: number | null;
	monthlyPayment: number | null;
	paymentDay: number | null;
	notes: string;
};

/** A savings account entered by hand, e.g. a Cash ISA with no API. */
export type SavingsAccount = {
	id: string;
	name: string;
	provider: string;
	balance: number | null;
	balanceDate: string | null;
	/** AER as a percentage, shown for reference only. */
	interestRate: number | null;
	notes: string;
};

export type FxRates = {
	base: "GBP";
	date: string;
	/** Units of each currency per £1. */
	rates: Record<string, number>;
};

export type HistoryPoint = {
	date: string;
	cash: number;
	investments: number;
	/** Amount owed on credit cards (positive). */
	cards: number;
	/** Amount owed on mortgage and loans (positive). */
	loans: number;
	assets: number;
	liabilities: number;
	netWorth: number;
};
