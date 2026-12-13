import React, { useEffect, useMemo, useState } from "react";
import { useFinanceData } from "../Context/FinanceData";
import { toGBP } from "../Helpers/CurrencyHelper";
import { classNames, formatPercent } from "../Helpers/FormatHelper";
import {
	cardProviderPatterns,
	categoryOf,
	isInternalMovement,
	monthKey,
	monthLabel,
	monthsSince,
	SourcedTransaction,
	totalsFor,
} from "../Helpers/SpendingHelper";
import FinanceStore from "../Stores/FinanceStore";
import TransactionList from "./TransactionList";
import { Alert, Button, Card, EmptyState, Icon, Money, PageHeader, Skeleton, StatCard } from "./UI";
import "./BankProvider.css";
import "./Spending.css";

type LoadState =
	| { status: "waiting" }
	| { status: "loading" }
	| { status: "loaded"; transactions: Array<SourcedTransaction>; failed: number };

const DAYS = 90;
const PAGE_SIZE = 150;

const Spending = () => {
	const { providers, bankData, fx } = useFinanceData();
	const [state, setState] = useState<LoadState>({ status: "waiting" });
	const [month, setMonth] = useState<string | null>(null);
	const [hideInternal, setHideInternal] = useState(true);
	const [category, setCategory] = useState<string | null>(null);
	const [query, setQuery] = useState("");
	const [limit, setLimit] = useState(PAGE_SIZE);

	const banksSettled =
		providers !== null && providers.every((p) => bankData[p.key] && bankData[p.key].status !== "loading");

	const sources = useMemo(
		() =>
			(providers ?? []).flatMap((provider) => {
				const data = bankData[provider.key];
				return data?.status === "loaded" ? data.accounts.map((account) => ({ provider, account })) : [];
			}),
		[providers, bankData]
	);
	const sourcesKey = sources.map((s) => `${s.provider.key}:${s.account.id}`).join("|");

	// Fetch every account's transactions once the banks have finished loading.
	useEffect(() => {
		if (!banksSettled) return;
		let cancelled = false;
		setState({ status: "loading" });
		Promise.allSettled(
			sources.map(({ provider, account }) =>
				FinanceStore.getTransactions(provider.key, account.kind, account.id).then((list) =>
					list.map(
						(t): SourcedTransaction => ({
							...t,
							providerKey: provider.key,
							institution: provider.name,
							accountName: account.name,
							accountKind: account.kind,
						})
					)
				)
			)
		).then((results) => {
			if (cancelled) return;
			const transactions = results
				.flatMap((r) => (r.status === "fulfilled" ? r.value : []))
				.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
			setState({
				status: "loaded",
				transactions,
				failed: results.filter((r) => r.status === "rejected").length,
			});
		});
		return () => {
			cancelled = true;
		};
		// sourcesKey captures every change to `sources` that matters.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [banksSettled, sourcesKey]);

	const from = useMemo(() => {
		const date = new Date();
		date.setDate(date.getDate() - DAYS);
		return date;
	}, []);
	const months = useMemo(() => monthsSince(from), [from]);
	const selectedMonth = month ?? months[0].key;
	const monthIndex = months.findIndex((m) => m.key === selectedMonth);
	const previousMonth = months[monthIndex + 1];

	const cardPatterns = useMemo(
		() =>
			cardProviderPatterns(
				(providers ?? []).filter((p) => {
					const data = bankData[p.key];
					return data?.status === "loaded" && data.accounts.some((a) => a.kind === "card");
				})
			),
		[providers, bankData]
	);

	const all = useMemo(() => (state.status === "loaded" ? state.transactions : []), [state]);
	const isInternal = (t: SourcedTransaction) => isInternalMovement(t, cardPatterns);
	const inMonth = (key: string) => all.filter((t) => monthKey(t.timestamp) === key);
	const counted = (list: Array<SourcedTransaction>) => list.filter((t) => !isInternal(t));

	const monthTransactions = inMonth(selectedMonth);
	const totals = totalsFor(counted(monthTransactions), fx);
	const previousTotals =
		previousMonth && !previousMonth.partial ? totalsFor(counted(inMonth(previousMonth.key)), fx) : null;
	const spendChange =
		previousTotals && previousTotals.spent > 0 ? (totals.spent - previousTotals.spent) / previousTotals.spent : null;
	const topCategory = totals.byCategory[0];
	const maxCategory = topCategory?.amount ?? 0;

	const needle = query.trim().toLowerCase();
	const listed = monthTransactions
			.filter((t) => !(hideInternal && isInternal(t)))
			.filter((t) => !category || (!isInternal(t) && t.amount < 0 && categoryOf(t) === category))
			.filter(
				(t) =>
					!needle ||
					[t.merchant, t.description, categoryOf(t), t.institution].some((f) => f.toLowerCase().includes(needle))
			)
		.map((t) => ({ ...t, muted: isInternal(t) }));

	const unconverted = monthTransactions.some((t) => toGBP(t.amount, t.currency, fx) === null);
	const loadingData = state.status !== "loaded";
	const noSources = banksSettled && !sources.length;

	const selectMonth = (key: string) => {
		setMonth(key);
		setCategory(null);
		setLimit(PAGE_SIZE);
	};

	return (
		<div className="page">
			<PageHeader
				title="Spending"
				subtitle="Across all your connected bank accounts and cards"
				actions={
					!noSources && (
						<div className="segmented" role="group" aria-label="Month">
							{[...months].reverse().map((m) => (
								<button
									key={m.key}
									className={selectedMonth === m.key ? "active" : ""}
									onClick={() => selectMonth(m.key)}
									title={m.partial ? "Partial month" : undefined}
								>
									{monthLabel(m.key, true)}
									{m.partial && "*"}
								</button>
							))}
						</div>
					)
				}
			/>

			{noSources ? (
				<Card>
					<EmptyState icon="pie" title="Connect a bank to see your spending">
						Spending is worked out from the transactions in your connected bank accounts and credit cards.
					</EmptyState>
				</Card>
			) : (
				<>
					{state.status === "loaded" && state.failed > 0 && (
						<Alert tone="warning">
							Couldn't load transactions for {state.failed} account{state.failed === 1 ? "" : "s"}, so these
							totals are incomplete.
						</Alert>
					)}

					<div className="stat-grid">
						<StatCard
							label="Spent"
							icon="arrowOut"
							accent="#e0457b"
							loading={loadingData}
							value={<Money value={totals.spent} />}
							footnote={
								spendChange === null ? (
									monthLabel(selectedMonth)
								) : (
									<span className={spendChange > 0 ? "text-negative" : "text-positive"}>
										{formatPercent(Math.abs(spendChange))} {spendChange > 0 ? "more" : "less"} than{" "}
										{monthLabel(previousMonth.key, true)}
									</span>
								)
							}
						/>
						<StatCard
							label="Income"
							icon="arrowIn"
							accent="#067a52"
							loading={loadingData}
							value={<Money value={totals.income} />}
							footnote="Excluding transfers"
						/>
						<StatCard
							label="Net"
							icon="wallet"
							accent="#4f46e5"
							loading={loadingData}
							value={<Money value={totals.income - totals.spent} signed colored />}
							footnote={totals.income - totals.spent >= 0 ? "Saved this month" : "More out than in"}
						/>
						<StatCard
							label="Top category"
							icon="pie"
							accent="#8b5cf6"
							loading={loadingData}
							value={topCategory ? <span className="stat-text">{topCategory.category}</span> : "—"}
							footnote={topCategory && <Money value={topCategory.amount} />}
						/>
					</div>

					<div className="spending-columns">
						<Card
							title="By category"
							subtitle={category ? "Showing one category" : "Money out, largest first"}
							actions={
								category && (
									<Button size="sm" variant="ghost" onClick={() => setCategory(null)}>
										Clear
									</Button>
								)
							}
							flush
						>
							{loadingData ? (
								<div className="list-skeleton">
									{[0, 1, 2, 3, 4].map((i) => (
										<Skeleton key={i} height={30} />
									))}
								</div>
							) : totals.byCategory.length ? (
								<ul className="category-list">
									{totals.byCategory.map(({ category: name, amount }) => (
										<li key={name}>
											<button
												className={classNames("category-row", category === name && "selected", category && category !== name && "dimmed")}
												onClick={() => setCategory(category === name ? null : name)}
												aria-pressed={category === name}
											>
												<span className="category-name">{name}</span>
												<span className="category-amount">
													<Money value={amount} />
												</span>
												<span className="category-share">{formatPercent(totals.spent ? amount / totals.spent : 0)}</span>
												<span className="category-bar">
													<span style={{ width: `${maxCategory ? (amount / maxCategory) * 100 : 0}%` }} />
												</span>
											</button>
										</li>
									))}
								</ul>
							) : (
								<EmptyState icon="pie" title="No spending">
									Nothing went out in {monthLabel(selectedMonth)}.
								</EmptyState>
							)}
						</Card>

						<Card
							title={category ?? "All transactions"}
							subtitle={`${listed.length} transaction${listed.length === 1 ? "" : "s"} in ${monthLabel(selectedMonth)}`}
							flush
						>
							<div className="tx-summary spending-filters">
								<label className="search">
									<Icon name="search" size={16} />
									<input
										type="search"
										placeholder="Search transactions"
										value={query}
										onChange={(e) => {
											setQuery(e.target.value);
											setLimit(PAGE_SIZE);
										}}
									/>
								</label>
								<label className="toggle">
									<input type="checkbox" checked={hideInternal} onChange={(e) => setHideInternal(e.target.checked)} />
									<span>Hide transfers between my accounts</span>
								</label>
							</div>
							{loadingData && (
								<div className="list-skeleton">
									{[0, 1, 2, 3, 4].map((i) => (
										<Skeleton key={i} height={36} />
									))}
								</div>
							)}
							{!loadingData && !listed.length && (
								<EmptyState icon="search" title="No transactions">
									{query || category ? "Try a different search or category." : "Nothing in this month."}
								</EmptyState>
							)}
							<TransactionList transactions={listed} showSource limit={limit} />
							{listed.length > limit && (
								<div className="show-more">
									<Button onClick={() => setLimit((l) => l + PAGE_SIZE)}>
										Show {Math.min(PAGE_SIZE, listed.length - limit)} more
									</Button>
								</div>
							)}
						</Card>
					</div>

					<p className="footnote">
						* Partial month: only the last {DAYS} days of transactions are available. Totals exclude transfers
						between your own accounts and credit card repayments, so they aren't counted twice.
						{unconverted && " Some transactions in other currencies couldn't be converted and aren't included."}
					</p>
				</>
			)}
		</div>
	);
};

export default Spending;
