import React, {
	createContext,
	ReactNode,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";

type Theme = "light" | "dark";

type Preferences = {
	balancesHidden: boolean;
	toggleBalancesHidden: () => void;
	theme: Theme;
	toggleTheme: () => void;
};

const HIDDEN_KEY = "mm-hide-balances";
const THEME_KEY = "mm-theme";

// Storage can be unavailable (private windows, blocked site data).
const readStorage = (key: string) => {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
};

const writeStorage = (key: string, value: string) => {
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Preference just won't persist.
	}
};

const systemTheme = (): Theme =>
	window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";

const PreferencesContext = createContext<Preferences | null>(null);

export const PreferencesProvider = ({ children }: { children: ReactNode }) => {
	const [balancesHidden, setBalancesHidden] = useState(
		() => readStorage(HIDDEN_KEY) === "1"
	);
	const [savedTheme, setSavedTheme] = useState<Theme | null>(() => {
		const stored = readStorage(THEME_KEY);
		return stored === "light" || stored === "dark" ? stored : null;
	});
	const [osTheme, setOsTheme] = useState<Theme>(systemTheme);

	useEffect(() => {
		const query = window.matchMedia?.("(prefers-color-scheme: dark)");
		if (!query) return;
		const listener = () => setOsTheme(query.matches ? "dark" : "light");
		query.addEventListener("change", listener);
		return () => query.removeEventListener("change", listener);
	}, []);

	useEffect(() => {
		const root = document.documentElement;
		if (savedTheme) root.dataset.theme = savedTheme;
		else delete root.dataset.theme;
	}, [savedTheme]);

	const theme = savedTheme ?? osTheme;

	const toggleBalancesHidden = useCallback(() => {
		setBalancesHidden((current) => {
			writeStorage(HIDDEN_KEY, current ? "0" : "1");
			return !current;
		});
	}, []);

	const toggleTheme = useCallback(() => {
		const next: Theme = theme === "dark" ? "light" : "dark";
		writeStorage(THEME_KEY, next);
		setSavedTheme(next);
	}, [theme]);

	return (
		<PreferencesContext.Provider
			value={{ balancesHidden, toggleBalancesHidden, theme, toggleTheme }}
		>
			{children}
		</PreferencesContext.Provider>
	);
};

export const usePreferences = () => {
	const context = useContext(PreferencesContext);
	if (!context) throw new Error("usePreferences must be used inside PreferencesProvider");
	return context;
};
