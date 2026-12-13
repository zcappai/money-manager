import fs from "fs";
import path from "path";

/**
 * Savings accounts that can't be connected automatically (e.g. a Trading 212
 * Cash ISA, which the Trading 212 API doesn't cover), entered by hand and
 * stored locally in data/savings-accounts.json (git-ignored).
 */
export type SavingsAccount = {
	id: string;
	name: string;
	provider: string;
	/** Balance as of balanceDate. */
	balance: number | null;
	balanceDate: string | null;
	/** Annual interest rate (AER), as a percentage. Shown for reference only. */
	interestRate: number | null;
	notes: string;
};

const DATA_FILE = path.resolve(process.cwd(), "data", "savings-accounts.json");

const DEFAULT_ACCOUNTS: Array<SavingsAccount> = [
	{
		id: "t212-cash-isa",
		name: "Cash ISA",
		provider: "Trading 212",
		balance: null,
		balanceDate: null,
		interestRate: null,
		notes: "",
	},
];

const numberOrNull = (value: unknown) =>
	value === null || value === undefined || value === ""
		? null
		: Number.isFinite(Number(value))
		? Number(value)
		: null;

const dateOrNull = (value: unknown) =>
	typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

const sanitise = (input: any, index: number): SavingsAccount => ({
	id: String(input?.id || `savings-${Date.now()}-${index}`).slice(0, 100),
	name: String(input?.name ?? "").slice(0, 100),
	provider: String(input?.provider ?? "").slice(0, 100),
	balance: numberOrNull(input?.balance),
	balanceDate: dateOrNull(input?.balanceDate),
	interestRate: numberOrNull(input?.interestRate),
	notes: String(input?.notes ?? "").slice(0, 1000),
});

export const readSavingsAccounts = (): Array<SavingsAccount> =>
	fs.existsSync(DATA_FILE)
		? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")).map(sanitise)
		: DEFAULT_ACCOUNTS;

export const writeSavingsAccounts = (input: unknown) => {
	if (!Array.isArray(input)) throw new Error("Expected an array of accounts");
	const accounts = input.map(sanitise);
	fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
	fs.writeFileSync(DATA_FILE, JSON.stringify(accounts, null, "\t"));
	return accounts;
};
