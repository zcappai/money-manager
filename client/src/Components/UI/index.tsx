import React, { ButtonHTMLAttributes, ReactNode } from "react";
import { usePreferences } from "../../Context/Preferences";
import { classNames, formatMoney } from "../../Helpers/FormatHelper";
import { initials, institutionColour } from "../../Helpers/InstitutionHelper";
import Icon, { IconName } from "./Icon";

export { default as Icon } from "./Icon";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
	variant?: "primary" | "secondary" | "ghost" | "danger";
	size?: "sm" | "md";
	icon?: IconName;
	loading?: boolean;
};

export const Button = ({
	variant = "secondary",
	size = "md",
	icon,
	loading,
	children,
	className,
	disabled,
	type = "button",
	...rest
}: ButtonProps) => (
	<button
		type={type}
		className={classNames("btn", `btn-${variant}`, `btn-${size}`, !children && "btn-icon", className)}
		disabled={disabled || loading}
		{...rest}
	>
		{loading ? <Spinner size={14} /> : icon && <Icon name={icon} size={size === "sm" ? 15 : 16} />}
		{children && <span>{children}</span>}
	</button>
);

export const Spinner = ({ size = 20 }: { size?: number }) => (
	<span className="spinner" style={{ width: size, height: size }} role="status" aria-label="Loading" />
);

export const Skeleton = ({ width = "100%", height = 14 }: { width?: number | string; height?: number }) => (
	<span className="skeleton" style={{ width, height }} />
);

type Tone = "neutral" | "positive" | "negative" | "warning" | "accent";

export const Badge = ({ tone = "neutral", children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) => (
	<span className={classNames("badge", `badge-${tone}`)}>
		{dot && <span className="badge-dot" />}
		{children}
	</span>
);

export const Avatar = ({ name, size = 36, label }: { name: string; size?: number; label?: string }) => (
	<span
		className="avatar"
		style={{
			width: size,
			height: size,
			fontSize: Math.round(size * 0.38),
			background: institutionColour(name),
		}}
		aria-hidden="true"
	>
		{label ?? initials(name)}
	</span>
);

type MoneyProps = {
	value: number | null | undefined;
	currency?: string;
	/** Show a + sign for positive values. */
	signed?: boolean;
	/** Colour positive green and negative red. */
	colored?: boolean;
	className?: string;
};

export const Money = ({ value, currency = "GBP", signed, colored, className }: MoneyProps) => {
	const { balancesHidden } = usePreferences();
	if (value === null || value === undefined) {
		return <span className={classNames("money", "text-subtle", className)}>—</span>;
	}
	if (balancesHidden) {
		return (
			<span className={classNames("money", "money-hidden", className)} aria-label="Hidden">
				••••
			</span>
		);
	}
	return (
		<span
			className={classNames(
				"money",
				colored && value > 0 && "text-positive",
				colored && value < 0 && "text-negative",
				className
			)}
		>
			{formatMoney(value, currency, { signed })}
		</span>
	);
};

type CardProps = {
	title?: ReactNode;
	subtitle?: ReactNode;
	actions?: ReactNode;
	children: ReactNode;
	className?: string;
	flush?: boolean;
};

export const Card = ({ title, subtitle, actions, children, className, flush }: CardProps) => (
	<section className={classNames("card", className)}>
		{(title || actions) && (
			<header className="card-header">
				<div>
					{title && <h2 className="card-title">{title}</h2>}
					{subtitle && <p className="card-subtitle">{subtitle}</p>}
				</div>
				{actions && <div className="card-actions">{actions}</div>}
			</header>
		)}
		<div className={flush ? "card-body-flush" : "card-body"}>{children}</div>
	</section>
);

type StatProps = {
	label: string;
	icon?: IconName;
	accent?: string;
	value: ReactNode;
	footnote?: ReactNode;
	loading?: boolean;
};

export const StatCard = ({ label, icon, accent, value, footnote, loading }: StatProps) => (
	<div className="stat card">
		<div className="stat-head">
			{icon && (
				<span className="stat-icon" style={accent ? { color: accent, background: `${accent}1a` } : undefined}>
					<Icon name={icon} size={16} />
				</span>
			)}
			<span className="stat-label">{label}</span>
		</div>
		<div className="stat-value">{loading ? <Skeleton width="60%" height={26} /> : value}</div>
		{footnote && <div className="stat-footnote">{footnote}</div>}
	</div>
);

type EmptyStateProps = {
	icon: IconName;
	title: string;
	children?: ReactNode;
	action?: ReactNode;
};

export const EmptyState = ({ icon, title, children, action }: EmptyStateProps) => (
	<div className="empty">
		<span className="empty-icon">
			<Icon name={icon} size={22} />
		</span>
		<h3>{title}</h3>
		{children && <div className="empty-text">{children}</div>}
		{action && <div className="empty-action">{action}</div>}
	</div>
);

type AlertProps = {
	children: ReactNode;
	tone?: "error" | "warning";
	action?: ReactNode;
};

export const Alert = ({ children, tone = "error", action }: AlertProps) => (
	<div className={classNames("alert", tone === "warning" && "alert-warning")} role={tone === "error" ? "alert" : "status"}>
		<Icon name={tone === "warning" ? "clock" : "alert"} size={18} />
		<div className="alert-body">{children}</div>
		{action && <div className="alert-action">{action}</div>}
	</div>
);

export const ProgressBar = ({ value, tone = "accent" }: { value: number; tone?: "accent" | "warning" | "negative" | "positive" }) => (
	<div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
		<div className={`progress-fill progress-${tone}`} style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
	</div>
);

type PageHeaderProps = {
	title: ReactNode;
	subtitle?: ReactNode;
	leading?: ReactNode;
	actions?: ReactNode;
};

export const PageHeader = ({ title, subtitle, leading, actions }: PageHeaderProps) => (
	<header className="page-header">
		<div className="page-header-main">
			{leading}
			<div>
				<h1 className="page-title">{title}</h1>
				{subtitle && <p className="page-subtitle">{subtitle}</p>}
			</div>
		</div>
		{actions && <div className="page-actions">{actions}</div>}
	</header>
);
