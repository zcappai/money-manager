import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./App.css";
import BankProvider from "./Components/BankProvider";
import Callback from "./Components/Callback";
import Layout from "./Components/Layout";
import Loans from "./Components/Loans";
import Overview from "./Components/Overview";
import Savings from "./Components/Savings";
import Spending from "./Components/Spending";
import Trading212 from "./Components/Trading212";
import { PreferencesProvider } from "./Context/Preferences";

const App = () => (
	<PreferencesProvider>
		<BrowserRouter>
			<Routes>
				<Route path="/oauth/truelayer_callback" element={<Callback />} />
				<Route element={<Layout />}>
					<Route index element={<Overview />} />
					<Route path="spending" element={<Spending />} />
					<Route path="banks/:providerKey" element={<BankProvider />} />
					<Route path="investments" element={<Trading212 />} />
					<Route path="loans" element={<Loans />} />
					<Route path="savings" element={<Savings />} />
					<Route path="*" element={<Navigate to="/" replace />} />
				</Route>
			</Routes>
		</BrowserRouter>
	</PreferencesProvider>
);

export default App;
