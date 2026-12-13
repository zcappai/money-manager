export type BankProvider = {
	/** Prefix used for this provider's tokens in .env, e.g. MONZO_ACCESS_TOKEN */
	key: string;
	name: string;
	truelayerId: string;
};

export const BANK_PROVIDERS: Array<BankProvider> = [
	{ key: "AMEX", name: "American Express", truelayerId: "uk-ob-amex" },
	{ key: "HSBC", name: "HSBC", truelayerId: "uk-ob-hsbc" },
	{ key: "MONZO", name: "Monzo", truelayerId: "uk-ob-monzo" },
	{ key: "REVOLUT", name: "Revolut", truelayerId: "uk-ob-revolut" },
	{ key: "STARLING", name: "Starling", truelayerId: "uk-ob-starling" },
];

export const findBankProvider = (key: unknown) =>
	BANK_PROVIDERS.find((provider) => provider.key === key);
