import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { buildSummary, Summary } from "../Helpers/SummaryHelper";
import FinanceStore, { ApiError } from "../Stores/FinanceStore";
import {
	BankData,
	FxRates,
	HistoryPoint,
	ManualAccount,
	SavingsAccount,
	ProviderInfo,
	Trading212Data,
} from "../Types/FinanceTypes";

type FxState = { status: "loading" } | { status: "loaded"; rates: FxRates } | { status: "error" };

export type FinanceData = {
	providers: Array<ProviderInfo> | null;
	bankData: Record<string, BankData>;
	trading212: Trading212Data;
	manualAccounts: Array<ManualAccount> | null;
	savingsAccounts: Array<SavingsAccount> | null;
	fx: FxRates | null;
	fxFailed: boolean;
	history: Array<HistoryPoint> | null;
	/** Totals across everything, converted to GBP. */
	summary: Summary;
	/** True until every source has finished loading (successfully or not). */
	loading: boolean;
	error: string | null;
	lastUpdated: Date | null;
	/** fresh: fetch new data from the banks rather than the server's cache. */
	refreshAll: (fresh?: boolean) => void;
	reloadBank: (provider: ProviderInfo, fresh?: boolean) => void;
	connectBank: (providerKey: string) => void;
	saveManualAccounts: (accounts: Array<ManualAccount>) => Promise<void>;
	saveSavingsAccounts: (accounts: Array<SavingsAccount>) => Promise<void>;
};

const errorMessage = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

/** Loads every data source once and keeps it in one place for all pages. */
export const useFinanceDataSource = (): FinanceData => {
	const [providers, setProviders] = useState<Array<ProviderInfo> | null>(null);
	const [bankData, setBankData] = useState<Record<string, BankData>>({});
	const [trading212, setTrading212] = useState<Trading212Data>({ status: "loading" });
	const [manualAccounts, setManualAccounts] = useState<Array<ManualAccount> | null>(null);
	const [savingsAccounts, setSavingsAccounts] = useState<Array<SavingsAccount> | null>(null);
	const [fxState, setFxState] = useState<FxState>({ status: "loading" });
	const [history, setHistory] = useState<Array<HistoryPoint> | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
	// Set on each refresh; cleared once that refresh's snapshot is recorded.
	const snapshotPending = useRef(false);

	const reloadBank = useCallback((provider: ProviderInfo, fresh = false) => {
		const update = (data: BankData) =>
			setBankData((current) => ({ ...current, [provider.key]: data }));

		if (!provider.hasToken) {
			update({ status: "disconnected" });
			return;
		}
		update({ status: "loading" });
		FinanceStore.getAccounts(provider.key, fresh)
			.then(({ accounts, consentExpiresAt }) => update({ status: "loaded", accounts, consentExpiresAt }))
			.catch((err: ApiError) =>
				update(
					err.reauthRequired
						? { status: "disconnected" }
						: { status: "error", error: errorMessage(err) }
				)
			);
	}, []);

	const refreshAll = useCallback((fresh = false) => {
		setError(null);
		setLastUpdated(new Date());
		snapshotPending.current = true;

		FinanceStore.getProviders()
			.then((list) => {
				setProviders(list);
				list.forEach((provider) => reloadBank(provider, fresh));
			})
			.catch((err) => setError(`Couldn't reach the server: ${errorMessage(err)}`));

		setTrading212({ status: "loading" });
		FinanceStore.getTrading212()
			.then((portfolios) => setTrading212({ status: "loaded", portfolios }))
			.catch((err) => setTrading212({ status: "error", error: errorMessage(err) }));

		FinanceStore.getManualAccounts()
			.then(setManualAccounts)
			.catch((err) => setError(`Couldn't load loans: ${errorMessage(err)}`));

		FinanceStore.getSavingsAccounts()
			.then(setSavingsAccounts)
			.catch((err) => setError(`Couldn't load savings: ${errorMessage(err)}`));

		setFxState({ status: "loading" });
		FinanceStore.getFxRates()
			.then((rates) => setFxState({ status: "loaded", rates }))
			.catch(() => setFxState({ status: "error" }));

		FinanceStore.getHistory()
			.then(setHistory)
			.catch(() => setHistory([]));
	}, [reloadBank]);

	useEffect(() => refreshAll(), [refreshAll]);

	const fx = fxState.status === "loaded" ? fxState.rates : null;

	const summary = useMemo(
		() => buildSummary(providers ?? [], bankData, trading212, manualAccounts ?? [], savingsAccounts ?? [], fx),
		[providers, bankData, trading212, manualAccounts, savingsAccounts, fx]
	);

	const bankStates = Object.values(bankData);
	const loading =
		!providers ||
		!manualAccounts ||
		!savingsAccounts ||
		trading212.status === "loading" ||
		fxState.status === "loading" ||
		bankStates.length < providers.length ||
		bankStates.some((data) => data.status === "loading");

	// Record today's totals once per refresh, but only when every source loaded
	// cleanly - a failed source would make the snapshot look like a sudden drop.
	useEffect(() => {
		if (loading || !snapshotPending.current) return;
		snapshotPending.current = false;

		const anyFailed =
			Object.values(bankData).some((data) => data.status === "error") ||
			trading212.status === "error" ||
			(trading212.status === "loaded" && trading212.portfolios.some((p) => "error" in p)) ||
			summary.hasUnconvertible;
		if (anyFailed || !summary.rows.some((row) => row.gbpValue !== null)) return;

		FinanceStore.recordSnapshot({
			cash: summary.totals.cash,
			investments: summary.totals.investments,
			cards: -summary.totals.cards,
			loans: -summary.totals.loans,
		})
			.then(setHistory)
			.catch(() => {
				// History is a nice-to-have; the page still works without it.
			});
	}, [loading, bankData, trading212, summary]);

	const connectBank = useCallback((providerKey: string) => {
		FinanceStore.openAuthURL(providerKey).catch((err) => setError(errorMessage(err)));
	}, []);

	const saveManualAccounts = useCallback(async (accounts: Array<ManualAccount>) => {
		setManualAccounts(await FinanceStore.saveManualAccounts(accounts));
	}, []);

	const saveSavingsAccounts = useCallback(async (accounts: Array<SavingsAccount>) => {
		setSavingsAccounts(await FinanceStore.saveSavingsAccounts(accounts));
	}, []);

	return {
		providers,
		bankData,
		trading212,
		manualAccounts,
		savingsAccounts,
		fx,
		fxFailed: fxState.status === "error",
		history,
		summary,
		loading,
		error,
		lastUpdated,
		refreshAll,
		reloadBank,
		connectBank,
		saveManualAccounts,
		saveSavingsAccounts,
	};
};

/** Access the shared finance data from any page rendered inside the Layout. */
export const useFinanceData = () => useOutletContext<FinanceData>();
