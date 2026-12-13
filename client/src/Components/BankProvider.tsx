import React, { useEffect, useMemo, useState } from "react";
import { Navigate, useParams } from "react-router";
import { useFinanceData } from "../Context/FinanceData";
import { consentDaysLeft, CONSENT_WARNING_DAYS } from "../Helpers/ConsentHelper";
import { toGBP } from "../Helpers/CurrencyHelper";
import { classNames, formatDate, titleCase } from "../Helpers/FormatHelper";
import { categoryOf } from "../Helpers/SpendingHelper";
import FinanceStore from "../Stores/FinanceStore";
import { BankAccount, Transaction } from "../Types/FinanceTypes";
import TransactionList from "./TransactionList";
import {
	Alert,
	Avatar,
	Badge,
	Button,
	Card,
	EmptyState,
	Icon,
	Money,
	PageHeader,
	ProgressBar,
	Skeleton,
	Spinner,
} from "./UI";
import "./BankProvider.css";

type Direction = "all" | "in" | "out";

type TransactionsState =
	| { status: "loading" }
	| { status: "error"; error: string }
	| { status: "loaded"; transactions: Array<Transaction> };

const AccountCard = ({
	account,
	selected,
	onSelect,
}: {
	account: BankAccount;
	selected: boolean;
	onSelect: () => void;
}) => {
	const isCard = account.kind === "card";
	const utilisation =
		isCard && account.creditLimit && account.current !== null
			? Math.abs(account.current) / account.creditLimit
			: null;

	return (
		<button className={classNames("account-card", selected && "selected")} onClick={onSelect} aria-pressed={selected}>
			<div className="account-card-head">
				<span className="account-card-icon">
					<Icon name={isCard ? "card" : "bank"} size={16} />
				</span>
				<span className="account-card-type">{isCard ? "Credit card" : titleCase(account.type || "Account")}</span>
				{account.currency !== "GBP" && <Badge>{account.currency}</Badge>}
			</div>
			<div className="account-card-name">{account.name}</div>
			<div className="account-card-balance">
				<Money
					value={isCard && account.current !== null ? -Math.abs(account.current) : account.current}
					currency={account.currency}
				/>
			</div>
			{utilisation !== null ? (
				<div className="account-card-foot">
					<ProgressBar value={utilisation} tone={utilisation > 0.75 ? "negative" : utilisation > 0.3 ? "warning" : "accent"} />
					<span>
						<Money value={account.available} currency={account.currency} /> available of{" "}
						<Money value={account.creditLimit} currency={account.currency} />
					</span>
				</div>
			) : (
				account.available !== null &&
				account.available !== account.current && (
					<div className="account-card-foot">
						<span>
							<Money value={account.available} currency={account.currency} /> available
						</span>
					</div>
				)
			)}
		</button>
	);
};

const TransactionsPanel = ({ providerKey, account }: { providerKey: string; account: BankAccount }) => {
	const [state, setState] = useState<TransactionsState>({ status: "loading" });
	const [query, setQuery] = useState("");
	const [direction, setDirection] = useState<Direction>("all");

	useEffect(() => {
		let cancelled = false;
		setState({ status: "loading" });
		FinanceStore.getTransactions(providerKey, account.kind, account.id)
			.then((transactions) => !cancelled && setState({ status: "loaded", transactions }))
			.catch((error) => !cancelled && setState({ status: "error", error: error.message }));
		return () => {
			cancelled = true;
		};
	}, [providerKey, account.kind, account.id]);

	const all = useMemo(() => (state.status === "loaded" ? state.transactions : []), [state]);
	const moneyIn = all.filter((t) => t.amount > 0).reduce((sum, t) => sum + t.amount, 0);
	const moneyOut = all.filter((t) => t.amount < 0).reduce((sum, t) => sum + t.amount, 0);

	const filtered = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return all.filter(
			(t) =>
				(direction === "all" || (direction === "in" ? t.amount > 0 : t.amount < 0)) &&
				(!needle ||
					[t.merchant, t.description, categoryOf(t)].some((field) => field.toLowerCase().includes(needle)))
		);
	}, [all, query, direction]);

	return (
		<Card
			title="Transactions"
			subtitle={`${account.name} · last 90 days`}
			flush
			actions={
				<div className="segmented" role="group" aria-label="Filter by direction">
					{(["all", "in", "out"] as Array<Direction>).map((value) => (
						<button key={value} className={direction === value ? "active" : ""} onClick={() => setDirection(value)}>
							{value === "all" ? "All" : value === "in" ? "Money in" : "Money out"}
						</button>
					))}
				</div>
			}
		>
			<div className="tx-summary">
				<div>
					<span className="tx-summary-label">Money in</span>
					<Money value={moneyIn} currency={account.currency} signed colored />
				</div>
				<div>
					<span className="tx-summary-label">Money out</span>
					<Money value={moneyOut} currency={account.currency} colored />
				</div>
				<div>
					<span className="tx-summary-label">Net</span>
					<Money value={moneyIn + moneyOut} currency={account.currency} signed colored />
				</div>
				<label className="search">
					<Icon name="search" size={16} />
					<input
						type="search"
						placeholder="Search transactions"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
					/>
				</label>
			</div>

			{state.status === "loading" && (
				<div className="list-skeleton">
					{[0, 1, 2, 3, 4].map((i) => (
						<Skeleton key={i} height={36} />
					))}
				</div>
			)}
			{state.status === "error" && (
				<div className="card-body">
					<Alert>Couldn't load transactions: {state.error}</Alert>
				</div>
			)}
			{state.status === "loaded" && !filtered.length && (
				<EmptyState icon="search" title={all.length ? "No matching transactions" : "No transactions yet"}>
					{all.length ? "Try a different search or filter." : "Nothing in the last 90 days."}
				</EmptyState>
			)}
			<TransactionList transactions={filtered} />
		</Card>
	);
};

