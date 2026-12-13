import React, { useMemo } from "react";
import { classNames, dayLabel, formatTime, localDayKey, titleCase } from "../Helpers/FormatHelper";
import { categoryOf } from "../Helpers/SpendingHelper";
import { Transaction } from "../Types/FinanceTypes";
import { Avatar, Icon, Money } from "./UI";

export type ListTransaction = Transaction & {
	/** Shown when listing transactions from several accounts. */
	institution?: string;
	accountName?: string;
	/** Dimmed, e.g. transfers between your own accounts. */
	muted?: boolean;
};

type Props = {
	transactions: Array<ListTransaction>;
	/** Show which institution/account each transaction came from. */
	showSource?: boolean;
	/** Limit how many rows render, for long combined lists. */
	limit?: number;
};

const TransactionList = ({ transactions, showSource, limit }: Props) => {
	const groups = useMemo(() => {
		const byDay = new Map<string, Array<ListTransaction>>();
		(limit ? transactions.slice(0, limit) : transactions).forEach((t) => {
			const key = localDayKey(t.timestamp);
			byDay.set(key, [...(byDay.get(key) ?? []), t]);
		});
		return Array.from(byDay.entries());
	}, [transactions, limit]);

	return (
		<>
			{groups.map(([day, dayTransactions]) => {
				// Day totals only make sense when every amount shares a currency.
				const currencies = new Set(dayTransactions.map((t) => t.currency));
				return (
					<div key={day} className="tx-day">
						<div className="tx-day-header">
							<span>{dayLabel(day)}</span>
							{currencies.size === 1 && (
								<Money
									value={dayTransactions.filter((t) => !t.muted).reduce((sum, t) => sum + t.amount, 0)}
									currency={dayTransactions[0].currency}
									signed
								/>
							)}
						</div>
						{dayTransactions.map((t) => (
							<div key={`${t.institution ?? ""}-${t.id}`} className={classNames("tx-row", t.muted && "tx-muted")}>
								{showSource && t.institution ? (
									<Avatar name={t.institution} size={32} />
								) : (
									<span className={classNames("tx-icon", t.amount > 0 ? "tx-in" : "tx-out")}>
										<Icon name={t.amount > 0 ? "arrowIn" : "arrowOut"} size={15} />
									</span>
								)}
								<div className="tx-text">
									<span className="tx-title">{t.merchant || titleCase(t.description)}</span>
									<span className="tx-meta">
										{formatTime(t.timestamp)}
										{showSource && t.accountName
											? ` · ${t.institution} ${t.accountName}`
											: t.merchant && t.description && ` · ${t.description}`}
									</span>
								</div>
								<span className="tx-category">{t.muted ? "Between accounts" : categoryOf(t)}</span>
								<Money
									value={t.amount}
									currency={t.currency}
									signed
									className={classNames("tx-amount", t.amount > 0 && "text-positive")}
								/>
							</div>
						))}
					</div>
				);
			})}
		</>
	);
};

export default TransactionList;
