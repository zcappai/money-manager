import React, { FormEvent, useState } from "react";
import { useFinanceData } from "../Context/FinanceData";
import { formatDate } from "../Helpers/FormatHelper";
import { SavingsAccount } from "../Types/FinanceTypes";
import { Alert, Avatar, Badge, Button, Card, EmptyState, Money, PageHeader, Spinner, StatCard } from "./UI";
import "./Loans.css";

/** Form values are kept as strings so partially typed numbers ("12.") survive. */
type FormValues = Omit<SavingsAccount, "balance" | "interestRate" | "balanceDate"> & {
	balance: string;
	interestRate: string;
	balanceDate: string;
};

const today = () => new Date().toISOString().slice(0, 10);

const toForm = (account: SavingsAccount): FormValues => ({
	...account,
	balance: account.balance?.toString() ?? "",
	interestRate: account.interestRate?.toString() ?? "",
	balanceDate: account.balanceDate ?? today(),
});

const fromForm = (values: FormValues): SavingsAccount => {
	const num = (value: string) => (value.trim() === "" || !Number.isFinite(Number(value)) ? null : Number(value));
	return {
		...values,
		balance: num(values.balance),
		interestRate: num(values.interestRate),
		balanceDate: values.balanceDate || null,
	};
};

const newAccount = (): SavingsAccount => ({
	id: `savings-${Date.now()}`,
	name: "",
	provider: "",
	balance: null,
	balanceDate: null,
	interestRate: null,
	notes: "",
});