const BankProvider = () => {
	const { providerKey } = useParams();
	const { providers, bankData, fx, connectBank, reloadBank } = useFinanceData();
	const provider = providers?.find((p) => p.key === providerKey);
	const data = provider ? bankData[provider.key] : undefined;
	const [selectedId, setSelectedId] = useState<string | null>(null);

	const accounts = data?.status === "loaded" ? data.accounts : [];
	const selected = accounts.find((a) => a.id === selectedId) ?? accounts[0] ?? null;

	if (!providers) {
		return (
			<div className="page page-center">
				<Spinner size={28} />
			</div>
		);
	}
	if (!provider) return <Navigate to="/" replace />;

	const status = data?.status ?? "loading";
	const daysLeft = consentDaysLeft(data);
	const expiresAt = data?.status === "loaded" ? data.consentExpiresAt : null;

	const badge =
		status === "loaded" ? (
			daysLeft !== null && daysLeft <= CONSENT_WARNING_DAYS ? (
				<Badge tone="warning" dot>
					{daysLeft <= 0 ? "Access expired" : "Expiring soon"}
				</Badge>
			) : (
				<Badge tone="positive" dot>
					Connected
				</Badge>
			)
		) : status === "error" ? (
			<Badge tone="negative" dot>
				Error
			</Badge>
		) : status === "disconnected" ? (
			<Badge dot>Not connected</Badge>
		) : (
			<Badge dot>Syncing</Badge>
		);

	// Total in GBP; accounts in other currencies are converted where possible.
	const balances = accounts
		.filter((a) => a.current !== null)
		.map((a) => toGBP(a.kind === "card" ? -Math.abs(a.current ?? 0) : a.current ?? 0, a.currency, fx));
	const total = balances.reduce<number>((sum, value) => sum + (value ?? 0), 0);
	const partialTotal = balances.some((value) => value === null);

	return (
		<div className="page">
			<PageHeader
				leading={<Avatar name={provider.name} size={44} />}
				title={
					<span className="title-with-badge">
						{provider.name} {badge}
					</span>
				}
				subtitle={
					status === "loaded" ? (
						<>
							{accounts.length} account{accounts.length === 1 ? "" : "s"} · Total{" "}
							{accounts.some((a) => a.currency !== "GBP") && "≈ "}
							<Money value={total} />
							{partialTotal && " (excludes some currencies)"}
							{expiresAt && ` · Access until ${formatDate(expiresAt)}`}
						</>
					) : (
						"Connected securely through TrueLayer Open Banking"
					)
				}
				actions={
					status === "disconnected" ? null : (
						<>
							<Button icon="link" onClick={() => connectBank(provider.key)}>
								Reconnect
							</Button>
							<Button icon="refresh" onClick={() => reloadBank(provider, true)} loading={status === "loading"}>
								Refresh
							</Button>
						</>
					)
				}
			/>

			{daysLeft !== null && daysLeft <= CONSENT_WARNING_DAYS && (
				<Alert
					tone="warning"
					action={
						<Button size="sm" variant="primary" icon="link" onClick={() => connectBank(provider.key)}>
							Reconnect
						</Button>
					}
				>
					{daysLeft <= 0
						? `Your permission for Money Manager to read ${provider.name} has expired. Reconnect to keep it syncing.`
						: `Your permission for Money Manager to read ${provider.name} expires ${
								daysLeft === 1 ? "tomorrow" : `in ${daysLeft} days`
						  }. Reconnect to keep it syncing.`}
				</Alert>
			)}

			{status === "disconnected" && (
				<Card>
					<EmptyState
						icon="link"
						title={`Connect ${provider.name}`}
						action={
							<Button variant="primary" icon="link" onClick={() => connectBank(provider.key)}>
								Connect {provider.name}
							</Button>
						}
					>
						You'll be sent to {provider.name} to approve read-only access to your balances and
						transactions. Money Manager can't move money.
					</EmptyState>
				</Card>
			)}

			{status === "error" && data?.status === "error" && (
				<Alert>
					Couldn't load {provider.name}: {data.error}. Try refreshing, or reconnect if it keeps happening.
				</Alert>
			)}

			{status === "loading" && (
				<div className="account-cards">
					{[0, 1].map((i) => (
						<div key={i} className="account-card">
							<Skeleton width="40%" />
							<Skeleton width="70%" height={18} />
							<Skeleton width="50%" height={28} />
						</div>
					))}
				</div>
			)}

			{status === "loaded" && (
				<>
					{accounts.length ? (
						<div className="account-cards">
							{accounts.map((account) => (
								<AccountCard
									key={account.id}
									account={account}
									selected={selected?.id === account.id}
									onSelect={() => setSelectedId(account.id)}
								/>
							))}
						</div>
					) : (
						<Card>
							<EmptyState icon="bank" title="No accounts found">
								{provider.name} didn't return any accounts for this connection.
							</EmptyState>
						</Card>
					)}
					{selected && <TransactionsPanel key={selected.id} providerKey={provider.key} account={selected} />}
				</>
			)}
		</div>
	);
};

export default BankProvider;
