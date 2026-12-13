import React, { FormEvent, useState } from "react";
import { useFinanceData } from "../Context/FinanceData";
import { formatDate, formatMonthYear, formatPercent } from "../Helpers/FormatHelper";
import { estimateBalance, monthsRemaining, payoffDate } from "../Helpers/LoanHelper";
import { ManualAccount } from "../Types/FinanceTypes";
import {
	Alert,
	Avatar,
	Badge,
	Button,
	Card,
	EmptyState,
	Money,
	PageHeader,
	ProgressBar,
	Spinner,
	StatCard,
} from "./UI";
import "./Loans.css";

type NumericField = "originalAmount" | "balance" | "interestRate" | "monthlyPayment" | "paymentDay";

/** Form values are kept as strings so partially typed numbers ("12.") survive. */
type FormValues = Omit<ManualAccount, NumericField | "balanceDate"> &
	Record<NumericField, string> & { balanceDate: string };

const toForm = (account: ManualAccount): FormValues => ({
	...account,
	originalAmount: account.originalAmount?.toString() ?? "",
	balance: account.balance?.toString() ?? "",
	interestRate: account.interestRate?.toString() ?? "",
	monthlyPayment: account.monthlyPayment?.toString() ?? "",
	paymentDay: account.paymentDay?.toString() ?? "",
	balanceDate: account.balanceDate ?? "",
});

const fromForm = (values: FormValues): ManualAccount => {
	const num = (value: string) => (value.trim() === "" || !Number.isFinite(Number(value)) ? null : Number(value));
	return {
		...values,
		originalAmount: num(values.originalAmount),
		balance: num(values.balance),
		interestRate: num(values.interestRate),
		monthlyPayment: num(values.monthlyPayment),
		paymentDay: num(values.paymentDay),
		balanceDate: values.balanceDate || null,
	};
};

const newAccount = (): ManualAccount => ({
	id: `loan-${Date.now()}`,
	name: "",
	lender: "",
	kind: "loan",
	originalAmount: null,
	balance: null,
	balanceDate: null,
	interestRate: null,
	monthlyPayment: null,
	paymentDay: null,
	notes: "",
});

type Projection = {
	estimate: number | null;
	months: number | null;
	payoff: Date | null;
	progress: number | null;
};

const project = (account: ManualAccount): Projection => {
	const estimate = estimateBalance(account);
	const months = estimate === null ? null : monthsRemaining(estimate, account);
	return {
		estimate,
		months,
		payoff: months === null ? null : payoffDate(months),
		progress:
			estimate !== null && account.originalAmount
				? Math.min(1, Math.max(0, 1 - estimate / account.originalAmount))
				: null,
	};
};