const SavingsForm = ({
	initial,
	onCancel,
	onSave,
}: {
	initial: SavingsAccount;
	onCancel: () => void;
	onSave: (account: SavingsAccount) => Promise<void>;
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

	return (
		<form className="loan-form" onSubmit={submit}>
			<div className="form-grid">
				<label className="field">
					<span className="field-label">Provider</span>
					<input className="input" required value={values.provider} onChange={(e) => set("provider", e.target.value)} placeholder="e.g. Trading 212" />
				</label>
				<label className="field">
					<span className="field-label">Name</span>
					<input className="input" required value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Cash ISA" />
				</label>
				<label className="field">
					<span className="field-label">Balance</span>
					<span className="input-affix">
						<span className="affix">£</span>
						<input
							className="input"
							type="number"
							inputMode="decimal"
							step="0.01"
							min={0}
							value={values.balance}
							onChange={(e) => set("balance", e.target.value)}
						/>
					</span>
				</label>
				<label className="field">
					<span className="field-label">Balance date</span>
					<input className="input" type="date" value={values.balanceDate} onChange={(e) => set("balanceDate", e.target.value)} />
				</label>
				<label className="field">
					<span className="field-label">Interest rate</span>
					<span className="input-affix">
						<input
							className="input"
							type="number"
							inputMode="decimal"
							step="0.01"
							min={0}
							value={values.interestRate}
							onChange={(e) => set("interestRate", e.target.value)}
						/>
						<span className="affix">%</span>
					</span>
					<span className="field-hint">Optional, AER</span>
				</label>
			</div>
			<label className="field">
				<span className="field-label">Notes</span>
				<textarea className="input" rows={2} value={values.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Rate ends, ISA allowance used, etc." />
			</label>

			{error && <Alert>Couldn't save: {error}</Alert>}

			<div className="loan-form-footer">
				<span />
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

const SavingsCard = ({
	account,
	editing,
	onEdit,
	onCancel,
	onSave,
	onDelete,
}: {
	account: SavingsAccount;
	editing: boolean;
	onEdit: () => void;
	onCancel: () => void;
	onSave: (account: SavingsAccount) => Promise<void>;
	onDelete: () => void;
}) => (
	<article className="card loan">
		<header className="loan-header">
			<Avatar name={account.provider || "Savings"} size={40} />
			<div className="loan-title">
				<h3>{account.provider || "New savings account"}</h3>
				<span className="text-muted">{account.name || "Add the account details below"}</span>
			</div>
			<Badge tone="positive">Savings</Badge>
			{!editing && (
				<div className="loan-actions">
					<Button size="sm" variant="ghost" icon="edit" onClick={onEdit} aria-label="Edit" title="Edit" />
					<Button size="sm" variant="ghost" icon="trash" onClick={onDelete} aria-label="Delete" title="Delete" />
				</div>
			)}
		</header>

		{editing ? (
			<SavingsForm initial={account} onCancel={onCancel} onSave={onSave} />
		) : account.balance === null ? (
			<div className="loan-empty">
				<p className="text-muted">Add the current balance to include this in your net worth.</p>
				<Button variant="primary" size="sm" icon="edit" onClick={onEdit}>
					Add balance
				</Button>
			</div>
		) : (
			<>
				<div className="loan-balance">
					<span className="loan-balance-label">Balance</span>
					<Money value={account.balance} className="loan-balance-value" />
				</div>
				<dl className="loan-facts">
					<div>
						<dt>Interest rate</dt>
						<dd>{account.interestRate === null ? "—" : `${account.interestRate}% AER`}</dd>
					</div>
					<div>
						<dt>Last updated</dt>
						<dd>{formatDate(account.balanceDate)}</dd>
					</div>
				</dl>
				{account.notes && <p className="loan-notes">{account.notes}</p>}
			</>
		)}
	</article>
);

const Savings = () => {
	const { savingsAccounts, saveSavingsAccounts } = useFinanceData();
	const [editingId, setEditingId] = useState<string | null>(null);
	const [draft, setDraft] = useState<SavingsAccount | null>(null);
	const [error, setError] = useState<string | null>(null);

	if (!savingsAccounts) {
		return (
			<div className="page page-center">
				<Spinner size={28} />
			</div>
		);
	}

	const total = savingsAccounts.reduce((sum, a) => sum + (a.balance ?? 0), 0);

	const save = async (account: SavingsAccount) => {
		const exists = savingsAccounts.some((a) => a.id === account.id);
		await saveSavingsAccounts(
			exists ? savingsAccounts.map((a) => (a.id === account.id ? account : a)) : [...savingsAccounts, account]
		);
		setEditingId(null);
		setDraft(null);
	};

	const remove = (account: SavingsAccount) => {
		if (!window.confirm(`Delete ${account.provider} ${account.name}?`)) return;
		saveSavingsAccounts(savingsAccounts.filter((a) => a.id !== account.id)).catch((err) => setError(err.message));
	};

	const startAdd = () => {
		const account = newAccount();
		setDraft(account);
		setEditingId(account.id);
	};

	const list = draft ? [...savingsAccounts, draft] : savingsAccounts;

	return (
		<div className="page">
			<PageHeader
				title="Savings"
				subtitle="Savings accounts that can't be connected automatically, entered by hand."
				actions={
					<Button variant="primary" icon="plus" onClick={startAdd} disabled={Boolean(draft)}>
						Add savings account
					</Button>
				}
			/>

			{error && <Alert>{error}</Alert>}

			<div className="stat-grid">
				<StatCard
					label="Total savings"
					icon="wallet"
					accent="#0ea5e9"
					value={<Money value={total} />}
					footnote={`Across ${savingsAccounts.length} account${savingsAccounts.length === 1 ? "" : "s"}, counted as cash`}
				/>
			</div>

			{list.length ? (
				<div className="loan-list">
					{list.map((account) => (
						<SavingsCard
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
					<EmptyState
						icon="wallet"
						title="No savings accounts yet"
						action={
							<Button variant="primary" icon="plus" onClick={startAdd}>
								Add savings account
							</Button>
						}
					>
						Add accounts like a Cash ISA to include them in your net worth.
					</EmptyState>
				</Card>
			)}

			<p className="footnote">
				These balances don't update by themselves. Check your provider's app now and then and update them here.
			</p>
		</div>
	);
};

export default Savings;
