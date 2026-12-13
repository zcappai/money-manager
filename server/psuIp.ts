import axios from "axios";
import net from "net";

/**
 * TrueLayer forwards X-PSU-IP to the bank to show the user is present.
 * Without it many banks cap access at ~4 requests per account per day.
 * It must be the user's own public IP, never a server's.
 *
 * PSU_IP in .env overrides detection; PSU_IP=off disables the header.
 */

const isPublicIp = (ip: string) => {
	if (!net.isIP(ip)) return false;
	if (net.isIPv4(ip)) {
		const [a, b] = ip.split(".").map(Number);
		return !(
			a === 10 ||
			a === 127 ||
			a === 0 ||
			(a === 169 && b === 254) ||
			(a === 172 && b >= 16 && b <= 31) ||
			(a === 192 && b === 168) ||
			(a === 100 && b >= 64 && b <= 127)
		);
	}
	const lower = ip.toLowerCase();
	return !(lower === "::1" || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80"));
};

const SUCCESS_TTL_MS = 30 * 60_000;
const FAILURE_TTL_MS = 5 * 60_000;
let cached: { ip: string | null; at: number; ttl: number } | null = null;

const lookupPublicIp = async () => {
	if (cached && Date.now() - cached.at < cached.ttl) return cached.ip;
	try {
		const { data } = await axios.get<string>("https://api.ipify.org", {
			timeout: 3000,
			responseType: "text",
		});
		const ip = String(data).trim();
		cached = isPublicIp(ip)
			? { ip, at: Date.now(), ttl: SUCCESS_TTL_MS }
			: { ip: null, at: Date.now(), ttl: FAILURE_TTL_MS };
	} catch {
		cached = { ip: null, at: Date.now(), ttl: FAILURE_TTL_MS };
	}
	return cached.ip;
};

export const resolvePsuIp = async (requestIp: string | undefined) => {
	const configured = process.env.PSU_IP?.trim();
	if (configured?.toLowerCase() === "off") return undefined;
	if (configured) return configured;

	const ip = requestIp?.replace(/^::ffff:/, "");
	if (ip && isPublicIp(ip)) return ip;

	// The app runs locally, so requests arrive from 127.0.0.1; use this
	// machine's public IP instead, which is the user's IP in this setup.
	return (await lookupPublicIp()) ?? undefined;
};
