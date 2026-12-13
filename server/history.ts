import fs from "fs";
import path from "path";

/** One snapshot per day of the totals shown on the Overview, in GBP. */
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

const DATA_FILE = path.resolve(process.cwd(), "data", "net-worth-history.json");
const FIELDS = ["cash", "investments", "cards", "loans"] as const;

export const readHistory = (): Array<HistoryPoint> =>
	fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) : [];

const localDate = (date = new Date()) => {
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
};

const round = (value: number) => Math.round(value * 100) / 100;

/** Records today's totals, replacing any earlier snapshot from today. */
export const recordSnapshot = (input: any): Array<HistoryPoint> => {
	const values = FIELDS.map((field) => Number(input?.[field]));
	if (values.some((value) => !Number.isFinite(value))) {
		throw new Error(`Snapshot needs numeric ${FIELDS.join(", ")}`);
	}
	const [cash, investments, cards, loans] = values.map(round);
	const point: HistoryPoint = {
		date: localDate(),
		cash,
		investments,
		cards,
		loans,
		assets: round(cash + investments),
		liabilities: round(cards + loans),
		netWorth: round(cash + investments - cards - loans),
	};

	const history = readHistory().filter((p) => p.date !== point.date);
	history.push(point);
	history.sort((a, b) => a.date.localeCompare(b.date));

	fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
	fs.writeFileSync(DATA_FILE, JSON.stringify(history, null, "\t"));
	return history;
};
