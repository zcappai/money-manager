import React from "react";

const PATHS = {
	overview: (
		<>
			<rect x="3" y="3" width="7" height="9" rx="1.5" />
			<rect x="14" y="3" width="7" height="5" rx="1.5" />
			<rect x="14" y="12" width="7" height="9" rx="1.5" />
			<rect x="3" y="16" width="7" height="5" rx="1.5" />
		</>
	),
	bank: (
		<>
			<path d="M3 21h18" />
			<path d="M5 21V10M9 21V10M15 21V10M19 21V10" />
			<path d="M12 3 3 8h18z" />
		</>
	),
	card: (
		<>
			<rect x="2" y="5" width="20" height="14" rx="2" />
			<path d="M2 10h20M6 15h4" />
		</>
	),
	trending: (
		<>
			<path d="M22 7 13.5 15.5l-5-5L2 17" />
			<path d="M16 7h6v6" />
		</>
	),
	home: (
		<>
			<path d="M3 10.5 12 3l9 7.5" />
			<path d="M5 9.5V21h14V9.5" />
			<path d="M10 21v-6h4v6" />
		</>
	),
	wallet: (
		<>
			<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5" />
			<path d="M16.5 14h.01" />
		</>
	),
	refresh: (
		<>
			<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
			<path d="M21 3v5h-5" />
		</>
	),
	eye: (
		<>
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
		</>
	),
	eyeOff: (
		<>
			<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
			<circle cx="12" cy="12" r="3" />
			<path d="M3 3l18 18" />
		</>
	),
	sun: (
		<>
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
		</>
	),
	moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
	plus: <path d="M12 5v14M5 12h14" />,
	pie: (
		<>
			<path d="M21 12a9 9 0 1 1-9-9v9z" />
			<path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
		</>
	),
	clock: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 7v5l3 2" />
		</>
	),
	table: (
		<>
			<rect x="3" y="4" width="18" height="16" rx="2" />
			<path d="M3 10h18M3 15h18M9 10v10" />
		</>
	),
	chart: (
		<>
			<path d="M3 3v18h18" />
			<path d="m7 15 4-4 3 3 5-6" />
		</>
	),
	trash: (
		<>
			<path d="M3 6h18M8 6V4h8v2" />
			<path d="M6 6l1 14h10l1-14" />
		</>
	),
	edit: <path d="M17 3l4 4L8 20H4v-4z" />,
	link: (
		<>
			<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" />
			<path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" />
		</>
	),
	alert: (
		<>
			<circle cx="12" cy="12" r="9" />
			<path d="M12 8v4M12 16h.01" />
		</>
	),
	search: (
		<>
			<circle cx="11" cy="11" r="7" />
			<path d="m20 20-3.5-3.5" />
		</>
	),
	arrowIn: <path d="M17 7 7 17M16 17H7V8" />,
	arrowOut: <path d="M7 17 17 7M8 7h9v9" />,
	chevronRight: <path d="m9 6 6 6-6 6" />,
	check: <path d="m5 12 5 5L20 7" />,
	key: (
		<>
			<circle cx="7.5" cy="15.5" r="4.5" />
			<path d="m10.7 12.3 9.3-9.3M17 6l3 3M14 9l2 2" />
		</>
	),
};

export type IconName = keyof typeof PATHS;

type Props = {
	name: IconName;
	size?: number;
	className?: string;
};

const Icon = ({ name, size = 18, className }: Props) => (
	<svg
		className={className}
		width={size}
		height={size}
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		strokeWidth={1.8}
		strokeLinecap="round"
		strokeLinejoin="round"
		aria-hidden="true"
		focusable="false"
	>
		{PATHS[name]}
	</svg>
);

export default Icon;
