# 搵兩餐

A phone-first browser game about running a Hong Kong street-food cart (香港做小販) for 14 days.
Your dad is in hospital, and you have to raise the money for his bill by Day 14.

- **Cook:** tap the stations on your cart to work through each food's prep steps (魚蛋, 雞蛋仔, 臭豆腐, 碗仔翅), then tap a customer to serve them.
- **Plan:** each morning, read the 天文台 forecast, choose which foods to load and which district to sell in.
- **走鬼:** when 食環 shows up, you have a few seconds to pack, then dodge pedestrians in a three-lane chase. Every person you bump raises the chance of being caught.

## Play

Open `index.html` in any browser, or play it on GitHub Pages.
Plain HTML, CSS and JavaScript: no build step, no libraries. Progress saves in the browser (localStorage).

Controls: tap or click everything. In the chase, use the big ◀ ▶ buttons or the left and right arrow keys.

## Tuning

Every price, step count, time and chance is in `data.js` (`CONFIG`). They are first guesses.

## Debug

Add `?debug` to the URL (or tap the title five times) for buttons to add cash, skip a day, unlock everything, and force a 走鬼 during a shift.

## Art

All art is placeholder: CSS shapes, text and emoji.
