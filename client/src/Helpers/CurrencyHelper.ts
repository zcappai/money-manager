import { FxRates } from "../Types/FinanceTypes";

/** Converts an amount to GBP, or null if there's no rate for its currency. */
export const toGBP = (amount: number, currency: string, fx: FxRates | null): number | null => {
	if (currency === "GBP") return amount;
	const rate = fx?.rates[currency];
	return rate ? amount / rate : null;
};
