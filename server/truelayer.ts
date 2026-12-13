import axios from "axios";
import crypto from "crypto";
import { setEnvValue } from "./env";
import { BankProvider } from "./providers";

const SCOPES = [
	"info",
	"accounts",
	"balance",
	"cards",
	"transactions",
	"direct_debits",
	"standing_orders",
	"offline_access",
];

/** Thrown when a provider has no usable tokens and must be re-authorised. */
export class ReauthRequiredError extends Error {
	constructor(provider: BankProvider) {
		super(`${provider.name} needs to be (re)connected`);
	}
}

type TokenResponse = { access_token: string; refresh_token?: string };

export type AccountKind = "account" | "card";

export type AccountSummary = {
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

export type TransactionSummary = {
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

export type AccountsResult = {
	accounts: Array<AccountSummary>;
	/** When the bank access granted to TrueLayer lapses and must be renewed. */
	consentExpiresAt: string | null;
};

const tokenKey = (provider: BankProvider, kind: "ACCESS" | "REFRESH") =>
	`${provider.key}_${kind}_TOKEN`;

export const isConnected = (provider: BankProvider) =>
	Boolean(process.env[tokenKey(provider, "ACCESS")]);

// OAuth state values issued by getAuthUrl, each usable once, so a callback
// can't be forged or replayed to attach tokens to the wrong provider.
const STATE_TTL_MS = 15 * 60_000;
const pendingStates = new Map<string, { providerKey: string; expires: number }>();

/** Returns the provider key the state was issued for, or null if invalid. */
export const consumeAuthState = (state: unknown) => {
	if (typeof state !== "string") return null;
	const entry = pendingStates.get(state);
	pendingStates.delete(state);
	return entry && entry.expires > Date.now() ? entry.providerKey : null;
};

const REQUIRED_AUTH_SETTINGS = [
	"TRUELAYER_AUTH_URL",
	"TRUELAYER_CLIENT_ID",
	"TRUELAYER_CLIENT_SECRET",
	"TRUELAYER_REDIRECT_URL",
];

export const getAuthUrl = (provider: BankProvider) => {
	// Without these the link would point back into the app instead of TrueLayer.
	const missing = REQUIRED_AUTH_SETTINGS.filter((key) => !process.env[key]?.trim());
	if (missing.length) {
		throw new Error(
			`Can't connect to TrueLayer: set ${missing.join(", ")} in the .env file next to package.json, then restart Money Manager.`
		);
	}

	const now = Date.now();
	pendingStates.forEach((entry, key) => entry.expires <= now && pendingStates.delete(key));
	const state = crypto.randomBytes(24).toString("hex");
	pendingStates.set(state, { providerKey: provider.key, expires: now + STATE_TTL_MS });

	const params = new URLSearchParams({
		response_type: "code",
		client_id: process.env.TRUELAYER_CLIENT_ID ?? "",
		scope: SCOPES.join(" "),
		redirect_uri: process.env.TRUELAYER_REDIRECT_URL ?? "",
		providers: `${provider.truelayerId} uk-oauth-all`,
		state,
	});
	return `${process.env.TRUELAYER_AUTH_URL}/?${params
		.toString()
		.replace(/\+/g, "%20")}`;
};

const requestTokens = async (form: Record<string, string>) => {
	const body = new URLSearchParams({
		client_id: process.env.TRUELAYER_CLIENT_ID ?? "",
		client_secret: process.env.TRUELAYER_CLIENT_SECRET ?? "",
		...form,
	});
	const { data } = await axios.post<TokenResponse>(
		`${process.env.TRUELAYER_AUTH_URL}/connect/token`,
		body.toString(),
		{ headers: { "Content-Type": "application/x-www-form-urlencoded" } }
	);
	return data;
};

const saveTokens = (provider: BankProvider, tokens: TokenResponse) => {
	clearCache(provider);
	setEnvValue(tokenKey(provider, "ACCESS"), tokens.access_token);
	if (tokens.refresh_token) {
		setEnvValue(tokenKey(provider, "REFRESH"), tokens.refresh_token);
	}
};

export const exchangeAuthCode = async (provider: BankProvider, code: string) =>
	saveTokens(
		provider,
		await requestTokens({
			grant_type: "authorization_code",
			redirect_uri: process.env.TRUELAYER_REDIRECT_URL ?? "",
			code,
		})
	);

// Several requests for the same provider can hit an expired token at once;
// share a single refresh between them.
const refreshesInFlight = new Map<string, Promise<void>>();

const refreshTokens = (provider: BankProvider) => {
	const existing = refreshesInFlight.get(provider.key);
	if (existing) return existing;

	const refresh = (async () => {
		const refreshToken = process.env[tokenKey(provider, "REFRESH")];
		if (!refreshToken) throw new ReauthRequiredError(provider);
		try {
			saveTokens(
				provider,
				await requestTokens({
					grant_type: "refresh_token",
					refresh_token: refreshToken,
				})
			);
		} catch (error) {
			if (axios.isAxiosError(error) && error.response?.status === 400) {
				// invalid_grant: refresh token expired or consent revoked
				throw new ReauthRequiredError(provider);
			}
			throw error;
		}
	})().finally(() => refreshesInFlight.delete(provider.key));

	refreshesInFlight.set(provider.key, refresh);
	return refresh;
};

/** Who is asking and how fresh the data must be. */
export type FetchOptions = {
	/** The user's public IP, sent as X-PSU-IP. */
	psuIp?: string;
	/** Set by the Refresh buttons: skip the cache unless it's under a minute old. */
	fresh?: boolean;
};

// Banks limit how often each account can be read, and every page load reads
// several endpoints per bank (twice in development, where React runs effects
// twice). Reusing recent answers keeps reloads from tripping those limits.
const CACHE_TTL_MS = 5 * 60_000;
const FRESH_TTL_MS = 60_000;
type CacheEntry = { at: number } & ({ results: Array<unknown> } | { error: unknown });
const cache = new Map<string, CacheEntry>();

/** Answers that won't change on retry, e.g. a bank that has no cards endpoint. */
const isLastingError = (error: unknown) => {
	const status = axios.isAxiosError(error) ? error.response?.status : undefined;
	return status === 501 || (status !== undefined && status >= 400 && status < 500 && status !== 401 && status !== 429);
};
const inFlight = new Map<string, Promise<Array<unknown>>>();

const cacheKey = (provider: BankProvider, path: string, params?: Record<string, string>) =>
	`${provider.key} ${path} ${params ? new URLSearchParams(params).toString() : ""}`;

const clearCache = (provider: BankProvider) => {
	const prefix = `${provider.key} `;
	cache.forEach((_, key) => key.startsWith(prefix) && cache.delete(key));
};

const fetchResults = async <T>(
	provider: BankProvider,
	path: string,
	psuIp: string | undefined,
	params?: Record<string, string>
): Promise<Array<T>> => {
	const request = () =>
		axios.get<{ results: Array<T> }>(
			`${process.env.TRUELAYER_API_URL}/data/v1${path}`,
			{
				headers: {
					Authorization: `Bearer ${process.env[tokenKey(provider, "ACCESS")]}`,
					// Marks the request as user-initiated so banks don't apply
					// their ~4 requests/day limit for unattended access.
					...(psuIp ? { "X-PSU-IP": psuIp } : {}),
				},
				params,
			}
		);

	try {
		return (await request()).data.results;
	} catch (error) {
		if (axios.isAxiosError(error) && error.response?.status === 401) {
			await refreshTokens(provider);
			return (await request()).data.results;
		}
		throw error;
	}
};

const dataGet = async <T>(
	provider: BankProvider,
	path: string,
	{ psuIp, fresh }: FetchOptions,
	params?: Record<string, string>
): Promise<Array<T>> => {
	if (!isConnected(provider)) throw new ReauthRequiredError(provider);

	const key = cacheKey(provider, path, params);
	const cached = cache.get(key);
	if (cached && Date.now() - cached.at < (fresh ? FRESH_TTL_MS : CACHE_TTL_MS)) {
		if ("error" in cached) throw cached.error;
		return cached.results as Array<T>;
	}

	// Identical requests made at the same time share one call to the bank.
	let pending = inFlight.get(key);
	if (!pending) {
		pending = fetchResults<unknown>(provider, path, psuIp, params)
			.then(
				(results) => {
					cache.set(key, { at: Date.now(), results });
					return results;
				},
				(error) => {
					if (isLastingError(error)) cache.set(key, { at: Date.now(), error });
					throw error;
				}
			)
			.finally(() => inFlight.delete(key));
		inFlight.set(key, pending);
	}

	try {
		return (await pending) as Array<T>;
	} catch (error) {
		// Rate limited: show the last data we got rather than an error.
		if (cached && "results" in cached && axios.isAxiosError(error) && error.response?.status === 429) {
			console.warn(`${provider.name} rate limited ${path}; showing data from ${new Date(cached.at).toLocaleTimeString()}`);
			return cached.results as Array<T>;
		}
		throw error;
	}
};

export const getConnectionStatus = async (provider: BankProvider, options: FetchOptions = {}) => {
	if (!isConnected(provider)) return { connected: false };
	try {
		const [metadata] = await dataGet<any>(provider, "/me", options);
		return {
			connected: true,
			consentExpiresAt: (metadata?.consent_expires_at as string) ?? null,
		};
	} catch (error) {
		if (error instanceof ReauthRequiredError) return { connected: false };
		throw error;
	}
};

const firstBalance = async (provider: BankProvider, path: string, options: FetchOptions) =>
	(await dataGet<any>(provider, path, options))[0] ?? {};

/**
 * Lists both bank accounts and credit cards for a provider, with balances.
 * Providers return an error for whichever of the two they don't support, so
 * only fail if neither works.
 */
export const getAccounts = async (
	provider: BankProvider,
	options: FetchOptions = {}
): Promise<AccountsResult> => {
	const [accounts, cards, metadata] = await Promise.allSettled([
		dataGet<any>(provider, "/accounts", options),
		dataGet<any>(provider, "/cards", options),
		dataGet<any>(provider, "/me", options),
	]);

	if (accounts.status === "rejected" && cards.status === "rejected") {
		throw accounts.reason;
	}

	const accountSummaries = (
		accounts.status === "fulfilled" ? accounts.value : []
	).map(async (account): Promise<AccountSummary> => {
		const balance = await firstBalance(
			provider,
			`/accounts/${account.account_id}/balance`,
			options
		);
		return {
			id: account.account_id,
			providerKey: provider.key,
			kind: "account",
			name: account.display_name,
			type: account.account_type ?? "",
			currency: account.currency,
			current: balance.current ?? null,
			available: balance.available ?? null,
			creditLimit: null,
		};
	});

	const cardSummaries = (cards.status === "fulfilled" ? cards.value : []).map(
		async (card): Promise<AccountSummary> => {
			const balance = await firstBalance(
				provider,
				`/cards/${card.account_id}/balance`,
				options
			);
			return {
				id: card.account_id,
				providerKey: provider.key,
				kind: "card",
				name: card.partial_card_number
					? `${card.display_name} (…${card.partial_card_number})`
					: card.display_name,
				type: card.card_type ?? "CREDIT_CARD",
				currency: card.currency,
				current: balance.current ?? null,
				available: balance.available ?? null,
				creditLimit: balance.credit_limit ?? null,
			};
		}
	);

	return {
		accounts: await Promise.all([...accountSummaries, ...cardSummaries]),
		consentExpiresAt:
			metadata.status === "fulfilled" ? metadata.value[0]?.consent_expires_at ?? null : null,
	};
};

export const getTransactions = async (
	provider: BankProvider,
	kind: AccountKind,
	accountID: string,
	from: string,
	to: string,
	options: FetchOptions = {}
): Promise<Array<TransactionSummary>> => {
	const collection = kind === "card" ? "cards" : "accounts";
	const results = await dataGet<any>(
		provider,
		`/${collection}/${encodeURIComponent(accountID)}/transactions`,
		options,
		{ from, to }
	);

	return results
		.map((x) => {
			// Card and account feeds use different sign conventions, so derive the
			// direction from transaction_type rather than trusting the sign.
			const magnitude = Math.abs(Number(x.amount));
			return {
				id: x.transaction_id,
				timestamp: x.timestamp,
				description: x.description ?? "",
				merchant: x.merchant_name ?? "",
				category: x.transaction_category ?? "",
				classification: Array.isArray(x.transaction_classification)
					? x.transaction_classification.filter((c: unknown) => typeof c === "string")
					: [],
				amount: x.transaction_type === "CREDIT" ? magnitude : -magnitude,
				currency: x.currency,
			};
		})
		.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
};
