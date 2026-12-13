import React, { KeyboardEvent, PointerEvent, useEffect, useMemo, useState } from "react";
import { usePreferences } from "../Context/Preferences";
import { formatDate, formatPercent } from "../Helpers/FormatHelper";
import { HistoryPoint } from "../Types/FinanceTypes";
import { Button, Card, EmptyState, Money } from "./UI";
import "./NetWorthChart.css";

type Range = "1M" | "3M" | "1Y" | "All";
const RANGE_DAYS: Record<Range, number | null> = { "1M": 31, "3M": 92, "1Y": 366, All: null };

const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 28, left: 64 };

const parseDay = (iso: string) => {
	const [y, m, d] = iso.split("-").map(Number);
	return new Date(y, m - 1, d);
};

const compactGBP = new Intl.NumberFormat("en-GB", {
	style: "currency",
	currency: "GBP",
	notation: "compact",
	maximumFractionDigits: 1,
});
const axisLabel = (value: number) => (value < 0 ? `−${compactGBP.format(-value)}` : compactGBP.format(value));

/** About four evenly spaced, round tick values covering [min, max]. */
const niceTicks = (min: number, max: number, count = 4) => {
	if (min === max) {
		const pad = Math.max(1, Math.abs(min) * 0.05);
		min -= pad;
		max += pad;
	}
	const rough = (max - min) / count;
	const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
	const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
	const start = Math.floor(min / step) * step;
	const ticks: Array<number> = [];
	for (let v = start; v <= max + step * 0.5; v += step) ticks.push(Math.round(v * 100) / 100);
	return ticks;
};

/** Tracks an element's width; a callback ref so it works when mounted later. */
const useWidth = () => {
	const [element, setElement] = useState<HTMLDivElement | null>(null);
	const [width, setWidth] = useState(0);
	useEffect(() => {
		if (!element) return;
		setWidth(element.getBoundingClientRect().width);
		const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
		observer.observe(element);
		return () => observer.disconnect();
	}, [element]);
	return [setElement, width] as const;
};

