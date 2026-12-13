import { BankData } from "../Types/FinanceTypes";

/** Warn this many days before a bank's access lapses. */
export const CONSENT_WARNING_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days until consent expires (0 or less means expired), or null if unknown. */
export const consentDaysLeft = (data: BankData | undefined, now = new Date()) => {
	if (data?.status !== "loaded" || !data.consentExpiresAt) return null;
	const expires = new Date(data.consentExpiresAt).getTime();
	if (Number.isNaN(expires)) return null;
	return Math.ceil((expires - now.getTime()) / DAY_MS);
};

export const isConsentExpiring = (data: BankData | undefined) => {
	const days = consentDaysLeft(data);
	return days !== null && days <= CONSENT_WARNING_DAYS;
};

export const describeConsent = (days: number) =>
	days <= 0 ? "Access expired" : days === 1 ? "Expires tomorrow" : `Expires in ${days} days`;
