// Pages people wrote: guides, forum threads, recipes and videos. The advice is real and matches how the bench works.
/* How-to guides: address | title | picture | search words | first line | steps (heading: detail) | tip | made from part of the game */
const G = (id, t, e, k, d, steps, tip) => ({ id, t, e, k, d, steps: steps.map(s => { const i = s.indexOf(': '); return [s.slice(0, i), s.slice(i + 2)]; }), tip });
export const GUIDES = [
  G('install-windoze-from-usb', 'How to install Windoze 11 from a USB stick', 'film/stick', 'windows install new pc no operating system bootable usb no bootable device setup stick laptop put windows on', 'A new PC has no system on it. You make a USB stick on another computer, then start the new PC from it.', [
    'Get a stick: You need one of 8 GB or more. Everything on it will be wiped.',
    'Open the download page: On a working computer, go to macrosoft.com and find “Download Windoze 11”. Check the address, because there are fakes.',
    'Get the tool: Under “Create installation media”, press Download now. You get a small program called the Media Creation Tool.',
    'Run it: Open the file, accept the terms and keep the recommended language and edition.',
    'Choose the stick: Plug it in, pick “USB flash drive”, and choose it from the list. If the list is empty, press Refresh.',
    'Wait: The tool downloads Windoze and copies it over. Eject the stick when it says it is ready.',
    'Move it to the new PC: Push the stick into a USB socket and turn the PC on. Press a key when it asks you to.',
    'Follow the setup: Choose your language, say you don’t have a product key if you don’t, pick the empty drive and press Install.',
    'Take the stick out: The PC restarts by itself. Pull the stick out then, or it may start setup all over again.'], 'You don’t need a product key to install it. You can add one later in Settings.'),
  G('build-a-pc', 'How to build a PC', 'setups/slate', 'build pc computer first build order assemble parts beginner make a gaming pc', 'It is mostly plugging things in the right way round. Set aside an afternoon and a magnetic screwdriver.', [
    'Check that it all fits: The socket on the board has to match the processor, and the graphics card has to be shorter than the case allows.',
    'Processor first: Lift the lever, line up the gold triangle, and let the chip drop in under its own weight. Never push it.',
    'Memory: Push each stick in until both ends click.',
    'Drive: An M.2 drive slides in at an angle and is held down with one tiny screw.',
    'Board into the case: Put the back plate in first, then line the board up with the brass pegs.',
    'Paste and cooler: A pea of paste in the middle. Peel the film off the cooler, press it down, and tighten the screws a little at a time, corner to corner.',
    'Power supply: Plug in the large cable for the board and the smaller one at the top for the processor.',
    'Graphics card: Push it into the long slot until it clicks, screw it down, and give it its own power cable.',
    'First start: Plug the monitor into the graphics card and not into the board. Press the button.',
    'Put a system on it: A new PC has nothing to start from. Make a Windoze stick on another computer.'], 'Touch the bare metal of the case now and then. It gets rid of static.'),
  G('thermal-paste', 'How to put on thermal paste', 'film/paste', 'thermal paste apply cpu pea cross spread how much compound', 'A thin layer is all you need. The cooler does the spreading.', [
    'Clean both sides: Wipe off any old paste with a cloth and a little rubbing alcohol. Let it dry.',
    'Put on a pea: One blob the size of a pea in the middle of the metal lid.',
    'Peel the film: Check the bottom of the cooler for a clear plastic film. There nearly always is one.',
    'Press straight down: Don’t slide or lift it, or you will let air in.',
    'Tighten in turns: A few twists on each screw, moving from corner to corner.'], 'If you take the cooler off again, clean it and start with fresh paste.'),
  G('choose-a-graphics-card', 'How to choose a graphics card', 'film/card', 'which gpu graphics card buy best choose 1080p 1440p 4k budget', 'Start with your screen and your budget, and leave the brand until last.', [
    'Look at your monitor: At 1080p a middling card is plenty. At 1440p you want a stronger one. 4K needs the big ones.',
    'Compare frames: Look up the games you play, not the ones on the box. PartPecker shows every card side by side.',
    'Measure the case: Long cards are over 350 mm. Check the number for your case.',
    'Check the power supply: Add up the parts and leave about a fifth spare.',
    'Match the processor: A very fast card with a slow processor will spend its life waiting.'], 'Last year’s card at a lower price is often the best buy.'),
  G('choose-a-power-supply', 'How to choose a power supply', 'film/psu', 'psu watts how many watts power supply 650 750 850 1000 calculator', 'It feeds everything, so this is the wrong place to save ten pounds.', [
    'Add up the parts: Take the watts for the processor and graphics card, then add 60 for the rest.',
    'Leave some spare: Multiply by 1.2. That is the smallest size to look at.',
    'Check the cables: Your graphics card needs its own. Big new ones use a small 16-pin plug.',
    'Look at the badge: Bronze is fine and Gold is better. It means less heat and usually less noise.',
    'Never open one: The parts inside can stay charged for a long time, even when it is unplugged.'], 'A build with an RTZ 5090 wants at least 1,000 watts.'),
  G('make-a-pc-quieter', 'How to make a PC quieter', 'film/tower', 'noise loud fan noise quiet silent hairdryer', 'Find the loudest part and deal with that. Fixing anything else makes hardly any difference.', [
    'Listen: Put your ear near each fan in turn. Graphics cards and small coolers are the usual suspects.',
    'Clean it: Dust makes fans work harder.',
    'Use larger fans: A big fan moves the same air at a lower speed, so it makes less noise.',
    'Let it breathe: More air through the case means every fan can slow down.',
    'Swap the hard drive: An SSD makes no sound at all.'], 'Rubber feet stop the desk from humming along.'),
  G('pc-wont-turn-on', 'How to fix a PC that won’t turn on', 'film/dark', 'pc not turning on dead no power wont start broken nothing happens', 'It is almost always a cable or a switch.', [
    'Check the switch: There is one on the back of the power supply. The line means on and the circle means off.',
    'Check the wall: Try something else in the same socket.',
    'Check the big cable: The 24-pin plug on the board needs a firm push until it clicks.',
    'Check the one at the top: The processor has its own power cable. It is easy to miss behind the cooler.',
    'Check the front buttons: The tiny lead for the power button goes on two pins at the bottom right of the board.',
    'Start with less: Take everything out except the processor, one stick of memory and the power supply, and add parts back one by one.'], 'If the lights come on but the screen is black, see “How to fix a PC with no picture”.'),
  G('no-picture', 'How to fix a PC with no picture', 'film/rear', 'no display no signal black screen monitor blank fans spin', 'The fans spin, the lights glow and the screen says No signal. Try these in order.', [
    'Look at the back: Your monitor must be plugged into the graphics card, low down, and not into the board near the top.',
    'Push the memory in: Take the sticks out and put them back until both ends click. This fixes more PCs than anything else.',
    'Push the card in: It should click, and its power cable should be all the way home.',
    'Look at the little lights: Many boards have four that say CPU, DRAM, VGA and BOOT. The one that stays on is the problem.',
    'Read the screen: If it says there is nothing to start from, the PC works. It just needs a system. Make a Windoze stick.'], 'Wait two minutes on the first start. New memory can take that long to settle in.'),
  G('memory-profile', 'How to turn on the memory profile', 'film/ram', 'xmp expo docp ram speed slow memory bios enable', 'Fast memory runs slowly until you tell the board to use its profile.', [
    'Start the PC: Press Delete or F2 over and over as it turns on.',
    'Find the setting: It is called XMP, EXPO or Memory profile, and is normally on the first page.',
    'Turn it on: Choose Profile 1.',
    'Save and leave: F10 on most boards. The PC restarts.',
    'Check it: Open Task Manager, then Performance, then Memory. The speed should match the box.'], 'On the bench, use the “Turn on memory profile” button on the first start.'),
  G('get-more-fps', 'How to get more frames per second', 'film/red', 'fps boost low fps lag stutter make my pc computer faster speed up games performance slow', 'Cheapest things first.', [
    'Turn down shadows: They cost the most and you notice them the least.',
    'Then the resolution scale: Going from 100% to 85% is hard to see and easy to feel.',
    'Update the driver: Get it from the maker of your graphics card and nowhere else.',
    'Check the heat: A processor above 90 °C slows itself down. Look for the plastic film, dust, and fans that face the wrong way.',
    'Check the memory: Turn on its profile, and use two sticks.',
    'Then spend money: A new graphics card does more for games than anything else you can buy.'], 'Close Croma. You know why.'),
  G('change-wallpaper', 'How to change the wallpaper in Windoze 11', 'setups/violet', 'background desktop picture theme personalise change wallpaper windows aesthetic', 'Twelve come with it, and any picture of your own will do.', [
    'Open Personalisation: Right-click an empty part of the desktop and choose Personalise.',
    'Pick one: Click a wallpaper. The desktop changes at once.',
    'Use your own: Draw something in Paint or take a photo of your PC in Snippet, save it, then open it in Photos and choose Set as background.'], 'Pick the accent colour to match. It is on the same page.'),
  G('dark-mode', 'How to turn on dark mode in Windoze 11', 'setups/blackout', 'dark theme black desktop make windows dark night light eyes', 'It turns every window dark, and most websites with them.', [
    'Open quick settings: Click the Wi-Fi and sound symbols at the bottom right.',
    'Press Dark mode: It is one of the tiles. Press it again to go back.',
    'Try Night light too: It makes the screen warmer, which is kinder to your eyes in the evening.'], 'Both are in Settings as well, under Personalisation and Display.'),
  G('snap-windows', 'How to put two windows side by side', 'film/tool', 'split screen snap layout windows side by side multitask half screen', 'Windoze fits windows together for you.', [
    'Drag one to the edge: Pull a window by its title bar to the left or right side of the screen and let go.',
    'Or use the square: Hold the pointer over the middle button at the top right of a window and pick a layout.',
    'See everything at once: The task view button next to Search shows all of your windows.'], 'Drag a window to the top of the screen to make it fill the whole thing.'),
  G('get-a-deleted-file-back', 'How to get a deleted file back', '🗑️', 'recover restore deleted file undo recycle bin lost', 'Deleted files wait in the Recycle Bin until you empty it.', [
    'Open the bin: Double-click the Recycle Bin on the desktop.',
    'Find the file: The newest ones are at the top.',
    'Restore it: Right-click it and choose Restore. It goes back to where it came from.'], 'Once the bin has been emptied, it is gone.'),
  G('photo-of-your-pc', 'How to take a photo of your PC', 'film/blue', 'screenshot snip picture photo capture screen take', 'Snippet photographs the machine you built, from five sides.', [
    'Open Snippet: Search for it from the taskbar.',
    'Choose a side: The whole PC, the inside, the side, the front or the back.',
    'Crop it: Drag across the part you want and press Crop.',
    'Save it: It goes into Pictures, and you can make it your wallpaper.'], 'Turn the lights on first. They are in Rigmate.'),
  G('check-your-specs', 'How to see what is in your PC', 'film/none', 'what specs do i have graphics card check system information task manager about', 'Four quick ways.', [
    'Ask Goggle: Type “my specs” into the search box.',
    'Open Settings: System, then About.',
    'Open Task Manager: Right-click the taskbar, choose Task Manager, and look at Performance.',
    'Open Rigmate: It lists every part and shows how warm they are.'], 'You can also look through the glass.'),
  G('get-games', 'How to get Steem and install games', 'royale', 'install steem steam games download play where get games app', 'Everything on Steem is free on this computer.', [
    'Go to steem.shop: Press Download Steem.',
    'Run the installer: It lands in Downloads. Open it and press Next.',
    'Pick a game: Open Steem, choose one and press Install. Large games take longer and need more space.',
    'Play: Press the green button, or use the icon on your desktop.'], 'Duskdelve isn’t on Steem. It comes from the Minecroft Launcher.'),
  G('get-duskdelve', 'How to install the Minecroft Launcher and Duskdelve', 'mine', 'minecraft minecroft download install launcher block game duskdelve', 'The launcher comes from Macrosoft’s own website.', [
    'Go to macrosoft.com/minecroft: Press Download for Windoze.',
    'Run the installer: It is called MinecroftInstaller.exe.',
    'Open the launcher: Press Install, wait, then Play.',
    'Survive: Pick up branches and flint first, and make a light before it gets dark.'], 'You can play as a builder instead, with everything free and nothing trying to eat you.'),
  G('spot-a-fake-website', 'How to spot a fake website', '🎣', 'scam fake website phishing virus safe is this site safe popup you have won', 'Fakes are in a hurry and want you to be too.', [
    'Read the address slowly: The part just before the first single slash is what counts. macrosoft.com is real. macrosoft.com.free-windoze.biz is not.',
    'Look at the buttons: Three big green Download buttons means none of them is the one you want.',
    'Mistrust a countdown: Nobody honest gives you 59 seconds.',
    'Go to the maker: Type the address of the company yourself instead of following a link.',
    'Listen to your browser: If the page goes red and says Dangerous site, go back.'], 'If you typed a password into one, change it straight away and tell somebody.'),
  G('strong-password', 'How to make a strong password', '🔑', 'password strong safe 2fa security account hacked', 'Long beats complicated.', [
    'Use three random words: Not a phrase, and not your pet.',
    'Use it once: Every account gets its own.',
    'Let something remember it: A password manager is safer than a sticky note.',
    'Turn on the second step: A code from your phone stops nearly everybody who has your password.'], 'Never give your password to anyone who rings, emails or messages you. Real companies don’t ask.'),
  G('clean-a-pc', 'How to clean a PC', 'film/pump', 'dust clean dusty air compressed filter', 'Twice a year is plenty. Once a year is better than most people manage.', [
    'Turn it off and unplug it: Then press the power button once to use up what is left.',
    'Take it outside: You will see why.',
    'Hold the fans still: Put a finger on the blades so they don’t spin while you blow.',
    'Blow from the inside out: Short bursts of air, with the can upright.',
    'Rinse the filters: Let them dry completely before they go back.'], 'Don’t use a vacuum cleaner on the parts. It can build up static.'),
  G('tidy-desk', 'How to make your desk look good', 'setups/sunlit', 'desk setup gaming setup ideas aesthetic room led lights cable tidy ideas decorate', 'The setups people share all do the same few things.', [
    'Hide the cables: A tray under the desk and a few ties do more than any gadget.',
    'Light the wall and not your eyes: A soft strip behind the monitor makes the whole room calmer.',
    'Pick two colours: White and wood. Black and one bright colour. Then stop.',
    'Add one living thing: A plant that survives neglect is best.',
    'Use a large mat: It pulls the keyboard and mouse together.',
    'Leave some of it empty: That is the bit people notice.'], 'On the title screen of this game you can switch between nine desks.'),
  G('learn-to-code', 'How to start learning to code', 'film/keys', 'coding programming learn python scratch javascript beginner make a game', 'Make something small and silly. Then make it slightly less small.', [
    'Pick one language: Scratch if you like dragging blocks, Python if you like typing.',
    'Copy something that works: Then change one thing and see what breaks.',
    'Make a game about anything: Guess the number is a fine first one.',
    'Read the error: It usually tells you which line. It is trying to help.',
    'Show someone: Explaining it is how you find out you didn’t understand it.'], 'Every game on this computer is made of JavaScript.'),
  G('revise-for-a-test', 'How to revise for a test', '📚', 'revision study homework exam test gcse learn remember school', 'Testing yourself works far better than reading it again.', [
    'Close the book: Write down everything you remember, then check what you missed.',
    'Do a little, often: Twenty minutes on four days beats eighty minutes on one.',
    'Mix it up: Switching subjects feels harder and sticks better.',
    'Teach it: Explain it to a parent, a friend or a cat.',
    'Sleep: Your brain files things away overnight. Staying up undoes the work.'], 'Revisely has a times table trainer, a flag quiz and a periodic table.'),
];