const LoanForm = ({
	initial,
	onCancel,
	onSave,
}: {
	initial: ManualAccount;
	onCancel: () => void;
	onSave: (account: ManualAccount) => Promise<void>;
}) => {
	const [values, setValues] = useState<FormValues>(() => toForm(initial));
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const set = <K extends keyof FormValues>(key: K, value: FormValues[K]) =>
		setValues((current) => ({ ...current, [key]: value }));

	const submit = (event: FormEvent) => {
		event.preventDefault();
		setSaving(true);
		setError(null);
		onSave(fromForm(values))
			.catch((err) => setError(err.message))
			.finally(() => setSaving(false));
	};

	const preview = project(fromForm(values));

	const input = (key: NumericField, label: string, props: { prefix?: string; suffix?: string; step?: string; hint?: string; min?: number; max?: number } = {}) => (
		<label className="field">
			<span className="field-label">{label}</span>
			<span className="input-affix">
				{props.prefix && <span className="affix">{props.prefix}</span>}
				<input
					className="input"
					type="number"
					inputMode="decimal"
					step={props.step ?? "0.01"}
					min={props.min ?? 0}
					max={props.max}
					value={values[key]}
					onChange={(e) => set(key, e.target.value)}
				/>
				{props.suffix && <span className="affix">{props.suffix}</span>}
			</span>
			{props.hint && <span className="field-hint">{props.hint}</span>}
		</label>
	);

	return (
		<form className="loan-form" onSubmit={submit}>
			<div className="form-grid">
				<label className="field">
					<span className="field-label">Lender</span>
					<input className="input" required value={values.lender} onChange={(e) => set("lender", e.target.value)} placeholder="e.g. Halifax" />
				</label>
				<label className="field">
					<span className="field-label">Name</span>
					<input className="input" required value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Car finance" />
				</label>
				<label className="field">
					<span className="field-label">Type</span>
					<select className="input" value={values.kind} onChange={(e) => set("kind", e.target.value as ManualAccount["kind"])}>
						<option value="mortgage">Mortgage</option>
						<option value="loan">Loan</option>
					</select>
				</label>
				{input("originalAmount", "Amount borrowed", { prefix: "£", hint: "Optional, used for progress" })}
				{input("balance", "Balance on statement", { prefix: "£" })}
				<label className="field">
					<span className="field-label">Statement date</span>
					<input className="input" type="date" value={values.balanceDate} onChange={(e) => set("balanceDate", e.target.value)} />
				</label>
				{input("interestRate", "Interest rate", { suffix: "%", hint: "APR or your current mortgage rate" })}
				{input("monthlyPayment", "Monthly payment", { prefix: "£" })}
				{input("paymentDay", "Payment day", { step: "1", min: 1, max: 31, hint: "Day of the month, 1–31" })}
			</div>
			<label className="field">
				<span className="field-label">Notes</span>
				<textarea className="input" rows={2} value={values.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Fixed rate ends, account number, etc." />
			</label>

			{error && <Alert>Couldn't save: {error}</Alert>}

			<div className="loan-form-footer">
				<span className="text-muted">
					Estimated balance today: <Money value={preview.estimate} />
				</span>
				<div className="loan-form-actions">
					<Button variant="ghost" onClick={onCancel} disabled={saving}>
						Cancel
					</Button>
					<Button variant="primary" type="submit" loading={saving} icon="check">
						Save
					</Button>
				</div>
			</div>
		</form>
	);
};

const LoanCard = ({
	account,
	editing,
	onEdit,
	onCancel,
	onSave,
	onDelete,
}: {
	account: ManualAccount;
	editing: boolean;
	onEdit: () => void;
	onCancel: () => void;
	onSave: (account: ManualAccount) => Promise<void>;
	onDelete: () => void;
}) => {
	const { estimate, months, payoff, progress } = project(account);
	const needsDetails = estimate === null;

	return (
		<article className="card loan">
			<header className="loan-header">
				<Avatar name={account.lender || "Loan"} size={40} />
				<div className="loan-title">
					<h3>{account.lender || "New loan"}</h3>
					<span className="text-muted">{account.name || "Add the loan details below"}</span>
				</div>
				<Badge tone={account.kind === "mortgage" ? "accent" : "neutral"}>
					{account.kind === "mortgage" ? "Mortgage" : "Loan"}
				</Badge>
				{!editing && (
					<div className="loan-actions">
						<Button size="sm" variant="ghost" icon="edit" onClick={onEdit} aria-label="Edit" title="Edit" />
						<Button size="sm" variant="ghost" icon="trash" onClick={onDelete} aria-label="Delete" title="Delete" />
					</div>
				)}
			</header>

			{editing ? (
				<LoanForm initial={account} onCancel={onCancel} onSave={onSave} />
			) : needsDetails ? (
				<div className="loan-empty">
					<p className="text-muted">Add the balance from your latest statement to include this in your net worth.</p>
					<Button variant="primary" size="sm" icon="edit" onClick={onEdit}>
						Add details
					</Button>
				</div>
			) : (
				<>
					<div className="loan-balance">
						<span className="loan-balance-label">Estimated balance</span>
						<Money value={estimate} className="loan-balance-value" />
					</div>

					{progress !== null && (
						<div className="loan-progress">
							<ProgressBar value={progress} tone="positive" />
							<div className="loan-progress-meta">
								<span>{formatPercent(progress)} repaid</span>
								<span>
									of <Money value={account.originalAmount} />
								</span>
							</div>
						</div>
					)}

					<dl className="loan-facts">
						<div>
							<dt>Monthly payment</dt>
							<dd>
								<Money value={account.monthlyPayment} />
								{account.paymentDay && <span className="text-subtle"> · day {account.paymentDay}</span>}
							</dd>
						</div>
						<div>
							<dt>Interest rate</dt>
							<dd>{account.interestRate === null ? "—" : `${account.interestRate}%`}</dd>
						</div>
						<div>
							<dt>Paid off</dt>
							<dd>
								{months === 0
									? "Paid off"
									: payoff
									? formatMonthYear(payoff)
									: account.monthlyPayment
									? "Interest only"
									: "—"}
								{months !== null && months > 0 && <span className="text-subtle"> · {months} payments</span>}
							</dd>
						</div>
						<div>
							<dt>Last statement</dt>
							<dd>
								<Money value={account.balance} />
								<span className="text-subtle"> · {formatDate(account.balanceDate)}</span>
							</dd>
						</div>
					</dl>
					{account.notes && <p className="loan-notes">{account.notes}</p>}
				</>
			)}
		</article>
	);
};

const Loans = () => {
	const { manualAccounts, saveManualAccounts } = useFinanceData();
	const [editingId, setEditingId] = useState<string | null>(null);
	const [draft, setDraft] = useState<ManualAccount | null>(null);
	const [error, setError] = useState<string | null>(null);

	if (!manualAccounts) {
		return (
			<div className="page page-center">
				<Spinner size={28} />
			</div>
		);
	}

	const projections = manualAccounts.map(project);
	const totalOwed = projections.reduce((sum, p) => sum + (p.estimate ?? 0), 0);
	const totalMonthly = manualAccounts.reduce((sum, a) => sum + (a.monthlyPayment ?? 0), 0);
	const withBalance = projections.filter((p) => p.estimate !== null && p.estimate > 0);
	const debtFree =
		withBalance.length && withBalance.every((p) => p.payoff)
			? new Date(Math.max(...withBalance.map((p) => (p.payoff as Date).getTime())))
			: null;

	const save = async (account: ManualAccount) => {
		const exists = manualAccounts.some((a) => a.id === account.id);
		await saveManualAccounts(
			exists ? manualAccounts.map((a) => (a.id === account.id ? account : a)) : [...manualAccounts, account]
		);
		setEditingId(null);
		setDraft(null);
	};

	const remove = (account: ManualAccount) => {
		if (!window.confirm(`Delete ${account.lender} ${account.name}?`)) return;
		saveManualAccounts(manualAccounts.filter((a) => a.id !== account.id)).catch((err) => setError(err.message));
	};

	const startAdd = () => {
		const account = newAccount();
		setDraft(account);
		setEditingId(account.id);
	};

	const list = draft ? [...manualAccounts, draft] : manualAccounts;

	return (
		<div className="page">
			<PageHeader
				title="Mortgage & loans"
				subtitle="Entered manually because lenders don't share loan data through Open Banking."
				actions={
					<Button variant="primary" icon="plus" onClick={startAdd} disabled={Boolean(draft)}>
						Add loan
					</Button>
				}
			/>

			{error && <Alert>{error}</Alert>}

			<div className="stat-grid">
				<StatCard label="Total owed" icon="home" accent="#e0457b" value={<Money value={totalOwed} />} footnote="Estimated today" />
				<StatCard label="Monthly payments" icon="wallet" accent="#4f46e5" value={<Money value={totalMonthly} />} footnote={`Across ${manualAccounts.length} loans`} />
				<StatCard
					label="Debt-free"
					icon="check"
					accent="#059669"
					value={debtFree ? formatMonthYear(debtFree) : "—"}
					footnote={debtFree ? "If you keep paying the same amount" : "Add payment details to project"}
				/>
			</div>

			{list.length ? (
				<div className="loan-list">
					{list.map((account) => (
						<LoanCard
							key={account.id}
							account={account}
							editing={editingId === account.id}
							onEdit={() => setEditingId(account.id)}
							onCancel={() => {
								setEditingId(null);
								setDraft(null);
							}}
							onSave={save}
							onDelete={() => remove(account)}
						/>
					))}
				</div>
			) : (
				<Card>
					<EmptyState icon="home" title="No loans yet" action={<Button variant="primary" icon="plus" onClick={startAdd}>Add loan</Button>}>
						Add your mortgage and any loans to include them in your net worth.
					</EmptyState>
				</Card>
			)}

			<p className="footnote">
				Balances are estimated by applying monthly interest and your payments since the statement date. Lenders
				calculate interest daily, so update the balance from a statement now and then.
			</p>
		</div>
	);
};

export default Loans;
