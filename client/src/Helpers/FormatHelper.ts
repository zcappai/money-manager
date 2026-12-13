export const formatMoney = (
	amount: number | null | undefined,
	currency = "GBP",
	options: { signed?: boolean } = {}
) => {
	if (amount === null || amount === undefined || !Number.isFinite(amount)) {
		return "—";
	}
	let text: string;
	try {
		text = new Intl.NumberFormat("en-GB", {
			style: "currency",
			currency,
		}).format(Math.abs(amount));
	} catch {
		text = `${Math.abs(amount).toFixed(2)} ${currency}`;
	}
	if (amount < 0) return `−${text}`;
	if (options.signed && amount > 0) return `+${text}`;
	return text;
};

export const formatPercent = (value: number | null | undefined, signed = false) => {
	if (value === null || value === undefined || !Number.isFinite(value)) return "—";
	const text = `${Math.abs(value * 100).toFixed(value !== 0 && Math.abs(value) < 0.1 ? 2 : 1)}%`;
	if (value < 0) return `−${text}`;
	return signed && value > 0 ? `+${text}` : text;
};

export const formatDate = (value: string | Date | null | undefined) =>
	value
		? new Date(value).toLocaleDateString("en-GB", {
				day: "numeric",
				month: "short",
				year: "numeric",
		  })
		: "—";

export const formatMonthYear = (value: Date) =>
	value.toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export const formatTime = (value: string | Date) =>
	new Date(value).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Local calendar date as YYYY-MM-DD, used to group transactions by day. */
export const localDayKey = (value: string | Date) => {
	const date = new Date(value);
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${date.getFullYear()}-${month}-${day}`;
};

export const dayLabel = (dayKey: string, today = new Date()) => {
	const yesterday = new Date(today);
	yesterday.setDate(today.getDate() - 1);
	if (dayKey === localDayKey(today)) return "Today";
	if (dayKey === localDayKey(yesterday)) return "Yesterday";

	const [year, month, day] = dayKey.split("-").map(Number);
	const date = new Date(year, month - 1, day);
	return date.toLocaleDateString("en-GB", {
		weekday: "short",
		day: "numeric",
		month: "short",
		year: year === today.getFullYear() ? undefined : "numeric",
	});
};

export const titleCase = (value: string) =>
	value
		.toLowerCase()
		.split(/[_\s]+/)
		.filter(Boolean)
		.map((word) => word[0].toUpperCase() + word.slice(1))
		.join(" ");

export const classNames = (...names: Array<string | false | null | undefined>) =>
	names.filter(Boolean).join(" ");
