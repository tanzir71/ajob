# Ajob (আজব)

Find unusual gadgets sold in Bangladesh, compare what each shop charges, and save favourites in your browser.

**[Open Ajob](https://tanzir71.github.io/ajob/)**

[![The front page of Ajob: photos of gadgets with their lowest price and the number of shops that sell them](docs/wall.png)](https://tanzir71.github.io/ajob/)

- **Browse:** smart rings, retro handhelds, pocket projectors, tiny tools, robot kits and other things you don't see in every shop.
- **Come back:** gadgets that just went on sale lead the feed, and what you have already seen makes way for the rest. What is new since your last visit is marked.
- **Compare:** one gadget, every shop we found it in, the cheapest one in stock on top, and a link to each shop's own page.
- **Save:** press the bookmark. Saves stay in your browser, with no account, and show when a price has changed since you saved.
- **Search and filter:** by gadget, brand or shop, by kind, by price, or by the biggest price gap.

[![One handheld console and its price in six shops](docs/compare.png)](https://tanzir71.github.io/ajob/?g=r36s-retro-handheld-gaming-console)

Prices are read once a week and carry the date they were read. They change, so check the shop's page before you pay. Ajob sells nothing, takes no commission and is not run by any shop.

## Something wrong or missing?

[Open an issue](https://github.com/tanzir71/ajob/issues/new) for a wrong match, a wrong price or a shop to add. If you run a shop and want it corrected or removed, that works too.

## Which shops are read

The [shop list](https://tanzir71.github.io/ajob/?view=shops) shows every shop we know of and whether it is read. A shop is read only where its robots.txt allows it. Big marketplaces are left out, because their prices come from many private sellers.

Phones, laptops, chargers, cases and plain earbuds are left out. So are vapes, weapons, hidden cameras and medicine.

## How it works

A plain web page and a few JSON files, served by GitHub Pages from `main`. No server, no build step, no workflows and no packages to install.

Each week the shop pages are read and the result is pushed to `main`:

1. `scripts/plan.mjs` lists the shop pages to open.
2. Each gadget on them becomes one line: shop, kind, name, price, old price, stock, photo and link.
3. `scripts/merge.mjs` adds the lines to `data/offers.json` and flags prices that halved or doubled.
4. `scripts/build.mjs` groups the same product from different shops and writes `data/catalogue.json`, the file that the page loads.
5. `scripts/check.mjs` stops a broken week from reaching the page.

The feed (`lib/feed.mjs`) gives a gadget that just went on sale the most weight, and that fades over weeks. A clear price drop or a return to stock counts a little. No kind, category or shop may fill the screen. The page then lowers what you have seen, and leans a little to what you open and save. All of that stays in your browser (`lib/visits.mjs`), and the Saved page has a button to forget it.

How new a gadget is comes from the day its shop uploaded the photo and from the week a scan first saw it (`lib/listed.mjs`). Old stock in a shop that is read for the first time does not count as new.

Matching (`lib/match.mjs`) is strict on purpose: a missed match costs a comparison, a wrong one shows a false price.

| File | What it holds |
| --- | --- |
| `data/shops.json` | Every shop, the pages to read and what its robots.txt asks |
| `data/overrides.json` | Corrections made by hand: same product, different product, leave out, rename |
| `data/offers.json`, `data/catalogue.json`, `data/weeks/` | Written by the scripts, not by hand |
| `photos.html` | Tries every photo and lists the ones that do not load |

To run it on your own computer, with Node 20 or later:

```
npm test
npm run check
npm run build
python3 -m http.server
```

## Licence

The code is MIT. The fonts, Onest and Hind Siliguri, are under the SIL Open Font License. Photos load from the shops' own sites, and photos, names and brands belong to their owners.
