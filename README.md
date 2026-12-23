# Ajob (আজব)

Unusual gadgets sold in Bangladesh, and what each shop asks for them. A wall of pictures to look through, the price of the same gadget side by side in every shop that has it, and a bookmark that keeps your finds in your own browser.

Page: https://tanzir71.github.io/ajob/

## How it stays current

One run each week does all of it and pushes the result to `main`. The page is served straight from `main`. There are no workflows in this repo and nothing to install.

1. `scripts/plan.mjs` prints which shop pages to open this week.
2. The pages are read, and every gadget on them is written down as one line: shop, kind, name, price, old price, stock, photo and link.
3. `scripts/merge.mjs` folds the lines into `data/offers.json` and flags prices that halved or doubled.
4. `scripts/build.mjs` decides which offers are the same product and writes `data/catalogue.json`, the one file that the page loads.
5. `scripts/check.mjs` stops a broken week from reaching the page.

## Files

- `data/shops.json`: every shop we know of, with the pages to read and what its robots.txt asks. Add a shop here with the state `not-yet`.
- `data/overrides.json`: choices made by hand. Join two links as the same product, keep two apart, leave one out, or correct a name or a kind.
- `data/offers.json`, `data/catalogue.json`, `data/last-good.json`, `data/weeks/`: written by the scripts. Do not edit them by hand.
- `lib/match.mjs`: decides whether two offers are the same product. It is strict on purpose: a missed match costs a comparison, a wrong one shows a false price.
- `lib/name.mjs` and `lib/page.mjs`: names, filters, order and saves.

## What gets in

Things a curious person would stop at: smart rings, retro handhelds, pixel displays, odd keyboards, pocket printers, e-ink readers, tiny tools, maker kits. Phones, laptops, chargers, cases and plain earbuds stay out. So do vapes, weapons, hidden cameras and medicine.

## Shops

A shop is read only where its robots.txt allows it. A shop that asks this kind of reader to stay out is listed and never opened. Big marketplaces are left out, because their prices come from many private sellers.

Prices are what the shop's page showed on the day in the row. They change, so check the shop before you pay. This page sells nothing, takes no commission and is not run by any shop. Photos load from the shops' own sites. Photos, names and brands belong to their owners.

If you run a shop and want it added, corrected or removed, open an issue.

## Saves

Saves live in the browser's own storage. There is no account and nothing is sent anywhere. "Save to a file" and "Load from a file" move them to another browser.

## Run it locally

```
npm test
npm run check
npm run build
python3 -m http.server
```

Node 20 or later. There are no packages to install.

## Licence

Code: MIT. Fonts: Onest and Hind Siliguri, SIL Open Font License, see `assets/fonts/`. Prices, names and photos belong to the shops and brands.