/* Forum threads on Readit: id | board | title | who | when | votes | text | search words | replies [who, votes, text] */
const T = (id, r, t, by, at, v, p, k, ...a) => ({ id, r, t, by, at, v, p, k, a });
export const THREADS = [
  T('no-windoze', 'benchbuilds', 'Finished my first build and it says there’s no system to start??', 'pea_sized_blob', '4 hours ago', 1204, 'Everything lights up, the fans spin, and then it just sits there and tells me nothing is installed. Did I break it?', 'no bootable device no operating system new pc windows install usb', ['cableTiesForever', 2310, 'You didn’t break it. A new PC is empty. Get a USB stick and a working laptop, go to macrosoft.com, download the Media Creation Tool, and it’ll put Windoze on the stick for you.'], ['third_time_usb', 988, 'Then stick it in the new PC, turn it on, and press a key when it asks. Twenty minutes, tops.'], ['pea_sized_blob', 640, 'It worked!! It’s asking me if I want to finish setting up my PC. I just did??'], ['Martin_from_repairs', 512, 'It will ask you that for the rest of your life.']),
  T('no-picture', 'benchbuilds', 'New graphics card, no picture. Fans spin. Please help', 'gale_owner', '7 hours ago', 866, 'Checked everything twice. The monitor says No signal. The card was not cheap and I am trying to stay calm.', 'no display black screen no signal monitor', ['slot_one', 3120, 'Is the monitor plugged into the card, or into the board?'], ['gale_owner', 2904, '…'], ['gale_owner', 4417, 'I would like to delete my account.'], ['slot_one', 1877, 'We’ve all done it. Welcome.']),
  T('how-much-ram', 'benchbuilds', 'Is 16 GB of memory still enough?', 'twin_sticks', 'Yesterday', 431, 'Mostly games, a bit of homework, and about forty Croma tabs because I’m not a monster.', 'ram memory 16gb 32gb enough', ['frames_per_bacon', 702, 'For games, yes. 32 is comfortable, and it isn’t much more. Get two sticks either way.'], ['quiet_study', 388, 'And turn the memory profile on. Half the people asking this are running at the slow speed.'], ['twin_sticks', 120, 'I have just checked. I was running at the slow speed.']),
  T('royzon-or-ltell', 'benchbuilds', 'Royzon or Ltell for games?', 'socket_wrench', 'Yesterday', 978, 'Building from nothing, so I can pick any board. Mostly games, sometimes video.', 'amd intel ryzen core cpu processor best gaming which', ['x3d_enjoyer', 1540, 'Just games: a Royzon 7 9800X3D. Nothing here beats it.'], ['render_goblin', 911, 'If you edit a lot of video, look at the ones with more cores. A Kore i9-13900K chews through that, but it runs hot.'], ['frames_per_bacon', 805, 'Honestly, at 1440p your graphics card decides everything. A Royzon 5 7600 and a better card beats the other way round.']),
  T('rtz-5090', 'benchbuilds', 'Is the RTZ 5090 worth it?', 'wallet_moth', '2 days ago', 2650, 'I know the answer. I just want somebody to say it kindly.', '5090 4090 graphics card worth it price nvidia', ['slot_one', 3980, 'No. It’s magnificent, and no.'], ['ines_was_here', 1722, 'If you’re at 4K and it won’t hurt, enjoy it. Get a 1,000 watt supply, and measure your case. Then measure it again.'], ['wallet_moth', 2210, 'Update: it’s very pretty and I’m eating toast until March.']),
  T('psu-5090', 'benchbuilds', 'What size power supply for a big card?', 'watt_now', '3 days ago', 377, 'Going for an RTZ 4090 or 5090. I have an 850 from my old build.', 'psu watts 1000 1200 850 enough 4090 5090', ['Martin_from_repairs', 654, 'Card plus processor plus 60, then a fifth on top. A 4090 with a middling chip wants about 700. A 5090 build comes out near 900, so buy the 1,000.'], ['watt_now', 98, 'So the 850 is all right for the 4090?'], ['Martin_from_repairs', 210, 'With most chips, yes. Not with the 5090.']),
  T('hairdryer', 'benchbuilds', 'My PC sounds like a hairdryer', 'beatrix_b', '3 days ago', 590, 'I can hear it from the garden. It only does it in games.', 'loud noise fan noisy quiet', ['quiet_study', 811, 'Start with the processor cooler. Small ones have to spin fast. A tall one with a slow fan is a different world.'], ['cableTiesForever', 420, 'And check the front of the case. If it’s a solid sheet of glass, the fans are breathing through a straw.'], ['beatrix_b', 355, 'Fitted a big Noctuo. I can hear the clock now. I didn’t know we had a clock.']),
  T('film', 'benchbuilds', 'Left the plastic on my cooler. For three years', 'hot_one', '5 days ago', 7421, 'That’s it. That’s the post.', 'film cooler plastic hot cpu temperature 90 degrees', ['slot_one', 5120, 'Sorry for your loss of about 38 degrees.'], ['x3d_enjoyer', 2034, 'You were in the newspaper!'], ['hot_one', 3100, 'They printed my picture. The printer worked first time. I’m having a strange week.']),
  T('too-much-paste', 'benchbuilds', 'I think I used too much paste', 'whole_tube', '6 days ago', 1290, 'It came out of the sides when I tightened it. Is this a disaster?', 'thermal paste too much spilled', ['pea_sized_blob', 760, 'It isn’t. Most paste doesn’t carry electricity. Wipe up what you can see with a bit of rubbing alcohol.'], ['Martin_from_repairs', 902, 'Too much is better than none. But the tube is meant to last you a few builds.']),
  T('fans', 'benchbuilds', 'Which way do fans blow? I have two chances and I’ll get it wrong', 'spin_doctor', '1 week ago', 648, 'There’s an arrow on some of them, but not on mine.', 'fan direction airflow intake exhaust which way', ['cableTiesForever', 1405, 'Air goes in the open side and comes out of the side with the bars across it. Front and bottom pull in. Top and back push out.'], ['spin_doctor', 610, 'So I had two chances and got both wrong. Impressive, really.']),
  T('used-card', 'benchbuilds', 'Is it safe to buy a used graphics card?', 'second_hand_gale', '1 week ago', 402, 'There’s an RTZ 3080 near me for a good price.', 'used second hand gpu 3080 buy', ['frames_per_bacon', 588, 'Usually, yes. Ask to see it running a game first, listen for rattling fans, and meet somewhere public with a grown-up if you’re young.'], ['slot_one', 301, 'And check your power supply. That card draws 320 watts.']),
  T('ssd-or-hdd', 'benchbuilds', 'SSD or hard drive?', 'forty_years_of_photos', '2 weeks ago', 219, 'I have a lot of photographs and not a lot of patience.', 'ssd hdd hard drive storage nvme which', ['quiet_study', 377, 'SSD for Windoze and your games. Add a hard drive if you need several terabytes for not much money.'], ['forty_years_of_photos', 142, 'It starts before I’ve sat down. What was I doing with my mornings?']),
  T('product-key', 'windoze', 'Do I need a product key to install Windoze 11?', 'keyless', '1 day ago', 733, 'Setup is asking for one and I’m stuck.', 'product key windows licence activate free without key', ['third_time_usb', 1218, 'Press “I don’t have a product key” near the bottom. It installs and works. You can’t change a few settings until you add one.'], ['keyless', 402, 'It was right there. In small writing. Of course it was.']),
  T('name-your-pc', 'benchbuilds', 'What did you name your PC?', 'christener', '4 days ago', 3345, 'Mine is Gerald.', 'pc names funny name', ['slot_one', 2870, 'Hot Stuff. It was ironic. Now it’s a warning.'], ['quiet_study', 2015, 'Whisper.'], ['wallet_moth', 4102, 'Toast Until March.'], ['Martin_from_repairs', 1660, 'DESKTOP-7Q3KX2V. Like everybody else.']),
  T('rate-my-setup', 'desksetups', 'White desk, big window, one plant. Rate my setup', 'morning_view', '9 hours ago', 5120, 'Took a year. The cables go in a tray underneath. The plant is real and I am very proud of it.', 'desk setup white gaming room aesthetic setup ideas', ['sage_wall', 1893, 'The light in the morning must be unreal. What’s on the wall?'], ['blackout', 1204, 'Lovely, but where are the thirty-six LED panels?'], ['morning_view', 2077, 'The sun is my LED panel.'], ['sage_wall', 960, 'All right, that’s good.']),
  T('duskdelve-first-night', 'duskdelve', 'How do I live through the first night?', 'new_burrower', '11 hours ago', 1530, 'I built a house. It was dark inside. I was not alone inside.', 'minecraft first night survive duskdelve tips light', ['lamplighter', 2240, 'They only appear where it’s dim. Put a light in every room, and don’t dig straight down.'], ['foxfriend', 1311, 'Berries. Keep berries. You’ll see why when you meet the fox.'], ['new_burrower', 870, 'I have a fox now. His name is Gerald Two.']),
  T('gridlock-bob', 'gridlock', 'Bob is shouting at me and I don’t know what I did', 'grid_runner', '2 days ago', 1987, 'I was only holding it. I wasn’t even pointing it at him. Mostly.', 'gridlock bob angry tips drone', ['propThrower', 1430, 'Did you point it at him?'], ['grid_runner', 1610, 'Mostly not.'], ['propThrower', 1522, 'He remembers. Buy the drone, and keep your distance.']),
  T('poetry-club', 'dokeydokey', 'How does the club president know what graphics card I have', 'just_a_story_game', '13 hours ago', 4408, 'She asked if it was running warm. It was.', 'doki doki poetry club monika moniqa graphics card creepy', ['lovely_game', 2190, 'Haha. Lovely game. Nothing strange happens in it.'], ['just_a_story_game', 2650, 'She knows my name.'], ['lovely_game', 3011, 'You typed your name in when you set up the computer.'], ['just_a_story_game', 3720, 'I didn’t type in “lovely_game”. Who are you?']),
];

