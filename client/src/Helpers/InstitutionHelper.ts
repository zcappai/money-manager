const BRAND_COLOURS: Record<string, string> = {
	"American Express": "#006fcf",
	HSBC: "#db0011",
	Monzo: "#ff4f40",
	Revolut: "#191c1f",
	Starling: "#6935d3",
	"Trading 212": "#1a6dff",
	Halifax: "#005eb8",
};

const FALLBACK_COLOURS = ["#0f766e", "#7c3aed", "#c2410c", "#0369a1", "#be185d", "#4d7c0f"];

export const institutionColour = (name: string) => {
	if (BRAND_COLOURS[name]) return BRAND_COLOURS[name];
	const hash = Array.from(name).reduce((sum, char) => sum + char.charCodeAt(0), 0);
	return FALLBACK_COLOURS[hash % FALLBACK_COLOURS.length];
};

export const initials = (name: string) => {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (!words.length) return "?";
	const second = words.length === 2 && /^[A-Za-z]/.test(words[1]) ? words[1][0] : "";
	return (words[0][0] + second).toUpperCase();
};
