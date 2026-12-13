import React from "react";
import { useFinanceData } from "../Context/FinanceData";
import { classNames, formatPercent } from "../Helpers/FormatHelper";
import { Portfolio } from "../Types/FinanceTypes";
import { Alert, Avatar, Badge, Button, Card, EmptyState, Money, PageHeader, Skeleton, StatCard } from "./UI";
import "./Trading212.css";

/** "AAPL_US_EQ" -> "AAPL", "VUSAl_EQ" -> "VUSA" */
const shortTicker = (ticker: string) => ticker.split("_")[0].replace(/[a-z]+$/, "");

const PortfolioView = ({ portfolio }: { portfolio: Portfolio }) => {
	const totalHoldings = portfolio.positions.reduce((sum, p) => sum + p.value, 0);
	const returnPct = portfolio.invested ? portfolio.unrealizedProfitLoss / portfolio.invested : null;

	return (
		<section className="portfolio">
			<h2 className="section-title">{portfolio.name}</h2>
			<div className="stat-grid">
				<StatCard
					label="Account value"
					icon="wallet"
					accent="#4f46e5"
					value={<Money value={portfolio.totalValue} currency={portfolio.currency} />}
				/>
				<StatCard
					label="Invested"
					icon="trending"
					accent="#8b5cf6"
					value={<Money value={portfolio.invested} currency={portfolio.currency} />}
					footnote={`${portfolio.positions.length} holdings`}
				/>
				<StatCard
					label="Cash"
					icon="bank"
					accent="#0ea5e9"
					value={<Money value={portfolio.cash} currency={portfolio.currency} />}
					footnote="Uninvested"
				/>
				<StatCard
					label="Unrealised return"
					icon="trending"
					accent={portfolio.unrealizedProfitLoss < 0 ? "#dc2626" : "#059669"}
					value={<Money value={portfolio.unrealizedProfitLoss} currency={portfolio.currency} signed colored />}
					footnote={
						<span className={portfolio.unrealizedProfitLoss < 0 ? "text-negative" : "text-positive"}>
							{formatPercent(returnPct, true)}
						</span>
					}
				/>
			</div>

			<Card title="Holdings" subtitle="Sorted by value" flush>
				{portfolio.positions.length ? (
					<div className="table-wrap">
						<table className="table">
							<thead>
								<tr>
									<th>Instrument</th>
									<th className="num hide-sm">Shares</th>
									<th className="num hide-sm">Avg price</th>
									<th className="num hide-sm">Price</th>
									<th className="num">Value</th>
									<th className="num">Return</th>
									<th className="hide-md">Allocation</th>
								</tr>
							</thead>
							<tbody>
								{portfolio.positions.map((p) => {
									const pct = p.cost ? p.profitLoss / p.cost : null;
									const allocation = totalHoldings ? p.value / totalHoldings : 0;
									return (
										<tr key={p.ticker}>
											<td>
												<div className="instrument">
													<Avatar name={p.name} label={shortTicker(p.ticker).slice(0, 4)} size={38} />
													<div>
														<div className="instrument-name">{p.name}</div>
														<div className="instrument-ticker">{shortTicker(p.ticker)}</div>
													</div>
												</div>
											</td>
											<td className="num hide-sm">{p.quantity.toLocaleString("en-GB", { maximumFractionDigits: 4 })}</td>
											<td className="num hide-sm">
												<Money value={p.averagePrice} currency={p.instrumentCurrency || portfolio.currency} />
											</td>
											<td className="num hide-sm">
												<Money value={p.currentPrice} currency={p.instrumentCurrency || portfolio.currency} />
											</td>
											<td className="num strong">
												<Money value={p.value} currency={portfolio.currency} />
											</td>
											<td className="num">
												<div className={classNames("return", p.profitLoss < 0 ? "text-negative" : "text-positive")}>
													<Money value={p.profitLoss} currency={portfolio.currency} signed />
													<span className="return-pct">{formatPercent(pct, true)}</span>
												</div>
											</td>
											<td className="hide-md">
												<div className="allocation">
													<div className="allocation-bar">
														<span style={{ width: `${allocation * 100}%` }} />
													</div>
													<span>{formatPercent(allocation)}</span>
												</div>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				) : (
					<EmptyState icon="trending" title="No holdings">
						This account only holds cash at the moment.
					</EmptyState>
				)}
			</Card>
		</section>
	);
};

const Trading212 = () => {
	const { trading212, refreshAll } = useFinanceData();

	return (
		<div className="page">
			<PageHeader
				leading={<Avatar name="Trading 212" label="T" size={44} />}
				title={
					<span className="title-with-badge">
						Trading 212
						{trading212.status === "loaded" && trading212.portfolios.length > 0 && (
							<Badge tone="positive" dot>
								Connected
							</Badge>
						)}
					</span>
				}
				subtitle="Investments and cash held with Trading 212"
				actions={
					<Button icon="refresh" onClick={() => refreshAll(true)} loading={trading212.status === "loading"}>
						Refresh
					</Button>
				}
			/>

			{trading212.status === "loading" && (
				<>
					<div className="stat-grid">
						{["Account value", "Invested", "Cash", "Unrealised return"].map((label) => (
							<StatCard key={label} label={label} loading value={null} />
						))}
					</div>
					<Skeleton height={240} />
				</>
			)}

			{trading212.status === "error" && <Alert>Couldn't load Trading 212: {trading212.error}</Alert>}

			{trading212.status === "loaded" && !trading212.portfolios.length && (
				<Card>
					<EmptyState icon="key" title="Connect Trading 212">
						<ol className="setup-steps">
							<li>
								In the Trading 212 app, open <b>Settings › API</b> and generate a key with the{" "}
								<b>Account data</b> and <b>Portfolio</b> permissions.
							</li>
							<li>
								Add it to <code>.env</code> as <code>TRADING212_INVEST_API_KEY</code> and{" "}
								<code>TRADING212_INVEST_API_SECRET</code>. Use the <code>ISA</code> versions for a
								Stocks ISA.
							</li>
							<li>Restart the server, then refresh this page.</li>
						</ol>
					</EmptyState>
				</Card>
			)}

			{trading212.status === "loaded" &&
				trading212.portfolios.map((portfolio) =>
					"error" in portfolio ? (
						<Alert key={portfolio.key}>
							{portfolio.name}: {portfolio.error}
						</Alert>
					) : (
						<PortfolioView key={portfolio.key} portfolio={portfolio} />
					)
				)}
		</div>
	);
};

export default Trading212;
