import React from "react";
import { Link } from "react-router";
import { useFinanceData } from "../Context/FinanceData";
import { consentDaysLeft, CONSENT_WARNING_DAYS, describeConsent } from "../Helpers/ConsentHelper";
import { estimateBalance } from "../Helpers/LoanHelper";
import { formatDate } from "../Helpers/FormatHelper";
import { Group, GROUP_ACCENTS, GROUP_ORDER, GROUPS, Summary } from "../Helpers/SummaryHelper";
import NetWorthChart from "./NetWorthChart";
import { Avatar, Badge, Button, Card, Icon, Money, PageHeader, Skeleton, StatCard } from "./UI";
import { IconName } from "./UI/Icon";
import "./Overview.css";

const GROUP_ICONS: Record<Group, IconName> = {
	cash: "bank",
	investments: "trending",
	cards: "card",
	loans: "home",
};

const greeting = () => {
	const hour = new Date().getHours();
	return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
};

/** Assets and liabilities drawn as two bars on the same scale. */
const BalanceSheet = ({ summary }: { summary: Summary }) => {
	const scale = Math.max(summary.assets, summary.liabilities, 1);
	const bar = (groups: Array<Group>, label: string) => (
		<div className="sheet-bar" role="img" aria-label={label}>
			{groups.map((group) => {
				const value = Math.abs(summary.totals[group]);
				return value > 0 ? (
					<span
						key={group}
						className="sheet-segment"
						style={{ width: `${(value / scale) * 100}%`, background: GROUPS[group].colour }}
						title={GROUPS[group].label}
					/>
				) : null;
			})}
		</div>
	);

	return (
		<div className="sheet">
			<div className="sheet-row">
				<div className="sheet-label">
					<span>Assets</span>
					<Money value={summary.assets} />
				</div>
				{bar(["cash", "investments"], "Assets: cash and investments")}
			</div>
			<div className="sheet-row">
				<div className="sheet-label">
					<span>Liabilities</span>
					<Money value={summary.liabilities} />
				</div>
				{bar(["cards", "loans"], "Liabilities: credit cards and loans")}
			</div>
			<div className="legend">
				{GROUP_ORDER.map((group) => (
					<span key={group} className="legend-item">
						<span className="legend-swatch" style={{ background: GROUPS[group].colour }} />
						{GROUPS[group].label}
					</span>
				))}
			</div>
		</div>
	);
};

type ConnectionStatus = "connected" | "expiring" | "disconnected" | "error" | "loading" | "manual" | "setup";

type Connection = {
	key: string;
	name: string;
	href: string;
	status: ConnectionStatus;
	label?: string;
	detail?: string;
};

const CONNECTION_BADGES: Record<
	ConnectionStatus,
	{ tone: "positive" | "neutral" | "negative" | "warning" | "accent"; label: string }
> = {
	connected: { tone: "positive", label: "Connected" },
	expiring: { tone: "warning", label: "Expiring" },
	disconnected: { tone: "neutral", label: "Not connected" },
	error: { tone: "negative", label: "Error" },
	loading: { tone: "neutral", label: "Syncing" },
	manual: { tone: "accent", label: "Manual" },
	setup: { tone: "warning", label: "Needs details" },
};

