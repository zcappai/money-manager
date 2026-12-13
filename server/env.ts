import fs from "fs";
import path from "path";

const ENV_PATH = path.resolve(process.cwd(), ".env");

/**
 * Persists a key to the .env file (adding it if missing) and updates
 * process.env so the new value is used immediately without a restart.
 */
export const setEnvValue = (key: string, value: string) => {
	process.env[key] = value;

	const contents = fs.existsSync(ENV_PATH)
		? fs.readFileSync(ENV_PATH, "utf8")
		: "";
	const eol = contents.includes("\r\n") ? "\r\n" : "\n";
	const lines = contents.length ? contents.split(/\r?\n/) : [];
	const entry = `${key}=${value}`;
	const index = lines.findIndex((line) => line.startsWith(`${key}=`));

	if (index >= 0) {
		lines[index] = entry;
	} else if (lines.length && lines[lines.length - 1] === "") {
		lines.splice(lines.length - 1, 0, entry);
	} else {
		lines.push(entry);
	}

	fs.writeFileSync(ENV_PATH, lines.join(eol));
};