const NetWorthChart = ({ history }: { history: Array<HistoryPoint> }) => {
	const [range, setRange] = useState<Range>("3M");
	const [showTable, setShowTable] = useState(false);
	const [active, setActive] = useState<number | null>(null);
	const [containerRef, width] = useWidth();
	const { balancesHidden } = usePreferences();

	const points = useMemo(() => {
		const days = RANGE_DAYS[range];
		if (!days || !history.length) return history;
		const cutoff = parseDay(history[history.length - 1].date);
		cutoff.setDate(cutoff.getDate() - days);
		return history.filter((p) => parseDay(p.date) >= cutoff);
	}, [history, range]);

	const latest = history[history.length - 1];
	const first = points[0];
	const change = latest && first ? latest.netWorth - first.netWorth : 0;
	const changePct = first && first.netWorth !== 0 ? change / Math.abs(first.netWorth) : null;

	const plotWidth = Math.max(0, width - PAD.left - PAD.right);
	const plotHeight = HEIGHT - PAD.top - PAD.bottom;

	const geometry = useMemo(() => {
		if (points.length < 2 || plotWidth <= 0) return null;
		const values = points.map((p) => p.netWorth);
		const ticks = niceTicks(Math.min(...values), Math.max(...values));
		const yMin = ticks[0];
		const yMax = ticks[ticks.length - 1];
		const t0 = parseDay(points[0].date).getTime();
		const t1 = parseDay(points[points.length - 1].date).getTime();
		const x = (p: HistoryPoint) => PAD.left + ((parseDay(p.date).getTime() - t0) / (t1 - t0 || 1)) * plotWidth;
		const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin || 1)) * plotHeight;
		const coords = points.map((p) => ({ x: x(p), y: y(p.netWorth) }));
		const line = coords.map((c, i) => `${i ? "L" : "M"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join("");
		const baseY = PAD.top + plotHeight;
		const area = `${line}L${coords[coords.length - 1].x.toFixed(1)},${baseY}L${coords[0].x.toFixed(1)},${baseY}Z`;
		const labelCount = Math.min(points.length, Math.max(2, Math.floor(plotWidth / 110)));
		const xLabels = Array.from({ length: labelCount }, (_, i) =>
			Math.round((i * (points.length - 1)) / (labelCount - 1))
		);
		return { ticks, y, coords, line, area, xLabels };
	}, [points, plotWidth, plotHeight]);

	const nearestIndex = (clientX: number, rect: DOMRect) => {
		if (!geometry) return null;
		const px = clientX - rect.left;
		let best = 0;
		geometry.coords.forEach((c, i) => {
			if (Math.abs(c.x - px) < Math.abs(geometry.coords[best].x - px)) best = i;
		});
		return best;
	};

	const onPointerMove = (event: PointerEvent<SVGSVGElement>) =>
		setActive(nearestIndex(event.clientX, event.currentTarget.getBoundingClientRect()));

	const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
		if (!points.length) return;
		if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
			event.preventDefault();
			const delta = event.key === "ArrowLeft" ? -1 : 1;
			setActive((current) => Math.min(points.length - 1, Math.max(0, (current ?? points.length - 1) + delta)));
		}
	};

	const activePoint = active !== null ? points[active] : null;
	const activeCoord = active !== null && geometry ? geometry.coords[active] : null;

	return (
		<Card
			title="Net worth over time"
			subtitle={
				points.length >= 2 ? (
					<span className={change < 0 ? "text-negative" : "text-positive"}>
						<Money value={change} signed /> {changePct !== null && `(${formatPercent(changePct, true)})`}{" "}
						<span className="text-subtle">over {range === "All" ? "all time" : range}</span>
					</span>
				) : (
					"A snapshot is saved each day you open Money Manager"
				)
			}
			actions={
				<>
					<div className="segmented" role="group" aria-label="Time range">
						{(Object.keys(RANGE_DAYS) as Array<Range>).map((value) => (
							<button key={value} className={range === value ? "active" : ""} onClick={() => setRange(value)}>
								{value}
							</button>
						))}
					</div>
					<Button
						size="sm"
						variant="ghost"
						icon={showTable ? "chart" : "table"}
						onClick={() => setShowTable((v) => !v)}
						aria-label={showTable ? "Show chart" : "Show table"}
						title={showTable ? "Show chart" : "Show table"}
					/>
				</>
			}
		>
			{points.length < 2 && !showTable ? (
				<EmptyState icon="chart" title="Your history starts today">
					{latest ? (
						<>
							Today's net worth of <Money value={latest.netWorth} /> has been saved. The trend appears once
							there's more than one day of data.
						</>
					) : (
						"Once all your accounts have loaded, today's totals are saved here."
					)}
				</EmptyState>
			) : showTable ? (
				<div className="table-wrap nw-table">
					<table className="table">
						<thead>
							<tr>
								<th>Date</th>
								<th className="num">Net worth</th>
								<th className="num">Assets</th>
								<th className="num">Liabilities</th>
							</tr>
						</thead>
						<tbody>
							{[...points].reverse().map((p) => (
								<tr key={p.date}>
									<td>{formatDate(parseDay(p.date))}</td>
									<td className="num strong">
										<Money value={p.netWorth} />
									</td>
									<td className="num">
										<Money value={p.assets} />
									</td>
									<td className="num">
										<Money value={p.liabilities} />
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<div className="nw-chart" ref={containerRef}>
					{geometry && (
						<svg
							width={width}
							height={HEIGHT}
							role="img"
							aria-label={`Net worth from ${formatDate(parseDay(points[0].date))} to ${formatDate(
								parseDay(points[points.length - 1].date)
							)}. Use the arrow keys to read values, or switch to the table view.`}
							tabIndex={0}
							onPointerMove={onPointerMove}
							onPointerLeave={() => setActive(null)}
							onKeyDown={onKeyDown}
							onBlur={() => setActive(null)}
						>
							{geometry.ticks.map((tick) => (
								<g key={tick}>
									<line
										className={tick === 0 ? "nw-zero" : "nw-grid"}
										x1={PAD.left}
										x2={PAD.left + plotWidth}
										y1={geometry.y(tick)}
										y2={geometry.y(tick)}
									/>
									<text className="nw-axis" x={PAD.left - 10} y={geometry.y(tick)} textAnchor="end" dominantBaseline="middle">
										{balancesHidden ? "" : axisLabel(tick)}
									</text>
								</g>
							))}
							{geometry.xLabels.map((index, i) => (
								<text
									key={index}
									className="nw-axis"
									x={geometry.coords[index].x}
									y={HEIGHT - 8}
									textAnchor={i === 0 ? "start" : i === geometry.xLabels.length - 1 ? "end" : "middle"}
								>
									{parseDay(points[index].date).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
								</text>
							))}
							<path className="nw-area" d={geometry.area} />
							<path className="nw-line" d={geometry.line} />
							{activeCoord ? (
								<>
									<line className="nw-crosshair" x1={activeCoord.x} x2={activeCoord.x} y1={PAD.top} y2={PAD.top + plotHeight} />
									<circle className="nw-dot" cx={activeCoord.x} cy={activeCoord.y} r={5} />
								</>
							) : (
								<circle
									className="nw-dot"
									cx={geometry.coords[geometry.coords.length - 1].x}
									cy={geometry.coords[geometry.coords.length - 1].y}
									r={4.5}
								/>
							)}
						</svg>
					)}
					{activePoint && activeCoord && (
						<div
							className="nw-tooltip"
							style={{
								left: Math.min(Math.max(activeCoord.x, 90), width - 90),
								top: Math.max(activeCoord.y - 12, 0),
							}}
						>
							<div className="nw-tooltip-value">
								<Money value={activePoint.netWorth} />
							</div>
							<div className="nw-tooltip-date">{formatDate(parseDay(activePoint.date))}</div>
							<div className="nw-tooltip-row">
								<span>Assets</span>
								<Money value={activePoint.assets} />
							</div>
							<div className="nw-tooltip-row">
								<span>Liabilities</span>
								<Money value={activePoint.liabilities} />
							</div>
						</div>
					)}
				</div>
			)}
		</Card>
	);
};

export default NetWorthChart;
