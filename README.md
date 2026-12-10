# Warehouse MS

WareHouse MS is a warehouse register for recording what comes in, what goes out, and how much stock each party still holds. The idea came from a familiar end-of-day problem: a gate pass, a stock register, and a spreadsheet can all describe the same load, yet disagree by a few bags. In GodownMS the operator enters the movement once. The party ledger, stock balance, and printable reports all read that entry.

## A day at the godown

1. Set up the parties, commodities, warehousing companies, and their godowns under Masters. Add weighing scales and labour names as needed.
2. When a load arrives, open **Stock Inward**. Record its gate pass, party, commodity, location, bag count, and weights. Save the entry and print the gate pass if the driver needs a copy.
3. Use **Stock Outward** when goods leave. Record the release against the party and commodity. The ledger shows both movements so the remaining bags can be checked against stock on site.
4. At closing time, open **Reports**. Set From Date and To Date to the same day to print that day's inward or outward register. Use Stock Summary to follow the opening balance, receipts, releases, and closing balance over a longer period.

## Reading the reports

- **Labour Report** uses the price per bag saved on each inward or outward entry. Eight bags at ₹2.75 produce an amount of ₹22.00. Older entries show a dash until a price is entered through Edit. A recorded price of zero shows ₹0.00.
- **Stock Summary Report** starts with the party. Choose a commodity it currently holds, then narrow the report to a matching warehousing company and godown. The selected location applies to the opening balance as well as movements in the date range.
- **Inward Report** and **Outward Report** list party, commodity, company, godown, and date. The **Party Ledger** shows gate pass number, date, bags, weight, and kanta weight for each movement. For a release, the reference comes from its outward number.

## Desktop edition

The installed app runs offline in its own window and keeps a separate local register for each OS user. Each computer can run its own copy. A shared multi-PC database is outside this edition.

- **Windows (64-bit Intel/AMD)**: run the setup EXE, then open **GodownMS** from Start. Installation uses your Windows account.
- **Mac**: choose the Apple Silicon or Intel download that matches **About This Mac**. For the ZIP distribution, unzip it and drag **GodownMS.app** into Applications. For a DMG distribution, open the disk image and drag the app into Applications.

Customers can run the installers without Python, Node.js, or Microsoft Excel. On first use, enter the business name and contact details under **Masters → Print Settings**. To move browser records into the desktop app, download a JSON backup from the browser and import it under **Tools → Export / Import** in the desktop app.

## Invoices

Under **Invoices**, enter a unique invoice number, a date, a party, and one or more lines with a description, whole quantity, and unit price. The app calculates rupee amounts to the paise. Saved invoices can be edited and printed. Invoice entry bills the party independently of inward and outward stock movements. The current invoice format has no tax breakdown or electronic tax filing.

## Excel and backups

In the desktop edition, saving an entry, editing it, or restoring data automatically updates the following files under **Documents/GodownMS**:

| File | Use |
| --- | --- |
| `GodownMS.xlsx` | Read the inward register, outward register, invoice totals, invoice lines, and party directory in Excel. |
| `GodownMS.json` | Restore the entire database, including masters, settings, records, and invoices. |
| `Daily/YYYY-MM-DD.xlsx` and `.json` | The latest snapshot written during that local calendar day. Previous days remain available. |

Open **Tools → Export / Import → Open backup folder** to find the files. The desktop database is the working copy. Enter corrections in the app; the next backup regenerates the workbook. If Excel locks the file, close it. The app displays a warning and retries automatically, or you can click **Back up now**. The database lives in your OS user profile; the backup directory is outside the installation. A backup on the same drive is useful for recovery; copy a dated JSON file to another drive for protection against disk loss.

Use **Choose File & Import** to merge a backup. **Full restore** replaces the local register, so export its current contents before restoring an older day. The website continues to offer manual JSON export and import. Automatic desktop file writes run in the installed app.

## Build the desktop edition

Install Node.js 24 and run `npm ci`, then `npm test`. Use `npm start` for development. Run `npm run build:win` on Windows for NSIS setup, or `npm run build:mac` on macOS for Apple Silicon and Intel DMGs. Packaging outputs are written under `dist/`. Electron Builder can sign production releases when the publisher supplies the relevant Windows and Apple signing credentials and Apple notarization configuration.

## Run the browser edition locally

On a Mac with Python 3 installed, unzip the project and double-click **Open GodownMS.command** in Finder. It starts the local server and opens Safari. Keep its Terminal window open while using the app. If the window reports an error, its message explains what needs attention.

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
| `src/masters/` | Party, commodity, company, godown, labour, rate, and print settings |
| `src/rent/` and `src/data/` | Rent calculations and data export and restore |

The native application and Excel writer live in `desktop/`. Invoice entry is in `src/invoices/`.
