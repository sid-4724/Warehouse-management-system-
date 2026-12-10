# Warehouse Management System

Warehouse MS records each delivery and release once. The same entry updates the party ledger, stock balance, and printable registers. At closing time, staff can check how many bags each party holds at each warehouse. The desktop edition also writes the records to Excel after each save.

## Install Warehouse MS

The web app runs on Windows and Mac and works offline after the first visit completes. Open **Tools → Install & Downloads**. Safari on macOS Sonoma or later offers **File → Add to Dock**. In Chrome or Edge, use the install button or the browser menu. If the installed copy opens with an empty register, export your JSON backup from the original browser and import it in the installed app. [Install Warehouse MS and check desktop downloads](https://godownms-sid4724.talentedpuppy3.chatgpt.site/#downloads)

Under **Tools → Export / Import**, Chrome and Edge can save a workbook and a full recovery file after each change. Choose a backup folder and grant write access. The app keeps its files in a dedicated subfolder and retains a dated copy for each day. Reconnect the folder if the browser asks for permission again. In Safari, **Download Excel** saves the workbook and **Download Backup** saves the full restore file.

The same download page lists native Mac and Windows installers as they pass publisher verification. [Release signing and verification](docs/release-signing.md)

## A day at the warehouse

1. Set up the parties, commodities, warehousing companies, and their storage locations under Masters. Add weighing scales and labour names as needed.
2. When a load arrives, open **Stock Inward**. Record its gate pass, party, commodity, location, bag count, and weights. Save the entry and print the gate pass if the driver needs a copy.
3. Use **Stock Outward** when goods leave. Record the release against the party and commodity. The ledger shows both movements so the remaining bags can be checked against stock on site.
4. At closing time, open **Reports**. Set From Date and To Date to the same day to print that day's inward or outward register. Use Stock Summary to follow the opening balance, receipts, releases, and closing balance over a longer period.

## Reading the reports

- **Labour Report** uses the price per bag saved on each inward or outward entry. Eight bags at ₹2.75 produce an amount of ₹22.00. Older entries show a dash until a price is entered through Edit. A recorded price of zero shows ₹0.00.
- **Stock Summary Report** starts with the party. Choose a commodity it currently holds, then narrow the report to a matching warehousing company and storage location. The selected location applies to the opening balance as well as movements in the date range.
- **Inward Report** and **Outward Report** list party, commodity, warehousing company, storage location, and date. The **Party Ledger** shows gate pass number, date, bags, weight, and kanta weight for each movement. For a release, the reference comes from its outward number.

## Desktop edition

The installed app runs offline in its own window and keeps a separate local register for each OS user. Each computer can run its own copy. A shared multi-PC database is outside this edition.

- **Windows (64-bit Intel/AMD)** — Run the setup EXE. Once installed, open the app from the Start menu.
- **Mac** — Choose the Apple Silicon or Intel download that matches **About This Mac**. For the ZIP distribution, unzip it and drag the app into Applications. For a DMG distribution, open the disk image and drag the app into Applications.

Customers can run the installers without Python, Node.js, or Microsoft Excel. On first use, enter the business name and contact details under **Masters → Print Settings**. To move browser records into the desktop app, download a JSON backup from the browser and import it under **Tools → Export / Import** in the desktop app.

## Invoices

Under **Invoices**, enter a unique invoice number, a date, a party, and one or more lines with a description, whole quantity, and unit price. The app calculates rupee amounts to the paise. Saved invoices can be edited and printed. Invoice entry bills the party independently of inward and outward stock movements. The current invoice format has no tax breakdown or electronic tax filing.

## Excel and backups

In the desktop edition, saving an entry, editing it, or restoring data automatically updates the workbook and recovery files in your Documents folder. To find the exact location, choose **Tools → Export / Import → Open backup folder**.

| File | Use |
| --- | --- |
| Current Excel workbook (`.xlsx`) | Read the inward register, outward register, invoice totals, invoice lines, and party directory in Excel. |
| Full recovery file (`.json`) | Restore the entire database, including masters, settings, records, and invoices. |
| `Daily/YYYY-MM-DD.xlsx` and `.json` | The latest snapshot written during that local calendar day. Previous days remain available. |

The desktop database is the working copy. Enter corrections in the app; the next backup regenerates the workbook. If Excel locks the file, close it. The app displays a warning and retries automatically, or you can click **Back up now**. The database lives in your OS user profile; the backup directory is outside the installation. A backup on the same drive is useful for recovery; copy a dated JSON file to another drive for protection against disk loss.

Use **Choose File & Import** to merge a backup. **Full restore** replaces the local register, so export its current contents before restoring an older day. Browser installations also support JSON export and import. Automatic folder backups in the browser require a supported folder picker and write permission.

## Build the desktop edition

Install Node.js 24 and run `npm ci`, then `npm test`. Use `npm start` for development. Run `npm run build:win` on Windows for NSIS setup, or `npm run build:mac` on macOS for Apple Silicon and Intel DMGs. Packaging outputs are written under `dist/`. Electron Builder can sign production releases when the publisher supplies the relevant Windows and Apple signing credentials and Apple notarization configuration.

## Run the browser edition locally

On a Mac with Python 3 installed, unzip the project and double-click the included `.command` launcher in Finder. It starts the local server and opens Safari. Keep its Terminal window open while using the app. If the window reports an error, its message explains what needs attention.

You can also start the server from Terminal. From the folder containing `index.html`, run:

```sh
python3 -m http.server 3000 --bind 127.0.0.1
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
| `src/ledger/` and `src/stock/` | Party history and stock balances |
| `src/reports/` | Movement, labour, weighing, stock, and trolley reports |
| `src/masters/` | Party, commodity, company, storage location, labour, rate, and print settings |
| `src/rent/` and `src/data/` | Rent calculations and data export and restore |

The native application and Excel writer live in `desktop/`. Invoice entry is in `src/invoices/`.