/* Recipes on NomNom: id | title | picture | time | makes | search words | ingredients | steps */
const N = (id, t, e, m, for_, k, i, s) => ({ id, t, e, m, for_, k, i, s });
export const FOOD = [
  N('pancakes', 'Easy pancakes', '🥞', 20, '8 pancakes', 'pancake batter flour egg milk shrove tuesday', ['100 g plain flour', '2 eggs', '300 ml milk', 'A little oil or butter for the pan', 'Lemon and sugar to serve'], ['Whisk the flour, eggs and milk until smooth. Leave it for ten minutes if you can wait.', 'Heat a little oil in a frying pan over a medium heat.', 'Pour in just enough to cover the bottom, and tilt the pan so that it spreads.', 'Cook for about a minute until the edges lift, then flip it and do the other side.', 'Eat the first one yourself. The first one always goes wrong.']),
  N('cheese-toastie', 'Cheese toastie', '🧀', 10, '1 toastie', 'cheese toast grilled cheese sandwich snack', ['2 slices of bread', 'Butter', 'A handful of grated cheddar', 'Mustard, if you like it'], ['Butter the outside of both slices.', 'Put the cheese inside, with the buttered sides facing out.', 'Fry over a medium heat for about three minutes each side, pressing down gently, until golden.', 'Wait a minute before you bite it. Melted cheese is hotter than your processor.']),
  N('cookies', 'Chocolate chip cookies', '🍪', 30, '12 cookies', 'cookie biscuit chocolate chip baking', ['120 g soft butter', '75 g light brown sugar', '75 g caster sugar', '1 egg', '1 tsp vanilla extract', '180 g plain flour', '½ tsp bicarbonate of soda', '¼ tsp salt', '150 g chocolate chips'], ['Heat the oven to 180 °C, or 160 °C with a fan.', 'Beat the butter and both sugars until pale, then beat in the egg and vanilla.', 'Stir in the flour, bicarbonate of soda and salt, then the chocolate.', 'Put 12 balls on two lined trays, well apart.', 'Bake for 10 to 12 minutes. They should look slightly too soft.', 'Leave them on the tray for five minutes.']),
  N('tomato-pasta', 'Tomato pasta', '🍝', 20, '2 people', 'pasta tomato sauce spaghetti dinner easy', ['200 g pasta', '1 tbsp olive oil', '2 cloves of garlic, chopped', '1 tin of chopped tomatoes', 'A pinch of sugar and salt', 'Cheese for the top'], ['Boil the pasta in salty water for as long as the packet says.', 'Meanwhile, warm the oil and garlic in a pan for a minute. Don’t let it go brown.', 'Add the tomatoes, sugar and salt, and let it bubble gently for ten minutes.', 'Drain the pasta, keeping half a cup of the water.', 'Mix it all together with a splash of that water, and add the cheese.']),
  N('scrambled-eggs', 'Scrambled eggs', '🍳', 5, '1 person', 'eggs scrambled breakfast toast', ['2 eggs', '1 tbsp milk', 'A knob of butter', 'Salt and pepper', 'Toast'], ['Whisk the eggs and milk with a pinch of salt.', 'Melt the butter over a low heat and pour the eggs in.', 'Stir slowly until they are nearly set.', 'Take the pan off the heat early. They carry on cooking on the plate.']),
  N('banana-bread', 'Banana bread', '🍌', 70, '10 slices', 'banana bread cake loaf overripe', ['3 very ripe bananas', '100 g soft butter', '150 g sugar', '2 eggs', '200 g self-raising flour', '1 tsp baking powder'], ['Heat the oven to 180 °C, or 160 °C with a fan, and line a loaf tin.', 'Mash the bananas. The browner they are, the better it tastes.', 'Beat the butter and sugar, then the eggs, then the bananas.', 'Fold in the flour and baking powder.', 'Bake for about 50 minutes, until a skewer comes out clean.']),
  N('flapjacks', 'Flapjacks', '🍯', 35, '12 squares', 'flapjack oats syrup snack', ['250 g porridge oats', '125 g butter', '125 g light brown sugar', '3 tbsp golden syrup'], ['Heat the oven to 180 °C, or 160 °C with a fan, and line a small square tin.', 'Melt the butter, sugar and syrup together in a pan.', 'Stir in the oats and press it all into the tin.', 'Bake for 20 to 25 minutes, until golden at the edges.', 'Cut it while it is warm. Take it out when it is cold.']),
  N('pizza', 'Pizza from scratch', '🍕', 90, '2 pizzas', 'pizza dough margherita homemade base', ['300 g strong bread flour', '1 tsp dried yeast', '1 tsp salt', '1 tbsp olive oil', '200 ml warm water', 'Tomato sauce and mozzarella'], ['Mix the flour, yeast and salt, then add the oil and water.', 'Knead it for eight minutes, until it is smooth and springy.', 'Cover it and leave it somewhere warm for an hour. The top of a gaming PC is about right.', 'Heat the oven as hot as it goes, with a tray inside.', 'Roll out two thin circles, add sauce and cheese, and slide them onto the hot tray for eight to ten minutes.']),
  N('hot-chocolate', 'Proper hot chocolate', '☕', 8, '2 mugs', 'hot chocolate cocoa drink winter', ['400 ml milk', '60 g dark chocolate, chopped', '1 tbsp cocoa powder', '1 tbsp sugar', 'Marshmallows'], ['Whisk the cocoa and sugar with a splash of the milk to make a paste.', 'Add the rest of the milk and warm it gently.', 'Take it off the heat, and whisk in the chocolate until it melts.', 'Add marshmallows. Keep it away from the keyboard.']),
];

