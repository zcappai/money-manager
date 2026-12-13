import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import FinanceStore from "../Stores/FinanceStore";
import { Button, EmptyState, Spinner } from "./UI";

const Callback = () => {
	const codeFetched = useRef<boolean>(false);
	const navigate = useNavigate();
	const location = useLocation();
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		// StrictMode runs effects twice; an auth code can only be exchanged once.
		if (codeFetched.current) return;
		codeFetched.current = true;

		const params = new URLSearchParams(location.search);
		const code = params.get("code");
		const state = params.get("state");

		if (params.get("error") || !code || !state) {
			setError(params.get("error") ?? "Missing authorisation code");
			return;
		}

		FinanceStore.exchangeAuthCode(code, state)
			.then(({ provider }) => navigate(`/banks/${provider}`, { replace: true }))
			.catch((err) => setError(err.message));
	}, [location.search, navigate]);

	return (
		<div className="callback">
			<div className="card callback-card">
				{error ? (
					<EmptyState
						icon="alert"
						title="Couldn't connect your account"
						action={
							<Button variant="primary" onClick={() => navigate("/")}>
								Back to Money Manager
							</Button>
						}
					>
						{error}
					</EmptyState>
				) : (
					<div className="callback-loading">
						<Spinner size={28} />
						<h3>Connecting your account…</h3>
						<p className="text-muted">This only takes a moment.</p>
					</div>
				)}
			</div>
		</div>
	);
};

export default Callback;
