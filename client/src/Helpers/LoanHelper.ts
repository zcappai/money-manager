import { ManualAccount } from "../Types/FinanceTypes";

const parseDate = (iso: string) => {
	const [year, month, day] = iso.split("-").map(Number);
	return new Date(year, month - 1, day);
};

const daysInMonth = (year: number, month: number) =>
	new Date(year, month + 1, 0).getDate();

/** Number of monthly payment dates after `fromISO` and on or before `today`. */
export const paymentsSince = (
	fromISO: string,
	paymentDay: number,
	today: Date
) => {
	const from = parseDate(fromISO);
	let count = 0;
	for (let i = 0; i < 1200; i++) {
		const year = from.getFullYear();
		const month = from.getMonth() + i;
		const due = new Date(
			year,
			month,
			Math.min(paymentDay, daysInMonth(year, month))
		);
		if (due > today) break;
		if (due > from) count++;
	}
	return count;
};

/**
 * Rolls the last known balance forward by applying monthly interest and the
 * monthly payment for each payment date since the balance was recorded.
 * This is an estimate: lenders calculate interest daily and may differ.
 */
export const estimateBalance = (
	account: ManualAccount,
	today = new Date()
): number | null => {
	if (account.balance === null || !account.balanceDate) return account.balance;
	if (!account.monthlyPayment) return account.balance;

	const monthlyRate = (account.interestRate ?? 0) / 100 / 12;
	const paymentDay =
		account.paymentDay ?? parseDate(account.balanceDate).getDate();
	const payments = paymentsSince(account.balanceDate, paymentDay, today);

	let balance = account.balance;
	for (let i = 0; i < payments && balance > 0; i++) {
		balance = balance * (1 + monthlyRate) - account.monthlyPayment;
	}
	return Math.max(0, balance);
};

/** Months until the balance reaches zero, or null if it never will. */
export const monthsRemaining = (balance: number, account: ManualAccount) => {
	const payment = account.monthlyPayment;
	if (!payment || payment <= 0) return null;
	if (balance <= 0) return 0;

	const monthlyRate = (account.interestRate ?? 0) / 100 / 12;
	if (monthlyRate === 0) return Math.ceil(balance / payment);
	// Payment doesn't cover the interest (e.g. interest-only mortgage).
	if (payment <= balance * monthlyRate) return null;

	return Math.ceil(
		-Math.log(1 - (monthlyRate * balance) / payment) / Math.log(1 + monthlyRate)
	);
};

export const payoffDate = (months: number, today = new Date()) =>
	new Date(today.getFullYear(), today.getMonth() + months, 1);