/* Videos on ViewTube. A picture from img, or scenes made of a picture and a line. */
const V = (id, t, by, n, at, len, c, k, scenes, talk) => ({ id, t, by, n, at, len, c, k, scenes, talk });
export const FILMS = [
  V('usb', 'Install Windoze 11 from a USB stick (new PC)', 'Bench Basics', '1.8M', '3 months ago', '1:00', ['#0b5aa8', '#6fc1f2'], 'windows install usb bootable stick new pc how to', [['film/none', 'New PC, no Windoze. That’s normal.'], ['film/page', 'On another computer, go to macrosoft.com.'], ['film/tool', 'Download the Media Creation Tool and run it.'], ['film/side', 'Plug in a stick. 8 GB or more. It gets wiped.'], ['film/stick', 'When it’s ready, eject it and move it over.'], ['film/boot', 'Turn the PC on. Press a key when it asks.'], ['film/key', 'No key? Press “I don’t have a product key”.'], ['setups/sunlit', 'Take the stick out when it restarts. Done.']], [['third_time_usb', 'Better than the four hour one.'], ['keyless', 'The product key bit saved me.'], ['Martin_from_repairs', 'I send this to everyone. Everyone still rings me.']]),
  V('build', 'Build a PC in one minute', 'Bench Basics', '4.1M', '5 months ago', '1:00', ['#2b2f38', '#c78a4a'], 'build pc guide first gaming computer how to', [['film/chip', 'Processor: line up the triangle. Don’t push.'], ['film/ram', 'Memory: push until it clicks.'], ['film/drive', 'Drive: one tiny screw. Don’t drop it.'], ['film/paste', 'Paste: a pea. Peel the film. Yes, that film.'], ['film/cables', 'Power: two cables on the board. One on the card.'], ['film/rear', 'Monitor goes in the card and not the board.'], ['film/stick', 'Then put Windoze on it from a stick.']], [['pea_sized_blob', 'I paused this 340 times and it worked.'], ['slot_one', '“Yes, that film.” I felt that.']]),
  V('paste', 'I tried 5 thermal paste shapes so you don’t have to', 'Warm Takes', '2.6M', '1 year ago', '0:45', ['#5a2c22', '#f2a65a'], 'thermal paste pattern pea cross line test how much', [['film/paste', 'Pea. 61 degrees.'], ['paint', 'Cross. 61 degrees.'], ['notes', 'A line. 61 degrees.'], ['beat', 'A smiley face. 61 degrees.'], ['steem', 'No paste. 87, and a smell.'], ['ok', 'Use a pea. Go outside.']], [['whole_tube', 'You didn’t test “all of it”.'], ['x3d_enjoyer', 'The smiley face deserved better.']]),
  V('rgb', 'Does RGB make your PC faster? (science)', 'Warm Takes', '3.3M', '8 months ago', '0:45', ['#3a1a6a', '#e0559a'], 'rgb lights faster fps led', [['film/dark', 'No lights: 144 frames.'], ['film/blue', 'Blue: 144 frames.'], ['film/red', 'Red: 144 frames. Felt faster.'], ['film/wave', 'Every colour at once: 144. Neighbour complained.'], ['setups/sunset', 'So no. But look at it.']], [['blackout', 'Red is faster. I won’t be taking questions.'], ['quiet_study', 'I have mine set to off.']]),
  V('cat', 'Cat finds the warm spot on a PC', 'Biscuit Official', '12M', '2 weeks ago', '0:30', ['#6b4a2c', '#f0c98d'], 'cat funny animal pet biscuit', [['pc', 'This is a new computer.'], ['photos', 'This is Biscuit.'], ['pc', 'This is Biscuit’s computer.']], [['Martin_from_repairs', 'She does this at work too.'], ['forty_years_of_photos', 'I have watched this more often than my own wedding.']]),
  V('desk', '9 desk setups, one room. Which one is yours?', 'Tidy Desk Club', '920K', '4 days ago', '0:50', ['#3d4a3a', '#d9c9a4'], 'desk setup tour gaming room aesthetic setups ideas', [['setups/meadow', 'Morning view. White desk, big window.'], ['setups/sunlit', 'Sunlight. Walnut, plants and leaf shadows.'], ['setups/slate', 'White and grey. Calm.'], ['setups/violet', 'Violet. For evenings.'], ['setups/blackout', 'Blackout. You can hardly see it. That’s the point.'], ['setups/mono', 'Black and white.'], ['setups/sunset', 'Sunset. Stay until the end of the day.'], ['setups/blinds', 'Blinds down, panels on.'], ['setups/workshop', 'And the workshop, where it all started.'], ['set', 'Change yours on the title screen.']], [['morning_view', 'I’m in this one!'], ['sage_wall', 'Sunlight wins. Obviously.']]),
];
