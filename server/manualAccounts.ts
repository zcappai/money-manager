import fs from "fs";
import path from "path";

/**
 * Mortgages and loans aren't covered by UK Open Banking, so these are entered
 * by hand and stored locally in data/manual-accounts.json (git-ignored).
 */
export type ManualAccount = {
	id: string;
	name: string;
	lender: string;
	kind: "mortgage" | "loan";
	/** Amount originally borrowed, used to show repayment progress. */
	originalAmount: number | null;
	/** Outstanding balance as of balanceDate, e.g. from the latest statement. */
	balance: number | null;
	balanceDate: string | null;
	/** Annual interest rate, as a percentage. */
	interestRate: number | null;
	monthlyPayment: number | null;
	/** Day of the month the payment is taken. */
	paymentDay: number | null;
	notes: string;
};

const DATA_FILE = path.resolve(process.cwd(), "data", "manual-accounts.json");

const blank = (
	id: string,
	name: string,
	lender: string,
	kind: ManualAccount["kind"]
): ManualAccount => ({
	id,
	name,
	lender,
	kind,
	originalAmount: null,
	balance: null,
	balanceDate: null,
	interestRate: null,
	monthlyPayment: null,
	paymentDay: null,
	notes: "",
});

const DEFAULT_ACCOUNTS: Array<ManualAccount> = [
	blank("halifax-mortgage", "Mortgage", "Halifax", "mortgage"),
	blank("novuna-loan", "Personal loan", "Novuna Personal Finance", "loan"),
	blank("v12-loan", "Finance agreement", "V12 Finance", "loan"),
];

export const readManualAccounts = (): Array<ManualAccount> =>
	fs.existsSync(DATA_FILE)
		? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")).map(sanitise)
		: DEFAULT_ACCOUNTS;

const numberOrNull = (value: unknown) =>
	value === null || value === undefined || value === ""
		? null
		: Number.isFinite(Number(value))
		? Number(value)
		: null;

const dateOrNull = (value: unknown) =>
	typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

const sanitise = (input: any, index: number): ManualAccount => {
	const paymentDay = numberOrNull(input?.paymentDay);
	return {
		id: String(input?.id || `account-${Date.now()}-${index}`),
		name: String(input?.name ?? "").slice(0, 100),
		lender: String(input?.lender ?? "").slice(0, 100),
		kind: input?.kind === "mortgage" ? "mortgage" : "loan",
		originalAmount: numberOrNull(input?.originalAmount),
		balance: numberOrNull(input?.balance),
		balanceDate: dateOrNull(input?.balanceDate),
		interestRate: numberOrNull(input?.interestRate),
		monthlyPayment: numberOrNull(input?.monthlyPayment),
		paymentDay:
			paymentDay === null ? null : Math.min(31, Math.max(1, Math.round(paymentDay))),
		notes: String(input?.notes ?? "").slice(0, 1000),
	};
};

export const writeManualAccounts = (input: unknown) => {
	if (!Array.isArray(input)) throw new Error("Expected an array of accounts");
	const accounts = input.map(sanitise);
	fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
	fs.writeFileSync(DATA_FILE, JSON.stringify(accounts, null, "\t"));
	return accounts;
};
