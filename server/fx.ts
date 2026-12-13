import axios from "axios";

/** Daily ECB reference rates via Frankfurter (no API key, no personal data sent). */
const FX_URL = "https://api.frankfurter.dev/v1/latest?base=GBP";
const CACHE_MS = 6 * 60 * 60_000;

export type FxRates = {
	base: "GBP";
	date: string;
	/** Units of each currency per £1. */
	rates: Record<string, number>;
};

let cached: { at: number; value: FxRates } | null = null;

export const getFxRates = async (): Promise<FxRates> => {
	if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
	const { data } = await axios.get<{ date: string; rates: Record<string, number> }>(FX_URL, {
		timeout: 5000,
	});
	const value: FxRates = { base: "GBP", date: data.date, rates: { ...data.rates, GBP: 1 } };
	cached = { at: Date.now(), value };
	return value;
};
