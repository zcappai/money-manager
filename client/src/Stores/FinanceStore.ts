import {
	BankAccount,
	FxRates,
	HistoryPoint,
	ManualAccount,
	SavingsAccount,
	PortfolioResult,
	ProviderInfo,
	Transaction,
	AccountKind,
} from "../Types/FinanceTypes";

export class ApiError extends Error {
	constructor(message: string, public reauthRequired = false) {
		super(message);
	}
}

const request = async <T>(url: string, init?: RequestInit): Promise<T> => {
	const res = await fetch(url, init);
	const body = await res.json().catch(() => ({}));
	if (!res.ok) {
		throw new ApiError(body.error ?? res.statusText, Boolean(body.reauthRequired));
	}
	return body as T;
};

const jsonInit = (method: string, body: unknown): RequestInit => ({
	method,
	headers: { "Content-Type": "application/json" },
	body: JSON.stringify(body),
});

class FinanceStore {
	static getProviders = () => request<Array<ProviderInfo>>("/api/providers");

	static openAuthURL = async (providerKey: string) => {
		const { authURL } = await request<{ authURL: string }>(
			`/api/truelayer/auth_url?provider=${encodeURIComponent(providerKey)}`
		);
		window.open(authURL, "_self");
	};

	static exchangeAuthCode = (code: string, state: string) =>
		request<{ provider: string }>(
			"/api/truelayer/callback",
			jsonInit("POST", { code, state })
		);

	/** fresh asks the server to skip its cache (Refresh buttons only). */
	static getAccounts = (providerKey: string, fresh = false) =>
		request<{ accounts: Array<BankAccount>; consentExpiresAt: string | null }>(
			`/api/truelayer/${encodeURIComponent(providerKey)}/accounts${fresh ? "?fresh=1" : ""}`
		);

	static getTransactions = (
		providerKey: string,
		kind: AccountKind,
		accountID: string,
		from?: string
	) =>
		request<Array<Transaction>>(
			`/api/truelayer/${encodeURIComponent(providerKey)}/${kind}/${encodeURIComponent(
				accountID
			)}/transactions${from ? `?from=${from}` : ""}`
		);

	static getTrading212 = () =>
		request<Array<PortfolioResult>>("/api/trading212");

	static getFxRates = () => request<FxRates>("/api/fx");

	static getHistory = () => request<Array<HistoryPoint>>("/api/history");

	static recordSnapshot = (totals: { cash: number; investments: number; cards: number; loans: number }) =>
		request<Array<HistoryPoint>>("/api/history", jsonInit("POST", totals));

	static getManualAccounts = () =>
		request<Array<ManualAccount>>("/api/manual-accounts");

	static saveManualAccounts = (accounts: Array<ManualAccount>) =>
		request<Array<ManualAccount>>(
			"/api/manual-accounts",
			jsonInit("PUT", accounts)
		);

	static getSavingsAccounts = () =>
		request<Array<SavingsAccount>>("/api/savings-accounts");

	static saveSavingsAccounts = (accounts: Array<SavingsAccount>) =>
		request<Array<SavingsAccount>>(
			"/api/savings-accounts",
			jsonInit("PUT", accounts)
		);
}

export default FinanceStore;
