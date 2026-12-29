# 搵兩餐

A phone-first browser game about running a Hong Kong street-food cart (香港做小販).
Your dad is in hospital. The run is 4 levels of 3 days each, one district per level (深水埗, 旺角, 尖沙咀, 銅鑼灣), and selling enough in a level pays one installment of his hospital bill. Miss an installment and you replay the level. Level 1 has 32-second shifts; from level 2, shifts are 48 seconds.

- **Cook:** tap the stations on your cart to work through each food's prep steps (魚蛋, 雞蛋仔, 臭豆腐, 碗仔翅), then tap a customer to serve them.
- **Sauce:** from level 2, customers want 辣醬, 甜醬 or both on their 魚蛋 and 臭豆腐. A wrong sauce still sells, but with no tip, and the next customers come a little slower.
- **Plan:** each morning, read the 天文台 forecast, choose which foods to load and which district to sell in.
- **走鬼:** when 食環 shows up, you have a few seconds to pack, then dodge pedestrians in a three-lane chase. Every person you bump raises the chance of being caught. A cart carrying 臭豆腐 or 碗仔翅 is slower, and the chase gets busier each level.

## Play

The start screen has a 中文 / English switch.

Open `index.html` in any browser, or play it on GitHub Pages.
Plain HTML, CSS and JavaScript: no build step, no libraries. Progress saves in the browser (localStorage).

Controls: tap or click everything. In the chase, use the big ◀ ▶ buttons or the left and right arrow keys.

## Tuning

Every price, step count, time and chance is in `data.js` (`CONFIG`). They are first guesses.

## Debug

Add `?debug` to the URL (or tap the title five times) for buttons to add cash, skip a day, unlock everything, and force a 走鬼 during a shift.

## Art

All art is original and drawn in code: flat SVG in `art.js` (foods, customers, officers, the kid, the cart, weather) and CSS for the street and neon shop signs. No image files or emoji.
