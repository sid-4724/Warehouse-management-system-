# Warehouse Management System

Warehouse MS records each delivery and release once. The same entry updates the party ledger, stock balance, and printable registers. At closing time, staff can check how many bags each party holds at each warehouse. The desktop edition also writes the records to Excel after each save. Text typed into business fields is converted to capitals across the app; passwords and backup folder paths keep the exact characters entered.

Backups are ordinary, unencrypted Excel and JSON files in Documents. The app applies Windows permissions for the current user and SYSTEM, but administrators and software running as that user can still read them. OneDrive and other backup services may keep additional copies under their own access rules. The app password protects the screen, not those files. See [security and deployment notes](docs/security-hardening.md) and the [verification record](docs/security-verification.md) before deploying the local security changes.

## Install on Windows

The desktop edition supports Windows laptops and PCs with a 64-bit Intel or AMD processor. The Windows installer is unsigned, so Windows may display an unknown-publisher warning. The local release workflow now requires a successful Microsoft Defender scan before publishing a new installer; this change has not yet been verified on a Windows runner. [Windows download page](https://godownms-sid4724.talentedpuppy3.chatgpt.site/#downloads)

1. Download and run Windows Setup, then open **Warehouse MS** from Start.
2. Enter the company details in **Masters → Print Settings**.
3. Open **Tools → Export / Import → Open backup folder**. The app creates and connects this folder automatically.
4. Save an inward or outward entry. Check the backup time and open the workbook in the folder to confirm the entry.

The desktop register lives in the app's own local storage folder under your Windows user profile. Clearing Chrome or Edge data does not clear the desktop register. Each saved change also updates the workbook and full JSON recovery file in Documents, with dated copies in the Daily folder. A locked workbook or unavailable folder produces a backup warning and automatic retries.

Each PC and Windows account has its own register. To transfer existing browser entries, export their JSON backup and import it through **Tools → Export / Import** in the desktop app. [Windows release signing](docs/release-signing.md)

## A day at the warehouse

1. Set up the parties, commodities, warehousing companies, and their storage locations under Masters. Add weighing scales and labour names as needed.
2. When a load arrives, open **Stock Inward**. Click the party field or its arrow to choose from saved parties, or type a few letters to filter them. Record the gate pass, commodity, location, bag count, and weights. Save the entry and print the gate pass if the driver needs a copy.
3. Use **Stock Outward** when goods leave. Record the release against the party and commodity. The ledger shows both movements so the remaining bags can be checked against stock on site.
4. If stock is pledged to a bank, add the bank under **Masters → Banks**, then open **Warehouse Receipt → Inward**. Choose the commodity, company, and godown; select the inward entries; enter the receipt number, WHR amount, and disbursement. A receipt covers one commodity at one company and godown. Each inward entry can belong to only one active receipt.
5. To release a receipt, switch to **Warehouse Receipt → Outward**, choose its number, then select Full or Partial. For a partial release, enter bags and weight. The release amount is the original disbursement divided by the original receipt weight, multiplied by the released weight. Stock Outward protects bags and weight still covered by an active receipt.
6. At closing time, open **Reports**. Set From Date and To Date to the same day to print that day's inward or outward register. Use Stock Summary to follow the opening balance, receipts, releases, and closing balance over a longer period.

## Reading the reports

Open **Reports → Trolley Report** for trolley-wise movement details. **Tools → Rent Calculator** opens the rent calculator.

- **Labour Report** uses the price per bag saved on each inward or outward entry. Eight bags at ₹2.75 produce an amount of ₹22.00. Older entries show a dash until a price is entered through Edit. A recorded price of zero shows ₹0.00.
- **Stock Summary Report** starts with the party. Choose a commodity it currently holds, then narrow the report to a matching warehousing company and storage location. The selected location applies to the opening balance as well as movements in the date range.
- **Inward Report** and **Outward Report** list party, commodity, warehousing company, storage location, and date. The **Party Ledger** shows gate pass number, date, bags, weight, and kanta weight for each movement. For a release, the reference comes from its outward number.

## Desktop edition

The installed app runs offline in its own window and keeps a separate local register for each OS user. Each computer can run its own copy. A shared multi-PC database is outside this edition.

- **Windows (64-bit Intel/AMD)** — Run the setup EXE. Once installed, open the app from the Start menu.

Customers can run the installers without Python, Node.js, or Microsoft Excel. On first use, enter the business name and contact details under **Masters → Print Settings**. To move browser records into the desktop app, download a JSON backup from the browser and import it under **Tools → Export / Import** in the desktop app.

## Save rent and view the Rent Report

After calculating rent, use **Save calculated rent** below the result, enter the invoice number, and press **Save rent**. The invoice number is unique within each warehousing company. For a combined calculation spanning several companies, select one company and calculate its rent before saving.

Open **Reports → Rent Report**, choose a warehousing company and a date range, then generate the report. It lists Serial Number, Invoice Number, Month, and Invoice Value. The date range and displayed month use the calculated rent period, even if the invoice was saved later. The actual save date remains in the Excel backup. Saved rent is included in Excel and JSON backups.

## Excel and backups

In the desktop edition, saving an entry, editing it, or restoring data automatically updates the workbook and recovery files in your Documents folder. To find the exact location, choose **Tools → Export / Import → Open backup folder**.

| File | Use |
| --- | --- |
| Current Excel workbook (`.xlsx`) | Read inward, outward, rent, warehouse receipt, release, and party records in Excel. |
| Full recovery file (`.json`) | Restore the entire database, including masters, settings, and records. |
| `Daily/YYYY-MM-DD.xlsx` and `.json` | The latest snapshot written during that local calendar day. Previous days remain available. |

The desktop database is the working copy. Enter corrections in the app; the next backup regenerates the workbook. If Excel locks the file, close it. The app displays a warning and retries automatically, or you can click **Back up now**. The database lives in your OS user profile; the backup directory is outside the installation. A backup on the same drive is useful for recovery; copy a dated JSON file to another drive for protection against disk loss.

Use **Choose File & Import** to merge a backup. **Full restore** replaces the local register, so export its current contents before restoring an older day. Browser installations also support JSON export and import. Automatic folder backups in the browser require a supported folder picker and write permission.

## Build the desktop edition

Install Node.js 24 and run `npm ci`, then `npm test`. Use `npm start` for development. Run `npm run build:win` on Windows for NSIS setup. Packaging outputs are written under `dist/`. Electron Builder can sign production releases when the publisher supplies the relevant Windows signing credentials.

## Run the browser edition locally

With Python 3 installed, run this command from the project folder to use the browser edition locally.

```sh
python3 scripts/serve.py
```

Open <http://127.0.0.1:3000/> in your browser. No package installation or build step is required. To keep using existing records, use the same browser profile and web address, including the port. When moving to a different address or computer, export a backup from the old copy first and import it into the new one.

## Where to find the code

| Folder | Responsibility |
| --- | --- |
| `index.html` | Page containers, navigation, and the scripts loaded by the app |
| `styles/` | Shared interface, form, table, responsive, and print styles |
| `src/core/` | IndexedDB, application startup, navigation, printing, and backup coordination |
| `src/components/` | Shared party search and selection |
| `src/inward/` and `src/outward/` | Entry forms, validation, saved records, and printable slips |
| `src/ledger/`, `src/stock/`, and `src/receipts/` | Party history, stock balances, warehouse receipts, and releases |
| `src/reports/` | Movement, labour, weighing, stock, and trolley reports |
| `src/masters/` | Party, commodity, company, storage location, labour, rate, and print settings |
| `src/rent/` and `src/data/` | Rent calculations and data export and restore |

The native application and Excel writer live in `desktop/`.
