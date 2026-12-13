import axios from "axios";

/**
 * Trading 212 issues a separate API key per account (Invest / Stocks ISA).
 * Create keys in the app under Settings > API with the "account" and
 * "portfolio" permissions.
 */
const ACCOUNTS = [
	{ key: "INVEST", name: "Invest" },
	{ key: "ISA", name: "Stocks ISA" },
];

const API_URL = () =>
	process.env.TRADING212_API_URL || "https://live.trading212.com/api/v0";

// Account summary is limited to 1 request / 5s, so cache results briefly.
const CACHE_MS = 10_000;
const cache = new Map<string, { at: number; value: Promise<Portfolio> }>();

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

export type PortfolioResult = Portfolio | { key: string; name: string; error: string };

const authorization = (accountKey: string) => {
	const apiKey = process.env[`TRADING212_${accountKey}_API_KEY`] ?? "";
	const secret = process.env[`TRADING212_${accountKey}_API_SECRET`];
	// Newer keys use HTTP Basic with a secret; legacy keys are sent as-is.
	return secret
		? `Basic ${Buffer.from(`${apiKey}:${secret}`).toString("base64")}`
		: apiKey;
};

const get = async <T>(accountKey: string, path: string) =>
	(
		await axios.get<T>(`${API_URL()}${path}`, {
			headers: { Authorization: authorization(accountKey) },
		})
	).data;

const fetchPortfolio = async (account: {
	key: string;
	name: string;
}): Promise<Portfolio> => {
	const [summary, positions] = await Promise.all([
		get<any>(account.key, "/equity/account/summary"),
		get<Array<any>>(account.key, "/equity/positions"),
	]);

	return {
		key: account.key,
		name: account.name,
		currency: summary.currency,
		totalValue: summary.totalValue,
		cash:
			(summary.cash?.availableToTrade ?? 0) +
			(summary.cash?.inPies ?? 0) +
			(summary.cash?.reservedForOrders ?? 0),
		invested: summary.investments?.totalCost ?? 0,
		unrealizedProfitLoss: summary.investments?.unrealizedProfitLoss ?? 0,
		realizedProfitLoss: summary.investments?.realizedProfitLoss ?? 0,
		positions: positions
			.map((p) => ({
				ticker: p.instrument?.ticker ?? "",
				name: p.instrument?.name ?? p.instrument?.ticker ?? "",
				quantity: p.quantity,
				averagePrice: p.averagePricePaid,
				currentPrice: p.currentPrice,
				instrumentCurrency: p.instrument?.currency ?? "",
				value: p.walletImpact?.currentValue ?? 0,
				cost: p.walletImpact?.totalCost ?? 0,
				profitLoss: p.walletImpact?.unrealizedProfitLoss ?? 0,
			}))
			.sort((a, b) => b.value - a.value),
	};
};

const describeError = (error: unknown) => {
	if (axios.isAxiosError(error)) {
		switch (error.response?.status) {
			case 401:
				return "API key rejected - check the key and secret in .env";
			case 403:
				return "API key is missing the account or portfolio permission";
			case 429:
				return "Rate limited by Trading 212 - try again in a few seconds";
		}
	}
	return error instanceof Error ? error.message : String(error);
};

export const getPortfolios = async (): Promise<Array<PortfolioResult>> => {
	const configured = ACCOUNTS.filter(
		(account) => process.env[`TRADING212_${account.key}_API_KEY`]
	);

	return Promise.all(
		configured.map(async (account) => {
			let entry = cache.get(account.key);
			if (!entry || Date.now() - entry.at > CACHE_MS) {
				entry = { at: Date.now(), value: fetchPortfolio(account) };
				cache.set(account.key, entry);
			}
			try {
				return await entry.value;
			} catch (error) {
				cache.delete(account.key);
				return { key: account.key, name: account.name, error: describeError(error) };
			}
		})
	);
};
