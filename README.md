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

## Excel and backups

The forms take over the work of typing the same figures into a spreadsheet. This browser edition keeps its records in IndexedDB and builds spreadsheet-style reports from them. Writing entries directly into an Excel workbook requires a separate integration. The supplied project contains no workbook writer.

For an end-of-day snapshot, open **Export / Import → Download Backup**. The dated JSON file contains the full database as of that moment, including the master records. To bring it back, use **Choose File & Import**. The default import merges records. **Full restore** replaces the current database with the contents of the file.

Automatic folder backup is also supported when a companion local server provides the `/api/backup` endpoint. The packaged desktop version can sync through its Python bridge. This repository contains the browser application. When running it on its own, use the downloadable JSON backup.

## Run locally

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
