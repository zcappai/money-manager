import React from "react";
import { NavLink, Outlet } from "react-router";
import { useFinanceDataSource } from "../Context/FinanceData";
import { isConsentExpiring } from "../Helpers/ConsentHelper";
import { usePreferences } from "../Context/Preferences";
import { formatTime } from "../Helpers/FormatHelper";
import { BankData } from "../Types/FinanceTypes";
import { Alert, Avatar, Icon } from "./UI";
import "./Layout.css";

const statusDot = (data: BankData | undefined) => {
	if (!data || data.status === "loading") return "loading";
	if (data.status === "loaded") return isConsentExpiring(data) ? "warning" : "ok";
	if (data.status === "error") return "error";
	return "off";
};

const Layout = () => {
	const finance = useFinanceDataSource();
	const { balancesHidden, toggleBalancesHidden, theme, toggleTheme } = usePreferences();

	const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? "nav-item active" : "nav-item");

	return (
		<div className="shell">
			<aside className="sidebar">
				<div className="brand">
					<span className="brand-mark">
						<Icon name="wallet" size={18} />
					</span>
					<span className="brand-name">Money Manager</span>
				</div>

				<nav className="nav" aria-label="Main">
					<NavLink to="/" end className={navClass}>
						<Icon name="overview" />
						<span>Overview</span>
					</NavLink>
					<NavLink to="/spending" className={navClass}>
						<Icon name="pie" />
						<span>Spending</span>
					</NavLink>

					<div className="nav-section">Banking</div>
					{(finance.providers ?? []).map((provider) => (
						<NavLink key={provider.key} to={`/banks/${provider.key}`} className={navClass}>
							<Avatar name={provider.name} size={20} />
							<span>{provider.name}</span>
							<span className={`nav-dot nav-dot-${statusDot(finance.bankData[provider.key])}`} />
						</NavLink>
					))}

					<NavLink to="/savings" className={navClass}>
						<Icon name="wallet" />
						<span>Savings</span>
					</NavLink>

					<div className="nav-section">Investing</div>
					<NavLink to="/investments" className={navClass}>
						<Icon name="trending" />
						<span>Trading 212</span>
					</NavLink>

					<div className="nav-section">Borrowing</div>
					<NavLink to="/loans" className={navClass}>
						<Icon name="home" />
						<span>Mortgage &amp; loans</span>
					</NavLink>
				</nav>

				<div className="sidebar-footer">
					<button className="nav-item" onClick={toggleBalancesHidden} aria-pressed={balancesHidden}>
						<Icon name={balancesHidden ? "eye" : "eyeOff"} />
						<span>{balancesHidden ? "Show balances" : "Hide balances"}</span>
					</button>
					<button className="nav-item" onClick={toggleTheme}>
						<Icon name={theme === "dark" ? "sun" : "moon"} />
						<span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
					</button>
					{finance.lastUpdated && (
						<p className="sidebar-meta">Updated {formatTime(finance.lastUpdated)}</p>
					)}
				</div>
			</aside>

			<main className="main">
				{finance.error && <Alert>{finance.error}</Alert>}
				<Outlet context={finance} />
			</main>
		</div>
	);
};

export default Layout;
