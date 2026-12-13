# Money Manager
Money Manager is a website that shows all your balances, transactions, investments and debts in one place, with an overview of your net worth.

Supported:
* **Banks and cards (via TrueLayer):** Monzo, American Express, HSBC, Revolut, Starling
* **Investments (via the Trading 212 API):** Trading 212 Invest and Stocks ISA
* **Mortgages and loans (entered manually):** Halifax mortgage, Novuna Personal Finance, V12 Finance, plus any others you add. These aren't available through UK Open Banking, so you enter the balance from a statement and the app estimates today's balance and payoff date from your rate and monthly payment. They're saved in `data/manual-accounts.json`, which is git-ignored.
* **Savings (entered manually):** accounts that can't be connected automatically, such as a Trading 212 Cash ISA (the Trading 212 API only covers Invest and Stocks & Shares ISA accounts). You enter the balance yourself and it counts as cash. They're saved in `data/savings-accounts.json`, which is git-ignored.

Instructions:
1. Clone the repository.
2. Rename the .env_template file in the root of the repository to .env and fill in the TrueLayer variables.
3. For Trading 212: in the app go to Settings > API and create a key with the "Account data" and "Portfolio" permissions. Put the key and secret in `TRADING212_INVEST_API_KEY` / `TRADING212_INVEST_API_SECRET` (and/or the `ISA` equivalents).
4. Install Node.js 22 or newer, then run "npm install" in both the root and client folders.
5. Open a terminal in the client folder and run "npm start".
6. Open a terminal in the root folder and run "npm start".
   Or, to start both from anywhere with one command, link the launcher onto your PATH once (run from the repo folder): `ln -s "$PWD/scripts/money-manager" ~/.local/bin/money-manager`. Then run `money-manager` from any terminal; Ctrl+C stops both.
7. Use the "Connect" button on each bank's tab to authorise it through TrueLayer. Tokens are saved to .env and refreshed automatically.

Features:
* **Overview:** net worth with a daily history chart, totals by type, and every account in one list. Balances in other currencies are converted to GBP using daily ECB rates from [Frankfurter](https://frankfurter.dev).
* **Spending:** monthly money in and out across all connected accounts, broken down by category. Transfers between your own accounts and credit card repayments are excluded so nothing is counted twice.
* **Bank access expiry:** you're warned 14 days before a bank's access needs renewing.

Privacy and security:
* The server only listens on `127.0.0.1`, so other devices on your network can't reach it. Set `HOST` to change this.
* Net worth history is stored in `data/net-worth-history.json`, which is git-ignored.
* Banks limit requests they think are automated to about 4 a day. To show you're present, the server sends your public IP to TrueLayer in the `X-PSU-IP` header. Because the app runs locally, it looks up your public IP from api.ipify.org (cached for 30 minutes). Set `PSU_IP` in `.env` to provide it yourself, or `PSU_IP=off` to disable the header.

### Languages:
<a href="#"><img align="left" alt="TypeScript" height="25px" src="https://img.shields.io/badge/typescript-%23007ACC.svg?style=for-the-badge&logo=typescript&logoColor=white" /></a>
<a href="#"><img align="left" alt="React" height="25px" src="https://img.shields.io/badge/react-%2320232a.svg?style=for-the-badge&logo=react&logoColor=%2361DAFB" /></a>
<a href="#"><img align="left" alt="Node.js" height="25px" src="https://img.shields.io/badge/node.js-6DA55F?style=for-the-badge&logo=node.js&logoColor=white" /></a>
<a href="#"><img align="left" alt="Express.js" height="25px" src="https://img.shields.io/badge/express.js-%23404d59.svg?style=for-the-badge&logo=express&logoColor=%2361DAFB" /></a>
