# Rigwright

A PC building game that runs in your browser. Take off the side panel, fit the parts, drive every screw, squeeze the thermal paste and run the cables. Put the system on it with a USB stick you make on the laptop. Then use the computer you built: it has its own desktop, web browser, game store and ten games.

![A white gaming PC on a desk in late sunlight, next to a monitor and a keyboard](img/setups/sunlit.webp)

**[Play it online](https://claude.ai/artifact/EPsmHba6aKMsnEN63zah8T)**

## What you can do

- **Do jobs for eight clients.** Each job can be done in three ways, from easy to hard, and lots of different PCs work for each one. Parts that can finish the job have a green tick in the shop.
- **Build freely** with no budget, and change the setup around you. There are nine desks, from a sunny window to a dark room with neon.
- **Use the computer.** Search the web, draw, take photos of your PC, change every setting, and install games from the store.

## Play this copy

1. Press the green **Code** button, then **Download ZIP**, and unzip the whole folder.
2. Install Python from [python.org](https://www.python.org/downloads/) if you don't have it.
3. Double-click `play.py`, or run `python play.py`. The game opens in your browser.

Opening `index.html` by double-clicking does not work, because browsers block games made of many files unless a web server hands them over. `play.py` is that server, and only your own computer can reach it.

You need the internet, because the 3D library (three.js) and the fonts load from the web. Saves live in your browser, so builds from the online page do not carry over.

## What is in here

| Folder | What it holds |
| --- | --- |
| `js`, `css`, `img` | The PC building game, the computer inside it and its apps |
| `rooms` | The nine desks, with their light already worked out |
| `js/delve` | Duskdelve, the block survival game |
| `gridlock` | Gridlock, a sandbox shooter that also runs by itself at `/gridlock/` |
| `models` | The 3D parts, the laptop, the mouse and the USB stick |

There is nothing to build or install. The files are plain JavaScript modules, so you can change one and reload the page. The jobs and all of the parts are in `js/data.js`. `js/solve.js` tries out PCs, so a new job can be checked to make sure that it can be done.

## Who made the 3D models

Many of the parts are real models that other people shared. Some were resized, recoloured or simplified to fit the game.

| Model | By | Licence |
| --- | --- | --- |
| [ASUS ROG GeForce RTX 4090 v2.0](https://sketchfab.com/3d-models/asus-rog-geforce-rtx-4090-v20-6f527569f14b4efc94c7072842bd41ac) | MajdyModels | CC BY 4.0 |
| [MSI GeForce RTX 3080 Gaming X Trio](https://sketchfab.com/3d-models/msi-geforce-rtx-3080-gaming-x-trio-now-free-e5356746dcec48f9868164bb9674ab9a) | M E U | CC BY 4.0 |
| [X570 Prime motherboard](https://sketchfab.com/3d-models/x570-prime-motherboard-hq-pbr-25b3659935774b1e9d73d8954be065d8) | Igor.Jop | CC BY 4.0 |
| [CPU Ryzen 5 3600](https://sketchfab.com/3d-models/cpu-ryzen-5-3600-249fb5e8c1e94686a2c2b1cd6df72bc5) | Fochdog | CC BY 4.0 |
| [AMD Wraith Stealth CPU Cooler](https://sketchfab.com/3d-models/free-amd-wraith-stealth-cpu-cooler-ff1e128c191c4f808e60e7a7a523c9cc) | PolyDavid | CC BY 4.0 |
| [Crucial BALLISTIX 8GB DDR4 3600 RAM](https://sketchfab.com/3d-models/crucial-ballistix-8gb-ddr4-3600-ram-black-1fce4935471e46cab6ee57ba140c87f9) | BlackCube | CC BY 4.0 |
| [WD Green 1TB Hard Disk HDD](https://sketchfab.com/3d-models/wd-green-1tb-hard-disk-hdd-e9244f56e0724dd097570e29bae4b7c6) | MG990 | CC BY 4.0 |
| [M.2 SSD](https://sketchfab.com/3d-models/m2-ssd-free-9965ed46375b49ee9b6f13c072fb51b4) | PolyDavid | CC BY 4.0 |
| Screwdriver rawscan | Andrea Spognetta (Spogna) | Free 3D model, says the file |

These also came from Sketchfab, but the files do not say who made them: Corsair RM1000e 1000W PSU, PSU (power supply unit), Motherboards, Procesador o CPU con zócalo, Free Intel CPU, Intel CPU socket, AMD 9800X3D CPU (super low poly), AM4 CPU (free), Gaming computer, ASUS ROG Astral RTX5090 White, Gigabyte RTX 4080 Aero, NVIDIA GeForce RTX 3090 GPU, GeForce RTX 4090 Founders Edition, Computer mouse, HP EliteBook 845 G8 and USB stick. If one of them is yours, please open an issue so it can be credited or taken out.

The people, guns and trees in the games are by [Quaternius](https://quaternius.com), and the treasure chest is by Quaternius or [Kenney](https://kenney.nl), all CC0. Everything in Gridlock is credited in the `CREDITS.txt` and `LICENSE` files inside its folder.

The brand names inside the game are jokes. Rigwright has nothing to do with the real companies.
