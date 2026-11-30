# Live Laptop Demo Guide (5-Minute Walkthrough)

Follow this sequence when presenting Docfinder on your laptop:

1. **Launch the App**
   - Web mode: `npm run dev` → open `http://localhost:5173`
   - Desktop mode: `npm run electron:dev` → opens a native Windows desktop window.
2. **Load Realistic Synthetic Data (1 Click)**
   - Click **"Load 9-Document Demo Vault"** on the welcome screen.
   - Point out how Docfinder ingests PDFs, OCR-scanned PNG images, CSV bank statements, HTML boarding passes, and TXT/MD contracts in real time.
3. **Show Proactive Expiry & PII Alerts**
   - Click the red **"expired document"** or amber **"expiring within 60 days"** banner at the top.
   - Open `Passport_Identity_Record.pdf` to show **AI Summary**, **Explainable Importance Breakdown (95/100)**, and **Masked PII Entities** (toggle the eye icon to reveal/mask).
4. **Demonstrate Hybrid AI Search**
   - Search `salary` → shows how semantic expansion finds `HDFC_Bank_Statement_Oct2026.csv` and `Form16_Tax_Summary_AY25.pdf` even though the filename doesn't say "salary".
   - Search `pasport` (intentional typo) → fuzzy matching still surfaces `Passport_Identity_Record.pdf`.
   - Search `type:pdf cat:tax` → demonstrates structured power-user filters.
5. **Show Insights & Audit Dashboard**
   - Click **"Insights & Audit"** in the sidebar to display KPI cards, category distribution bars, expiry timeline, and export an Audit CSV.
6. **Show Cross-Platform Architecture & Tests**
   - Run `npm test` in your terminal to show all AI, PII, date-parsing, and search tests passing.