const Overview = () => {
	const { providers, bankData, trading212, manualAccounts, savingsAccounts, summary, loading, fx, fxFailed, history, refreshAll } =
		useFinanceData();

	const connections: Array<Connection> = [
		...(providers ?? []).map((provider): Connection => {
			const data = bankData[provider.key];
			const days = consentDaysLeft(data);
			const expiring = days !== null && days <= CONSENT_WARNING_DAYS;
			return {
				key: provider.key,
				name: provider.name,
				href: `/banks/${provider.key}`,
				status:
					!data || data.status === "loading"
						? "loading"
						: data.status === "loaded"
						? expiring
							? "expiring"
							: "connected"
						: data.status,
				label: expiring && days !== null ? describeConsent(days) : undefined,
				detail:
					data?.status === "loaded"
						? `${data.accounts.length} account${data.accounts.length === 1 ? "" : "s"}`
						: undefined,
			};
		}),
		{
			key: "t212",
			name: "Trading 212",
			href: "/investments",
			status:
				trading212.status === "loading"
					? "loading"
					: trading212.status === "error" ||
					  (trading212.status === "loaded" && trading212.portfolios.some((p) => "error" in p))
					? "error"
					: trading212.portfolios.length
					? "connected"
					: "disconnected",
		},
		...(savingsAccounts ?? []).map(
			(account): Connection => ({
				key: `savings-${account.id}`,
				name: account.provider || account.name,
				href: "/savings",
				status: account.balance === null ? "setup" : "manual",
				detail: account.name,
			})
		),
		...(manualAccounts ?? []).map(
			(account): Connection => ({
				key: account.id,
				name: account.lender || account.name,
				href: "/loans",
				status: estimateBalance(account) === null ? "setup" : "manual",
				detail: account.name,
			})
		),
	];

	const rowsByGroup = (group: Group) => summary.rows.filter((row) => row.group === group);

	return (
		<div className="page">
			<PageHeader
				title={greeting()}
				subtitle="Here's where your money stands today."
				actions={
					<Button icon="refresh" onClick={() => refreshAll(true)} loading={loading}>
						Refresh
					</Button>
				}
			/>

			<div className="overview-hero">
				<div className="card networth">
					<div className="networth-label">Net worth</div>
					<div className="networth-value">
						{/* Avoid showing a misleading partial total while sources load. */}
						{loading ? <Skeleton width={220} height={40} /> : <Money value={summary.netWorth} />}
					</div>
					<BalanceSheet summary={summary} />
					{!loading && summary.hasForeignCurrency && fx && (
						<p className="networth-note">
							Other currencies converted to GBP at ECB rates from {formatDate(fx.date)}.
						</p>
					)}
					{!loading && summary.hasUnconvertible && (
						<p className="networth-note">
							{fxFailed ? "Exchange rates are unavailable, so" : "Some"} balances in other currencies aren't
							included in the totals.
						</p>
					)}
				</div>

				<div className="overview-stats">
					{GROUP_ORDER.map((group) => {
						const count = rowsByGroup(group).length;
						return (
							<StatCard
								key={group}
								label={GROUPS[group].label}
								icon={GROUP_ICONS[group]}
								accent={GROUP_ACCENTS[group]}
								loading={loading && !count}
								value={<Money value={Math.abs(summary.totals[group])} />}
								footnote={count ? `${count} account${count === 1 ? "" : "s"}` : "No accounts yet"}
							/>
						);
					})}
				</div>
			</div>

			{history && <NetWorthChart history={history} />}

			<div className="overview-columns">
				<Card title="Accounts" subtitle="Balances across every institution" flush>
					{!summary.rows.length && loading && (
						<div className="list-skeleton">
							{[0, 1, 2, 3].map((i) => (
								<Skeleton key={i} height={40} />
							))}
						</div>
					)}
					{GROUP_ORDER.map((group) => {
						const rows = rowsByGroup(group);
						if (!rows.length) return null;
						return (
							<div key={group} className="account-group">
								<div className="account-group-header">
									<span className="legend-swatch" style={{ background: GROUPS[group].colour }} />
									<span>{GROUPS[group].label}</span>
									<Money value={summary.totals[group]} className="account-group-total" />
								</div>
								{rows.map((row) => (
									<Link key={row.id} to={row.href} className="account-row">
										<Avatar name={row.institution} />
										<div className="account-row-text">
											<span className="account-row-name">{row.name}</span>
											<span className="account-row-detail">{row.detail}</span>
										</div>
										{row.value === null ? (
											<span className="text-subtle account-row-missing">Add balance</span>
										) : (
											<div className="account-row-amounts">
												<Money
													value={row.value}
													currency={row.currency}
													colored={row.value < 0}
													className="account-row-value"
												/>
												{row.currency !== "GBP" &&
													(row.gbpValue !== null ? (
														<span className="account-row-converted">
															≈ <Money value={row.gbpValue} />
														</span>
													) : (
														<span className="account-row-converted">Not in totals</span>
													))}
											</div>
										)}
										<Icon name="chevronRight" size={16} className="account-row-chevron" />
									</Link>
								))}
							</div>
						);
					})}
				</Card>

				<Card title="Connections" subtitle="Sync status for each provider" flush>
					<ul className="connections">
						{connections.map((connection) => (
							<li key={connection.key}>
								<Link to={connection.href} className="connection">
									<Avatar name={connection.name} size={28} />
									<div className="connection-text">
										<span>{connection.name}</span>
										{connection.detail && <span className="text-subtle">{connection.detail}</span>}
									</div>
									<Badge tone={CONNECTION_BADGES[connection.status].tone} dot>
										{connection.label ?? CONNECTION_BADGES[connection.status].label}
									</Badge>
								</Link>
							</li>
						))}
					</ul>
				</Card>
			</div>
		</div>
	);
};

export default Overview;
