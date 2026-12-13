import axios from "axios";
import express, { NextFunction, Request, Response } from "express";
import {
	readManualAccounts,
	writeManualAccounts,
} from "./manualAccounts";
import { getFxRates } from "./fx";
import { readHistory, recordSnapshot } from "./history";
import { BANK_PROVIDERS, findBankProvider } from "./providers";
import { resolvePsuIp } from "./psuIp";
import { readSavingsAccounts, writeSavingsAccounts } from "./savingsAccounts";
import { getPortfolios } from "./trading212";
import {
	consumeAuthState,
	exchangeAuthCode,
	getAccounts,
	getAuthUrl,
	getConnectionStatus,
	getTransactions,
	isConnected,
	ReauthRequiredError,
} from "./truelayer";

require("dotenv").config();

const PORT = Number(process.env.PORT) || 3001;
// Only accept connections from this computer; there's no login, so binding to
// all interfaces would expose your finances to everyone on the network.
const HOST = process.env.HOST || "127.0.0.1";

const app = express();
app.use(express.json());

type Handler = (req: Request, res: Response) => Promise<unknown>;

/** Wraps async route handlers so errors reach the error middleware. */
const route =
	(handler: Handler) => (req: Request, res: Response, next: NextFunction) =>
		handler(req, res).catch(next);

const requireProvider = (req: Request, res: Response) => {
	const provider = findBankProvider(req.params.provider ?? req.query.provider);
	if (!provider) res.status(404).json({ error: "Unknown provider" });
	return provider;
};

const isoDate = (date: Date) => date.toISOString().slice(0, 10);

const fetchOptions = async (req: Request) => ({
	psuIp: await resolvePsuIp(req.ip),
	fresh: req.query.fresh === "1",
});

// Bank and card providers (via TrueLayer)
app.get("/api/providers", (req, res) => {
	res.json(
		BANK_PROVIDERS.map(({ key, name }) => ({
			key,
			name,
			hasToken: isConnected({ key, name, truelayerId: "" }),
		}))
	);
});

app.get("/api/truelayer/auth_url", (req, res) => {
	const provider = requireProvider(req, res);
	if (provider) res.json({ authURL: getAuthUrl(provider) });
});

app.post(
	"/api/truelayer/callback",
	route(async (req, res) => {
		const { code, state } = req.body ?? {};
		const provider = findBankProvider(consumeAuthState(state));
		if (!provider || typeof code !== "string") {
			res.status(400).json({
				error: "This sign-in link has expired or was already used. Please try connecting again.",
			});
			return;
		}
		await exchangeAuthCode(provider, code);
		res.json({ provider: provider.key });
	})
);

app.get(
	"/api/truelayer/:provider/status",
	route(async (req, res) => {
		const provider = requireProvider(req, res);
		if (provider) res.json(await getConnectionStatus(provider, await fetchOptions(req)));
	})
);

app.get(
	"/api/truelayer/:provider/accounts",
	route(async (req, res) => {
		const provider = requireProvider(req, res);
		if (provider) res.json(await getAccounts(provider, await fetchOptions(req)));
	})
);

app.get(
	"/api/truelayer/:provider/:kind/:accountID/transactions",
	route(async (req, res) => {
		const provider = requireProvider(req, res);
		if (!provider) return;
		const kind = req.params.kind === "card" ? "card" : "account";
		const to = new Date();
		const defaultFrom = new Date(to);
		defaultFrom.setDate(defaultFrom.getDate() - 90);
		res.json(
			await getTransactions(
				provider,
				kind,
				req.params.accountID,
				typeof req.query.from === "string" ? req.query.from : isoDate(defaultFrom),
				typeof req.query.to === "string" ? req.query.to : isoDate(to),
				await fetchOptions(req)
			)
		);
	})
);

// Trading 212
app.get(
	"/api/trading212",
	route(async (req, res) => {
		res.json(await getPortfolios());
	})
);

// Mortgages and loans (entered manually)
app.get("/api/manual-accounts", (req, res) => {
	res.json(readManualAccounts());
});

app.put("/api/manual-accounts", (req, res) => {
	try {
		res.json(writeManualAccounts(req.body));
	} catch (error) {
		res.status(400).json({ error: (error as Error).message });
	}
});

// Savings accounts entered by hand (stored in data/savings-accounts.json)
app.get("/api/savings-accounts", (req, res) => {
	res.json(readSavingsAccounts());
});

app.put("/api/savings-accounts", (req, res) => {
	try {
		res.json(writeSavingsAccounts(req.body));
	} catch (error) {
		res.status(400).json({ error: (error as Error).message });
	}
});

// Exchange rates for converting non-GBP balances
app.get(
	"/api/fx",
	route(async (req, res) => {
		res.json(await getFxRates());
	})
);

// Daily net worth snapshots
app.get("/api/history", (req, res) => {
	res.json(readHistory());
});

app.post("/api/history", (req, res) => {
	try {
		res.json(recordSnapshot(req.body));
	} catch (error) {
		res.status(400).json({ error: (error as Error).message });
	}
});

app.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
	if (error instanceof ReauthRequiredError) {
		res.status(401).json({ error: error.message, reauthRequired: true });
		return;
	}
	if (axios.isAxiosError(error)) {
		console.error(
			`${error.config?.method?.toUpperCase()} ${error.config?.url} failed:`,
			error.response?.status,
			error.response?.data ?? error.message
		);
		res.status(502).json({
			error:
				error.response?.data?.error_description ??
				error.response?.data?.error ??
				error.message,
		});
		return;
	}
	console.error(error);
	res.status(500).json({ error: (error as Error)?.message ?? "Unknown error" });
});

app.listen(PORT, HOST, () => console.log(`Server listening on http://${HOST}:${PORT}`));
