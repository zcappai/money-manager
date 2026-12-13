import { render, screen } from "@testing-library/react";
import App from "./App";

beforeEach(() => {
	// No backend in tests: every API call answers with an empty list.
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => new Response("[]", { headers: { "Content-Type": "application/json" } }))
	);
});

afterEach(() => vi.unstubAllGlobals());

test("renders the navigation", async () => {
	render(<App />);
	expect(await screen.findByRole("link", { name: /Overview/ })).toBeInTheDocument();
	expect(screen.getByRole("link", { name: /Spending/ })).toBeInTheDocument();
	expect(screen.getByRole("link", { name: /Mortgage & loans/ })).toHaveAttribute("href", "/loans");
});
