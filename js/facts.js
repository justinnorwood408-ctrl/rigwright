// What Goggle knows. Plain facts, one to a line, written for this game. Populations are rounded, in millions.
const rows = (keys, text) => text.trim().split('\n').map(l => Object.fromEntries(l.split('|').map((v, i) => [keys[i], v.trim()])));

/* Countries: name | also called | capital | continent | population | currency | language | something about it */
export const LANDS = rows(['n', 'aka', 'cap', 'in', 'pop', 'cur', 'lang', 'fact', 'flag'], `
United Kingdom|uk britain great britain|London|Europe|69|pound sterling|English|It is made of England, Scotland, Wales and Northern Ireland.|gb
England||London|Europe|58|pound sterling|English|It is the largest country in the United Kingdom.|
Scotland||Edinburgh|Europe|5.5|pound sterling|English, Scots and Scottish Gaelic|Its national animal is the unicorn.|
Wales|cymru|Cardiff|Europe|3.2|pound sterling|English and Welsh|It has more castles for its size than anywhere else in Europe.|
Northern Ireland||Belfast|Europe|1.9|pound sterling|English|The Giant’s Causeway there is made of about 40,000 stone columns.|
Ireland|eire republic of ireland|Dublin|Europe|5.3|euro|English and Irish|Its symbol, the harp, is on its coins.|ie
France||Paris|Europe|68|euro|French|More people visit it each year than any other country.|fr
Germany|deutschland|Berlin|Europe|84|euro|German|It has more than 3,000 kinds of bread.|de
Spain|espana|Madrid|Europe|48|euro|Spanish|Its national anthem has no official words.|es
Portugal||Lisbon|Europe|10|euro|Portuguese|About half of the world’s cork comes from there.|pt
Italy||Rome|Europe|59|euro|Italian|Two tiny countries, Vatican City and San Marino, sit inside it.|it
Netherlands|holland|Amsterdam|Europe|18|euro|Dutch|It has more bicycles than people, and about a quarter of it is below sea level.|nl
Belgium||Brussels|Europe|12|euro|Dutch, French and German|Chips were probably invented there, not in France.|be
Switzerland||Bern|Europe|9|Swiss franc|German, French, Italian and Romansh|Its flag is square.|ch
Austria||Vienna|Europe|9|euro|German|About two thirds of it is covered by the Alps.|at
Poland||Warsaw|Europe|38|zloty|Polish|Marie Curie was born there.|pl
Czechia|czech republic|Prague|Europe|11|Czech koruna|Czech|The word robot comes from a Czech play written in 1920.|cz
Slovakia||Bratislava|Europe|5.4|euro|Slovak|It has more than 6,000 caves.|sk
Hungary||Budapest|Europe|9.6|forint|Hungarian|The Rubik’s Cube was invented there in 1974.|hu
Romania||Bucharest|Europe|19|leu|Romanian|Transylvania, home of the Dracula stories, is a real part of it.|ro
Bulgaria||Sofia|Europe|6.5|euro|Bulgarian|The Cyrillic alphabet was developed there.|bg
Greece||Athens|Europe|10|euro|Greek|It has around 6,000 islands. People live on about 230 of them.|gr
Turkey|turkiye|Ankara|Asia and Europe|86|Turkish lira|Turkish|Its largest city, Istanbul, is on two continents.|tr
Ukraine||Kyiv|Europe|38|hryvnia|Ukrainian|Its flag shows blue sky over yellow wheat.|ua
Russia||Moscow|Europe and Asia|144|rouble|Russian|It is the largest country in the world and has 11 time zones.|ru
Sweden||Stockholm|Europe|11|Swedish krona|Swedish|It turns so much rubbish into heat and power that it brings in more from other countries.|se
Norway||Oslo|Europe|5.6|Norwegian krone|Norwegian|In its far north the summer sun does not set for weeks.|no
Denmark||Copenhagen|Europe|6|Danish krone|Danish|Greenland is part of the Danish kingdom.|dk
Finland||Helsinki|Europe|5.6|euro|Finnish and Swedish|It has about 188,000 lakes and around three million saunas.|fi
Iceland||Reykjavik|Europe|0.4|Icelandic krona|Icelandic|It has no railways, no army and about 130 volcanoes.|is
Estonia||Tallinn|Europe|1.4|euro|Estonian|People there can vote on the internet.|ee
Latvia||Riga|Europe|1.9|euro|Latvian|Around half of it is forest.|lv
Lithuania||Vilnius|Europe|2.9|euro|Lithuanian|Lithuanian is one of the oldest languages still spoken in Europe.|lt
Croatia||Zagreb|Europe|3.9|euro|Croatian|The necktie comes from there.|hr
Serbia||Belgrade|Europe|6.6|Serbian dinar|Serbian|It is one of the world’s biggest growers of raspberries.|rs
Slovenia||Ljubljana|Europe|2.1|euro|Slovene|It has more than 10,000 caves.|si
Albania||Tirana|Europe|2.7|lek|Albanian|Its own name means Land of the Eagles.|al
Malta||Valletta|Europe|0.6|euro|Maltese and English|Its stone temples are older than the pyramids.|mt
Cyprus||Nicosia|Europe|1.3|euro|Greek and Turkish|It is the third largest island in the Mediterranean.|cy
Luxembourg||Luxembourg City|Europe|0.7|euro|Luxembourgish, French and German|All its buses, trams and trains are free.|lu
Monaco||Monaco|Europe|0.04|euro|French|It is smaller than many city parks.|mc
Vatican City|the vatican|Vatican City|Europe|0.001|euro|Italian and Latin|It is the smallest country in the world.|va
United States|usa us america united states of america|Washington, D.C.|North America|340|US dollar|English|It has 50 states and six time zones.|us
Canada||Ottawa|North America|41|Canadian dollar|English and French|It has the longest coastline of any country.|ca
Mexico||Mexico City|North America|131|Mexican peso|Spanish|Its capital is built on an old lake bed and is sinking.|mx
Cuba||Havana|North America|10|Cuban peso|Spanish|It is the largest island in the Caribbean.|cu
Jamaica||Kingston|North America|2.8|Jamaican dollar|English|Reggae music started there.|jm
Brazil||Brasilia|South America|212|real|Portuguese|It holds more than half of the Amazon rainforest.|br
Argentina||Buenos Aires|South America|46|Argentine peso|Spanish|The largest dinosaurs ever found were dug up there.|ar
Chile||Santiago|South America|20|Chilean peso|Spanish|It is over 4,000 km long and rarely more than 200 km wide.|cl
Peru||Lima|South America|34|sol|Spanish and Quechua|The Inca city of Machu Picchu is there.|pe
Colombia||Bogota|South America|53|Colombian peso|Spanish|It has more kinds of bird than any other country.|co
Ecuador||Quito|South America|18|US dollar|Spanish|It is named after the equator, which runs through it.|ec
Bolivia||Sucre (the government sits in La Paz)|South America|12|boliviano|Spanish and 36 others|It has the largest salt flat in the world.|bo
Uruguay||Montevideo|South America|3.4|Uruguayan peso|Spanish|It won the first football World Cup, in 1930.|uy
Paraguay||Asuncion|South America|6.9|guarani|Spanish and Guarani|Its flag has a different picture on each side.|py
Venezuela||Caracas|South America|28|bolivar|Spanish|It has the world’s highest waterfall, Angel Falls.|ve
Egypt||Cairo|Africa|115|Egyptian pound|Arabic|The Great Pyramid there is about 4,600 years old.|eg
Morocco||Rabat|Africa|38|Moroccan dirham|Arabic and Tamazight|It is about 14 km from Spain.|ma
Algeria||Algiers|Africa|47|Algerian dinar|Arabic and Tamazight|It is the largest country in Africa. Most of it is the Sahara.|dz
Tunisia||Tunis|Africa|12|Tunisian dinar|Arabic|Scenes from several famous space films were shot there.|tn
Libya||Tripoli|Africa|7.4|Libyan dinar|Arabic|It has no rivers that flow all year.|ly
Nigeria||Abuja|Africa|230|naira|English and over 500 others|It has more people than any other African country.|ng
Ghana||Accra|Africa|34|cedi|English|It has the largest man-made lake by area, Lake Volta.|gh
Kenya||Nairobi|Africa|56|Kenyan shilling|Swahili and English|There is a national park with lions inside its capital city.|ke
Ethiopia||Addis Ababa|Africa|130|birr|Amharic and others|Coffee was first found there, and its calendar has 13 months.|et
Tanzania||Dodoma|Africa|68|Tanzanian shilling|Swahili and English|Africa’s highest mountain, Kilimanjaro, is there.|tz
Uganda||Kampala|Africa|50|Ugandan shilling|English and Swahili|About half of the world’s mountain gorillas live there.|ug
South Africa||Pretoria, Cape Town and Bloemfontein|Africa|63|rand|12 official languages|It is the only country with three capital cities.|za
Zimbabwe||Harare|Africa|17|Zimbabwe gold and US dollar|16 official languages|Victoria Falls is on its border.|zw
Madagascar||Antananarivo|Africa|32|ariary|Malagasy and French|Lemurs live in the wild there and nowhere else.|mg
Senegal||Dakar|Africa|18|West African franc|French|Its pink lake, Retba, gets its colour from algae.|sn
Somalia||Mogadishu|Africa|19|Somali shilling|Somali and Arabic|It has the longest coastline on mainland Africa.|so
Saudi Arabia||Riyadh|Asia|35|Saudi riyal|Arabic|It is the largest country with no rivers that flow all year.|sa
United Arab Emirates|uae emirates|Abu Dhabi|Asia|11|dirham|Arabic|The tallest building in the world is in Dubai.|ae
Qatar||Doha|Asia|3|Qatari riyal|Arabic|It hosted the football World Cup in 2022.|qa
Israel||Jerusalem (many countries keep their embassies in Tel Aviv)|Asia|10|new shekel|Hebrew|The Dead Sea, the lowest place on land, is on its border.|il
Palestine||Ramallah (where the government sits; it claims East Jerusalem)|Asia|5.5|new shekel, among others|Arabic|Jericho is one of the oldest towns in the world.|ps
Jordan||Amman|Asia|11|Jordanian dinar|Arabic|The city of Petra there is carved into pink rock.|jo
Lebanon||Beirut|Asia|5.8|Lebanese pound|Arabic|There is a cedar tree on its flag.|lb
Iran|persia|Tehran|Asia|91|rial|Persian|It used to be called Persia.|ir
Iraq||Baghdad|Asia|46|Iraqi dinar|Arabic and Kurdish|Some of the first cities and the first writing were there.|iq
Afghanistan||Kabul|Asia|42|afghani|Pashto and Dari|People there have mined blue lapis lazuli for over 6,000 years.|af
Pakistan||Islamabad|Asia|250|Pakistani rupee|Urdu and English|The world’s second highest mountain, K2, is on its border.|pk
India||New Delhi|Asia|1450|Indian rupee|Hindi, English and 21 others|It has more people than any other country. Chess began there.|in
Bangladesh||Dhaka|Asia|173|taka|Bengali|Around 700 rivers run through it.|bd
Sri Lanka||Sri Jayawardenepura Kotte (Colombo is the largest city)|Asia|22|Sri Lankan rupee|Sinhala and Tamil|Cinnamon first came from there.|lk
Nepal||Kathmandu|Asia|30|Nepalese rupee|Nepali|Its flag is the only one that isn’t four-sided.|np
China||Beijing|Asia|1410|yuan|Mandarin Chinese|Paper, printing, gunpowder and the compass came from there.|cn
Mongolia||Ulaanbaatar|Asia|3.5|tugrik|Mongolian|There are far more animals than people.|mn
Japan||Tokyo|Asia|124|yen|Japanese|It is made of about 14,000 islands.|jp
South Korea|korea|Seoul|Asia|52|won|Korean|Its alphabet, Hangul, was invented in the 1440s.|kr
North Korea||Pyongyang|Asia|26|North Korean won|Korean|It has been apart from South Korea since the 1940s.|kp
Taiwan||Taipei|Asia|23|new Taiwan dollar|Mandarin Chinese|It makes most of the world’s fastest computer chips. It governs itself, and China claims it.|tw
Thailand||Bangkok|Asia|66|baht|Thai|Its capital has the longest place name in the world, at 168 letters.|th
Vietnam||Hanoi|Asia|101|dong|Vietnamese|The world’s largest cave passage, Son Doong, is there.|vn
Cambodia||Phnom Penh|Asia|18|riel|Khmer|The temple of Angkor Wat is on its flag.|kh
Laos||Vientiane|Asia|7.8|kip|Lao|It is the only country in South East Asia with no coast.|la
Malaysia||Kuala Lumpur|Asia|35|ringgit|Malay|Rafflesia, the largest kind of flower in the world, grows there. It smells awful.|my
Singapore||Singapore|Asia|6|Singapore dollar|English, Malay, Mandarin and Tamil|It is a city and a country at the same time.|sg
Indonesia||Jakarta|Asia|283|rupiah|Indonesian|It has more than 17,000 islands, and Komodo dragons.|id
Philippines||Manila|Asia|116|Philippine peso|Filipino and English|It has more than 7,600 islands.|ph
Australia||Canberra|Oceania|27|Australian dollar|English|It has more kangaroos than people.|au
New Zealand|aotearoa|Wellington|Oceania|5.3|New Zealand dollar|English and Maori|It has more than four sheep for every person.|nz
Fiji||Suva|Oceania|0.9|Fijian dollar|English, Fijian and Hindi|It has more than 300 islands.|fj
Papua New Guinea||Port Moresby|Oceania|10|kina|English and around 840 others|More languages are spoken there than in any other country.|pg`);

/* Planets: name | diameter km | million km from the Sun | day | year | moons | about */
export const PLANETS = rows(['n', 'size', 'far', 'day', 'year', 'moons', 'fact', 'col'], `
Mercury|4,879|58|59 Earth days|88 days|none|It is the smallest planet and the closest to the Sun. Days there are baking and nights are far below freezing, because it has almost no air.|#a39a90
Venus|12,104|108|243 Earth days|225 days|none|It is the hottest planet, at about 465 °C, because its thick air traps heat. It spins backwards, and its day is longer than its year.|#e6c27a
Earth|12,742|150|24 hours|365.25 days|1|It is the only place we know of with life. About 71% of it is covered by water.|#4d8fd6
Mars|6,779|228|24 hours 37 minutes|687 days|2, called Phobos and Deimos|It is red because its dust is full of rust. It has the tallest volcano in the solar system, Olympus Mons, which is over twice as high as Everest.|#c9653a
Jupiter|139,820|778|10 hours|12 years|at least 95|It is the largest planet. All the others would fit inside it. Its Great Red Spot is a storm wider than the Earth.|#d6a878
Saturn|116,460|1,427|11 hours|29 years|more than 270|Its rings are made of ice and rock, and most are only tens of metres thick. It is so light for its size that it would float in water.|#e4cf9a
Uranus|50,724|2,871|17 hours|84 years|at least 28|It spins on its side, as if something knocked it over. Something probably did.|#9adbe0
Neptune|49,244|4,495|16 hours|165 years|at least 16|It has the fastest winds in the solar system, at about 2,000 km an hour. It was found by maths before anyone saw it.|#4a6fe0`);

/* The elements in order. The number is the place in the list. */
export const ELEMENTS = `H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Fr Francium,Ra Radium,Ac Actinium,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium,Bk Berkelium,Cf Californium,Es Einsteinium,Fm Fermium,Md Mendelevium,No Nobelium,Lr Lawrencium,Rf Rutherfordium,Db Dubnium,Sg Seaborgium,Bh Bohrium,Hs Hassium,Mt Meitnerium,Ds Darmstadtium,Rg Roentgenium,Cn Copernicium,Nh Nihonium,Fl Flerovium,Mc Moscovium,Lv Livermorium,Ts Tennessine,Og Oganesson`.split(',').map((l, i) => { const [s, n] = l.split(' '); return { n, s, z: i + 1 }; });
export const ABOUT_ELEMENT = { Hydrogen: 'It is the lightest element and the most common one in the universe. Stars run on it.', Helium: 'It is lighter than air, so it lifts balloons. It was found in the Sun before it was found on Earth.', Carbon: 'Diamonds, pencil lead and every living thing contain it.', Nitrogen: 'It makes up about 78% of the air.', Oxygen: 'It makes up about 21% of the air, and you are using it right now.', Neon: 'It glows orange-red in signs when electricity goes through it.', Sodium: 'With chlorine it makes table salt. On its own it fizzes and burns in water.', Aluminium: 'It is light and doesn’t rust, so it is used for cans, planes and heatsinks.', Silicon: 'Computer chips are made from it, and so is most sand.', Iron: 'It is the main metal in steel, and it is why blood is red.', Copper: 'It carries electricity and heat very well, so it is used for wires and heat pipes.', Silver: 'It carries electricity better than any other metal.', Gold: 'It never rusts, so it is used on the pins and contacts inside computers.', Mercury: 'It is the only metal that is liquid at room temperature. It is poisonous.', Lead: 'It is heavy, soft and poisonous. It used to be in petrol and paint.', Uranium: 'It is radioactive and is used as fuel in nuclear power stations.', Titanium: 'It is as strong as steel and much lighter.', Lithium: 'It is the lightest metal, and it is in the battery of nearly every phone and laptop.', Chlorine: 'It is a green gas that keeps swimming pools clean.', Calcium: 'It makes bones and teeth hard.', Potassium: 'Bananas are known for it.', Tungsten: 'It has the highest melting point of any metal, at 3,422 °C.', Zinc: 'It is used to stop steel from rusting.', Tin: 'It is used in solder, which joins parts to circuit boards.', Platinum: 'It is rarer than gold and is used to clean car exhaust fumes.', Einsteinium: 'It is named after Albert Einstein.' };

/* Words: word | kind | meaning */
export const WORDS = rows(['w', 'k', 'd'], `
overclock|verb|To run a computer chip faster than the speed it was sold at.
bottleneck|noun|The slowest part of a system, which holds everything else back.
airflow|noun|The movement of air through something, such as a computer case.
benchmark|noun|A test used to compare how well things perform.
bezel|noun|The frame around the edge of a screen.
firmware|noun|Software stored inside a device that tells its parts how to work.
heatsink|noun|A block of metal with fins that carries heat away from a chip.
latency|noun|The delay between asking for something and getting it.
throttle|verb|To slow something down on purpose, often to keep it cool.
chassis|noun|The frame that holds a machine together. A PC case is one.
algorithm|noun|A set of steps for solving a problem.
bandwidth|noun|How much data can move in a given time.
encrypt|verb|To scramble information so that only the right person can read it.
glitch|noun|A small, sudden fault.
pixel|noun|One of the tiny dots that make up a picture on a screen.
resolution|noun|1. How many pixels a picture has. 2. A firm decision to do something.
peripheral|noun|A device that plugs into a computer, such as a mouse or a printer.
schematic|noun|A simple drawing that shows how something works or connects.
torque|noun|A turning force, such as the one a screwdriver makes.
static|noun|Electricity that builds up on a surface and jumps when you touch something.
abundant|adjective|More than enough; plentiful.
adapt|verb|To change so as to suit a new situation.
ambiguous|adjective|Having more than one possible meaning.
analyse|verb|To look at something closely to understand it.
ancient|adjective|Very old.
anxious|adjective|Worried or nervous.
arrogant|adjective|Thinking you are better or more important than others.
articulate|adjective|Able to say things clearly.
benevolent|adjective|Kind and wanting to help.
bizarre|adjective|Very strange.
brave|adjective|Ready to face danger or pain.
candid|adjective|Honest, even when it is awkward.
catastrophe|noun|A sudden, terrible disaster.
coherent|adjective|Clear and easy to follow.
collaborate|verb|To work with other people to make something.
concise|adjective|Saying a lot in few words.
conscientious|adjective|Careful to do things properly.
consequence|noun|What happens because of something else.
contradict|verb|To say the opposite of something.
controversial|adjective|Likely to cause arguments.
courageous|adjective|Brave.
crucial|adjective|Extremely important.
curious|adjective|Wanting to know more.
cynical|adjective|Believing that people only do things for themselves.
debris|noun|Scattered bits left after something breaks.
deduce|verb|To work something out from clues.
demolish|verb|To knock down completely.
desolate|adjective|Empty and lonely.
diligent|adjective|Hard-working and careful.
diverse|adjective|Made of many different kinds.
eerie|adjective|Strange in a frightening way.
elaborate|adjective|Made of many careful details.
eloquent|adjective|Able to speak well and move people.
emerge|verb|To come out into view.
empathy|noun|Understanding how somebody else feels.
enormous|adjective|Very, very large.
ephemeral|adjective|Lasting a very short time.
evaluate|verb|To judge how good or useful something is.
exaggerate|verb|To make something sound bigger or better than it is.
extraordinary|adjective|Very unusual or amazing.
fragile|adjective|Easily broken.
frivolous|adjective|Not serious or not important.
futile|adjective|Having no chance of working.
generous|adjective|Happy to give or share.
gloomy|adjective|Dark, or sad.
gregarious|adjective|Liking company.
hazardous|adjective|Dangerous.
hypothesis|noun|An idea that explains something and can be tested.
idle|adjective|Not doing anything.
imminent|adjective|About to happen.
impartial|adjective|Not taking sides.
inevitable|adjective|Certain to happen.
infer|verb|To work out something that isn’t said directly.
ingenious|adjective|Very clever and original.
innocuous|adjective|Harmless.
irony|noun|When what happens is the opposite of what you would expect.
jubilant|adjective|Full of joy because of a success.
juxtaposition|noun|Two very different things placed side by side.
lethargic|adjective|Having no energy.
lucid|adjective|Clear and easy to understand.
magnanimous|adjective|Generous and forgiving, above all to someone you beat.
melancholy|noun|A deep, quiet sadness.
metaphor|noun|Saying one thing is another to describe it, such as “the room was an oven”.
meticulous|adjective|Very careful about every little detail.
mundane|adjective|Ordinary and dull.
nostalgia|noun|A warm, slightly sad feeling about the past.
novice|noun|Somebody new to something.
oblivious|adjective|Not noticing what is going on.
obsolete|adjective|No longer used because something newer has replaced it.
onomatopoeia|noun|A word that sounds like what it means, such as “buzz” or “crash”.
optimistic|adjective|Expecting good things to happen.
paradox|noun|Something that seems impossible or contradicts itself but may be true.
persevere|verb|To keep going although it is difficult.
personification|noun|Giving a thing human feelings or actions, such as “the wind whispered”.
pessimistic|adjective|Expecting bad things to happen.
plausible|adjective|Seeming likely to be true.
pragmatic|adjective|Practical; interested in what works.
precarious|adjective|Not safe or steady; likely to fall.
procrastinate|verb|To put something off. You may be doing it now.
quaint|adjective|Old-fashioned in a charming way.
quintessential|adjective|The perfect example of something.
reluctant|adjective|Not wanting to do something.
resilient|adjective|Able to recover quickly from trouble.
rhetorical|adjective|Asked for effect and not to get an answer.
sarcastic|adjective|Saying the opposite of what you mean, to mock.
serendipity|noun|Finding something good by lucky accident.
simile|noun|Comparing two things with “like” or “as”, such as “brave as a lion”.
sinister|adjective|Seeming evil or threatening.
solitary|adjective|Alone.
sporadic|adjective|Happening now and then, with no pattern.
subtle|adjective|So slight that it is hard to notice.
superfluous|adjective|More than is needed.
tedious|adjective|Long, slow and dull.
tenacious|adjective|Not letting go or giving up.
transparent|adjective|1. See-through. 2. Open and honest.
ubiquitous|adjective|Found everywhere.
unique|adjective|The only one of its kind.
vague|adjective|Not clear.
versatile|adjective|Able to do many different things.
vivid|adjective|Bright and clear, or easy to picture.
volatile|adjective|Likely to change suddenly, often for the worse.
vulnerable|adjective|Easily hurt or attacked.
whimsical|adjective|Playful and a bit odd.
zealous|adjective|Very keen.
alliteration|noun|Words close together that start with the same sound, such as “slimy snakes slither”.
photosynthesis|noun|How plants make food from sunlight, water and carbon dioxide.
osmosis|noun|Water moving through a thin skin from a weak solution to a stronger one.
democracy|noun|A system in which people vote for who runs their country.
monarchy|noun|A country with a king or queen.
renewable|adjective|Never running out, such as wind or solar power.
erosion|noun|Rock or soil being worn away and moved by water, wind or ice.
habitat|noun|The place where a plant or animal naturally lives.
numerator|noun|The top number in a fraction.
denominator|noun|The bottom number in a fraction.
quotient|noun|The answer when you divide one number by another.
perimeter|noun|The distance all the way round a shape.
symmetry|noun|When one half of a shape matches the other.
antagonist|noun|The character who works against the hero of a story.
protagonist|noun|The main character in a story.
foreshadowing|noun|A hint early in a story about what will happen later.
hyperbole|noun|Exaggerating a great deal to make a point, such as “I’ve told you a million times”.
oxymoron|noun|Two words side by side that seem to disagree, such as “deafening silence”.
soliloquy|noun|A speech in a play where somebody says what they are thinking, alone on the stage.
stanza|noun|A group of lines in a poem. A verse.
sonnet|noun|A poem with fourteen lines.
sibilance|noun|Repeating s and sh sounds, often to make something hiss or whisper.
connotation|noun|The feelings and ideas that a word brings with it, besides what it means.
rhetoric|noun|The skill of using words to persuade people.
narrator|noun|The person who tells the story.
synonym|noun|A word that means much the same as another.
antonym|noun|A word that means the opposite of another.
homophone|noun|A word that sounds the same as another but means something else, such as sea and see.
catalyst|noun|Something that speeds up a reaction and isn’t used up by it.
diffusion|noun|The way that particles spread out from where there are many to where there are few.
respiration|noun|How cells get energy out of sugar, usually with oxygen.
enzyme|noun|A protein that speeds up one particular job inside a living thing.
isotope|noun|A version of an element with a different number of neutrons.
molecule|noun|Two or more atoms joined together.
mass|noun|How much matter there is in something. It is the same wherever you go.
velocity|noun|How fast something is going, and in which direction.
friction|noun|The force that slows things down when they rub together.
variable|noun|Something that can change, such as a number in a sum or one part of an experiment.
circumference|noun|The distance all the way round a circle.
diameter|noun|The distance straight across a circle, through the middle.
probability|noun|How likely something is, from 0 for never to 1 for certain.
parallel|adjective|Always the same distance apart, like railway lines.
biodiversity|noun|How many different kinds of living thing there are in a place.
sustainable|adjective|Able to carry on without using things up.
urbanisation|noun|When more and more people move to live in towns and cities.
migration|noun|Moving from one place to another to live.
propaganda|noun|Information made to push one side of an argument, often unfairly.
empire|noun|Many countries ruled by one.
revolution|noun|A sudden change of who is in charge. Also, one full turn.
treaty|noun|A written agreement between countries.
democratic|adjective|Decided by people voting.
prejudice|noun|An opinion about somebody that you made before you knew them.
hypocrite|noun|Somebody who says one thing and does another.
charisma|noun|A charm that makes people want to listen to you.
ominous|adjective|Giving the feeling that something bad is about to happen.
prosperous|adjective|Doing well and having plenty of money.
sceptical|adjective|Not easily convinced.
spontaneous|adjective|Done suddenly, without planning.
stubborn|adjective|Not willing to change your mind.
timid|adjective|Shy and easily frightened.
vibrant|adjective|Bright and full of life.
wary|adjective|Careful, because there might be danger.
render|verb|To work out and draw a finished picture from a description of a scene.`);

/* Quick answers: question | short answer | a little more | article to read next */
export const ASK = rows(['q', 'a', 'd', 'go'], `
how tall is mount everest|8,849 metres|That is 29,032 feet above the sea. It grows by about 4 mm a year.|Mount Everest
what is the tallest building in the world|The Burj Khalifa|It is in Dubai and is 828 metres tall.|Burj Khalifa
what is the longest river in the world|The Nile|It is about 6,650 km long. Some measurements put the Amazon ahead.|Nile
what is the largest ocean|The Pacific Ocean|It covers about a third of the planet, more than all the land put together.|Pacific Ocean
how many oceans are there|Five|Pacific, Atlantic, Indian, Southern and Arctic.|Pacific Ocean
how many continents are there|Seven|Africa, Antarctica, Asia, Europe, North America, Oceania and South America.|
what is the largest country in the world|Russia|It covers about 17 million square kilometres.|Russia
what is the smallest country in the world|Vatican City|It covers under half a square kilometre and sits inside Rome.|Vatican City
how many countries are there|195|That is 193 members of the United Nations, plus Vatican City and Palestine.|
how many people are in the world|About 8.2 billion|There were about 4 billion in 1974.|
what is the largest desert|Antarctica|A desert is anywhere with very little rain or snow. The largest hot one is the Sahara.|Sahara
what is the deepest part of the ocean|The Challenger Deep|It is in the Mariana Trench and is almost 11 km down.|Pacific Ocean
how many bones are in the human body|206|Babies have around 300. Some join together as they grow.|Skeleton
how many teeth do adults have|32|That includes four wisdom teeth. Children have 20.|Skeleton
what is the largest organ in the body|The skin|An adult’s covers up to two square metres.|Human body
how many muscles are in the human body|More than 600|The biggest is the one you sit on.|Human body
how much of the human body is water|About 60%|Your brain is closer to 75%.|Human body
how long is the small intestine|About 6 metres|It is longer than the large intestine, which is about 1.5 metres.|Human body
how many chambers does the heart have|Four|Two take blood in and two push it out.|Heart
how fast is a sneeze|About 15 km an hour|Older books say 160, but newer tests with cameras found it is far slower.|Human body
what is the fastest land animal|The cheetah|It can reach about 100 km an hour, but only for around half a minute.|Cheetah
what is the fastest animal|The peregrine falcon|It dives at over 300 km an hour.|Cheetah
what is the largest animal|The blue whale|It can be 30 metres long, and it is the largest animal that has ever lived.|Blue whale
what is the tallest animal|The giraffe|It can be 5.5 metres tall, and it has seven neck bones, the same as you.|Giraffe
what is the largest land animal|The African elephant|A big male weighs about 6 tonnes.|Elephant
how long do cats live|About 12 to 18 years|The oldest on record lived to 38.|Cat
how long do dogs live|About 10 to 13 years|Small breeds usually live longer than large ones.|Dog
how many hearts does an octopus have|Three|It also has blue blood and nine brains, if you count the ones in its arms.|Octopus
how many legs does a spider have|Eight|Insects have six, so a spider isn’t one.|Spider
what is a baby fox called|A kit, or a cub|A group of foxes is a skulk.|Fox
how many eyes does a spider have|Usually eight|Some kinds have six, four or two, and a few cave spiders have none.|Spider
what do pandas eat|Bamboo|They eat 12 to 38 kg of it a day.|
when did the dinosaurs die out|About 66 million years ago|A huge asteroid hit what is now Mexico. Birds are the dinosaurs that lived.|Dinosaur
what is the biggest dinosaur|Probably Argentinosaurus or Patagotitan|Both were around 35 metres long.|Dinosaur
what is the speed of light|299,792,458 metres a second|It could go round the Earth more than seven times in one second.|Light
what is the speed of sound|About 343 metres a second in air|That is 1,235 km an hour. It is faster in water and faster still in steel.|Sound
how far away is the moon|About 384,400 km|Every other planet in the solar system would fit in the gap.|Moon
how far away is the sun|About 150 million km|Its light takes 8 minutes and 20 seconds to get here.|Sun
how hot is the sun|About 5,500 °C on the surface|The middle is about 15 million °C.|Sun
how old is the earth|About 4.5 billion years|The universe is about 13.8 billion years old.|Earth
how old is the universe|About 13.8 billion years|It began with the Big Bang.|Black hole
how many planets are there|Eight|Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune.|Solar System
what is the largest planet|Jupiter|All the other planets would fit inside it.|Jupiter
what is the smallest planet|Mercury|It is only a little bigger than the Moon.|Mercury
what is the hottest planet|Venus|It is about 465 °C, hot enough to melt lead.|Venus
is pluto a planet|Not since 2006|Astronomers now call it a dwarf planet. Some people are still upset.|Solar System
which planet has rings|Saturn|Jupiter, Uranus and Neptune have thin ones too.|Saturn
who was the first person on the moon|Neil Armstrong|He stepped onto it on 21 July 1969, UK time.|Moon landing
when was the moon landing|20 July 1969|Apollo 11 took Neil Armstrong, Buzz Aldrin and Michael Collins.|Moon landing
who was the first person in space|Yuri Gagarin|He went round the Earth once on 12 April 1961.|Space station
what is the boiling point of water|100 °C at sea level|It boils at a lower temperature up a mountain.|Water cycle
what is the freezing point of water|0 °C|That is 32 °F.|Water cycle
why is the sky blue|Air scatters blue light more than red|Sunlight holds every colour. Blue bounces around the air the most, so it reaches you from every direction.|Rainbow
what are the colours of the rainbow|Red, orange, yellow, green, blue, indigo, violet|Some people remember it as Richard Of York Gave Battle In Vain.|Rainbow
what are the primary colours|Red, yellow and blue in paint|On screens they are red, green and blue.|RGB lighting
what is pi|3.14159265358979…|It is the distance round a circle divided by the distance across it. It never ends.|Pi
what is a prime number|A number with exactly two factors, 1 and itself|2, 3, 5, 7, 11, 13, 17, 19, 23 and 29 are the first ten.|Prime number
what is pythagoras theorem|a² + b² = c²|In a right-angled triangle, the squares on the two short sides add up to the square on the long one.|Pythagoras’ theorem
how many degrees in a triangle|180|A shape with four sides has 360.|Pythagoras’ theorem
how many degrees in a circle|360|A right angle is 90.|Pi
what is the area of a circle|π × radius × radius|A circle with a radius of 5 cm has an area of about 78.5 square cm.|Pi
how many seconds in a day|86,400|There are 3,600 in an hour.|
how many days in a year|365, or 366 in a leap year|Leap years come every four years, except for most century years.|
how many weeks in a year|52, and one extra day|A leap year has two extra days.|
when is the next leap year|2028|After that comes 2032.|
who was shakespeare|An English playwright who lived from 1564 to 1616|He wrote Romeo and Juliet, Macbeth, Hamlet and about 36 other plays.|William Shakespeare
when did world war 2 start|1 September 1939|Germany invaded Poland, and Britain and France declared war two days later.|World War II
when did world war 2 end|2 September 1945|The war in Europe had ended on 8 May 1945, known as VE Day.|World War II
when did world war 1 start|28 July 1914|It ended on 11 November 1918.|World War I
when did world war 1 end|11 November 1918|The guns stopped at 11 in the morning.|World War I
when was the great fire of london|September 1666|It started in a bakery on Pudding Lane and burned for four days.|Great Fire of London
when did the titanic sink|15 April 1912|It hit an iceberg on its first voyage. About 1,500 people died.|Titanic
how many wives did henry viii have|Six|Divorced, beheaded, died, divorced, beheaded, survived.|Henry VIII
who built the pyramids|The ancient Egyptians|The workers were paid, fed and buried nearby with honour.|Pyramids of Giza
when was the battle of hastings|14 October 1066|William of Normandy beat King Harold.|
who invented the telephone|Alexander Graham Bell|He got the patent in 1876. Others were working on the same idea.|
who invented the light bulb|Joseph Swan and Thomas Edison|Both had working bulbs by about 1879.|Electricity
who invented the world wide web|Tim Berners-Lee|He proposed it in 1989 while working at CERN in Switzerland.|World Wide Web
who invented the computer|Charles Babbage designed the first general one|That was in the 1830s. Electronic ones came in the 1940s.|Computer
who was the first computer programmer|Ada Lovelace|She published a program for Babbage’s machine in 1843.|Ada Lovelace
who discovered gravity|Isaac Newton worked out its rules|He published them in 1687.|Gravity
who was einstein|A physicist, born in Germany in 1879|He worked out relativity and E = mc².|Albert Einstein
what does e=mc2 mean|Energy equals mass times the speed of light squared|A tiny amount of mass holds a huge amount of energy.|Albert Einstein
how many players in a football team|11|That includes the goalkeeper.|Football
how long is a football match|90 minutes|Two halves of 45 minutes, plus added time.|Football
how long is a marathon|42.195 km|That is 26.2 miles.|Olympic Games
how many rings are on the olympic flag|Five|They are blue, yellow, black, green and red.|Olympic Games
how many squares on a chess board|64|There are 204 if you count every size of square.|Chess
how do you make pancakes|100 g flour, 2 eggs, 300 ml milk|Whisk, rest for a few minutes, then fry thinly in a hot oiled pan for a minute each side.|Pancake
how long do you boil an egg|6 minutes for soft, 10 for hard|Put it into water that is already boiling.|
what is thermal paste|A paste that fills the tiny gaps between a chip and its cooler|Air carries heat badly, so filling the gaps keeps the chip cooler.|Thermal paste
how much thermal paste should i use|A blob the size of a pea|The cooler spreads it out when you screw it down.|Thermal paste
how often should you change thermal paste|Every few years|Change it whenever you take the cooler off.|Thermal paste
what is a good cpu temperature|Under 80 °C when it is working hard|Most chips slow themselves down at about 95 °C.|Processor
how much ram do i need|16 GB for most games, 32 GB to be comfortable|Use two sticks so that both channels work.|Memory
what is xmp|The memory’s fast setting|Sticks start slowly until you turn on the memory profile (XMP or EXPO) in the board’s setup.|Memory profile
what is the best graphics card|In this shop, the GeFors RTZ 5090|The best one for you is the one that suits your screen and your money.|Graphics card
what is fps|Frames per second|It is how many pictures a game draws each second. 60 feels smooth.|Frame rate
what is a good fps|60 or more|Fast shooters feel better above 100. Under 30 is a slideshow.|Frame rate
what is ray tracing|Working out how light really bounces|It makes better reflections and shadows, and it is hard work for the graphics card.|Ray tracing
what is the difference between ssd and hdd|An SSD has no moving parts and is far faster|A hard drive has spinning disks and costs less for its size.|SSD
do i need a cpu cooler|Yes|A chip with no cooler overheats within seconds and shuts down.|Air cooler
what power supply do i need|Add up the parts, then leave some spare|About 650 W suits a middling gaming PC. The largest cards want 1,000 W.|Power supply
what is the difference between amd and intel|They make different chips that need different sockets|Here they are Royzon and Ltell. Both are good. Neither fits in the other’s board.|CPU socket
which way should case fans face|Front and bottom pull in, top and back push out|The open side of a fan is where the air goes in.|Airflow
how do i open task manager|Right click the taskbar arrow, or search for it|It shows what is running and how hard each part is working.|Operating system
what is a usb stick|A small drive that plugs into a USB socket|You can put files on it, or a whole installer that a new PC can start from.|USB flash drive
how big does a usb stick need to be for windoze|At least 8 GB|Everything on it is wiped, so check it first.|USB flash drive
is windoze 11 free|The setup tool is free to download|You can install it without a key and add one later.|Windoze 11
what is a product key|A code that proves you bought a copy|It has 25 letters and numbers. You can skip it while installing.|Windoze 11
what is a bios|The small program a motherboard runs first|It checks the parts, then looks for a system to start.|BIOS
what is malware|Software made to do harm|Viruses, spyware and ransomware are all kinds of it. Download things from the maker’s own site.|Computer virus
what makes a strong password|Long and not used anywhere else|Three random words are easier to remember and harder to guess than one word with a 1 on the end.|Password
what is ai|Software that does things we usually need thinking for|It learns patterns from a lot of examples.|Artificial intelligence
what is a byte|Eight bits|One byte is about one letter of text.|Byte
how many mb in a gb|1,000|Windoze counts in 1,024s, which is why drives look smaller than the box says.|Byte
what is http|The rules browsers use to ask for web pages|The S in HTTPS means the connection is encrypted.|World Wide Web
how do i take a screenshot|Press Windows + Shift + S on a real PC|On this one, open Snippet.|
who made rigwright|You are playing it|Its real 3D models were made by lots of people. They are listed in Settings under 3D model credits.|
what is the meaning of life|42|That is the answer in The Hitchhiker’s Guide to the Galaxy, anyway.|
do aliens exist|Nobody knows|There are billions of planets out there, and we have looked closely at very few.|Black hole
is the earth flat|No|It is a slightly squashed ball. People have known that for over 2,000 years.|Earth
what came first the chicken or the egg|The egg|Other animals were laying eggs hundreds of millions of years before there were chickens.|Dinosaur
why do cats purr|Usually because they are content|They also do it when they are hurt or worried, perhaps to calm themselves.|Cat
why do we yawn|Nobody is completely sure|It may help to cool the brain. Reading about it makes people do it.|Human body
why do we dream|Nobody is completely sure|Dreams may help the brain sort out memories.|Sleep
can dogs eat chocolate|No, it is poisonous to them|Ring a vet if a dog eats some.|Dog
are tomatoes a fruit|Yes, to a scientist|To a cook they are a vegetable.|
is it going to rain today|Not at your desk|The forecast for Benchford is mostly cloudy.|
how many sides does a hexagon have|Six|Pentagon five, heptagon seven, octagon eight.|
how do planes fly|Their wings push air down, which pushes the plane up|Engines keep it moving fast enough for that to work.|
how do magnets work|Tiny parts inside them all line up|Opposite ends pull together and matching ends push apart.|Magnet
what causes earthquakes|Giant plates of rock slipping past each other|Most happen along the edges of those plates.|Earthquake
what is inside a volcano|Molten rock, called magma|It is called lava once it comes out.|Volcano
how does a rainbow form|Raindrops bend sunlight and split it into colours|You see one with the sun behind you and rain in front.|Rainbow
how does wifi work|It sends data by radio waves|Your router and your computer talk to each other thousands of times a second.|Wi-Fi
what is the tallest mountain in the world|Mount Everest, 8,849 metres|Mauna Kea in Hawaii is taller if you start at the sea bed.|Mount Everest
what is the tallest mountain in the uk|Ben Nevis, 1,345 metres|It is in the Highlands of Scotland.|Scotland
what is the longest river in the uk|The Severn, about 354 km|The Thames is a close second at about 346 km.|River
what is the biggest city in the world|Tokyo or Jakarta, depending on how you count|Both have well over 30 million people once you add the towns around them.|
what is the ph of lemon juice|About 2|That makes it an acid. Pure water is 7.|pH scale
what is the ph of water|7|Pure water is neutral, right in the middle of the scale.|pH scale
what is h2o|Water|Two hydrogen atoms joined to one oxygen atom.|Water cycle
is water wet|It depends on who you ask|If wet means having water on it, then water makes other things wet and isn’t wet itself.|Water cycle
who painted the mona lisa|Leonardo da Vinci|He began it in about 1503. It hangs in the Louvre in Paris.|Leonardo da Vinci
who painted the starry night|Vincent van Gogh|He painted it in 1889, from memory, in the daytime.|Vincent van Gogh
who wrote romeo and juliet|William Shakespeare|He wrote it in about 1595.|William Shakespeare
who wrote a christmas carol|Charles Dickens|It came out six days before Christmas in 1843.|Charles Dickens
who wrote pride and prejudice|Jane Austen|It came out in 1813, without her name on it.|Jane Austen
when was the first car made|1885|Karl Benz built it in Germany. It had three wheels.|Car
what was the first computer|ENIAC was the first general one that was all electronic|It was finished in 1945 and filled a large room. Charles Babbage had designed one more than a hundred years earlier.|Computer
when was the internet invented|1969 for the first link, 1989 for the web|The first message was meant to be “login”. It crashed after two letters.|Internet
what was the first video game|Tennis for Two, in 1958, is one of the earliest|Pong made them popular in 1972.|Video game
how hot should my cpu be|Under 80 °C when it is working hard|When it is doing nothing, 30 to 50 °C is normal.|Processor
how hot should my gpu be|Under about 85 °C when it is working hard|If it gets there quickly, look for a fan that has nothing to breathe.|Graphics card
why is my computer slow|Usually too little memory, a full drive, or too much running at once|Open Task Manager and see what is at the top of the list.|Memory
what is a bottleneck in a pc|One part that holds the others back|A slow processor can leave a fast graphics card with nothing to do.|Frame rate
what is vram|The graphics card’s own memory|It holds the pictures and shapes that a game is using. 8 GB is a sensible least for new games.|Graphics card
what is 4k|3,840 × 2,160 dots|That is about 8.3 million of them, four times as many as 1080p.|Monitor
what is 1080p|1,920 × 1,080 dots|It is about 2 million of them. Most screens in the world are this.|Monitor
what is 1440p|2,560 × 1,440 dots|It sits between 1080p and 4K, and suits a 27 inch screen.|Monitor
what is ping|How long a message takes to get there and back|Under 50 milliseconds feels quick. Over 150 feels like posting a letter.|Internet
what is lag|A delay between what you do and what you see|It comes from a slow connection, a slow computer, or being beaten.|Frame rate
what is sli|Using two graphics cards at once|It has nearly died out, because few games got much faster.|Graphics card
what is an aio cooler|All in one: a sealed water cooler|The pump sits on the processor and the radiator goes on the case.|Liquid cooler
is water cooling better than air|Not by much|It is a little cooler and it looks good. A large air cooler is cheaper, and has no pump to wear out.|Liquid cooler
how long does it take to build a pc|Two to four hours the first time|After that, about an hour. Leave the cables until you are in a good mood.|Computer
is it cheaper to build a pc|Usually, a little|You also know what is inside it and how to mend it.|Computer
what tools do i need to build a pc|One cross-head screwdriver|A bowl for the screws and a good light help too.|Computer
do i need an anti static wrist strap|It helps, but most people do without|Touch bare metal on the case before you pick up a part.|Static electricity
how often should i clean my pc|Every three to six months|Hold the fans still while you blow the dust out.|Airflow
what does overclocking do|It runs a chip faster than it was sold to go|You get a little more speed, and rather more heat.|Overclocking
what is tdp|A guide to how much heat a chip makes|It is given in watts. Your cooler should be rated for more than that.|Processor
what is pcie|The long slots that cards plug into|Each new version is about twice as fast as the last.|PCI Express
how many gb in a tb|1,000|Windoze counts 1,024 at a time, which is why a new drive looks smaller than the box said.|Byte
how many bits in a byte|8|One byte is enough for one letter.|Byte
what does gg mean|Good game|You say it at the end, whether or not you mean it.|Video game
what does afk mean|Away from keyboard|It usually means that somebody has been called for tea.|Video game
what is an npc|A character that the computer controls|It stands for non-player character.|Video game
what is an rpg|A role-playing game|You make a character, and it gets stronger as the story goes on.|Video game
what does dlc mean|Downloadable content|It is an extra piece of a game that you add later.|Video game
what does lol mean|Laugh out loud|Hardly anybody who types it is laughing out loud.|Meme
what does brb mean|Be right back|Times vary.|
what does idk mean|I don’t know|That is the answer, not a refusal to say.|
what does tbh mean|To be honest|It often comes before something that isn’t very kind.|
what does rizz mean|Charm|It is short for charisma. Oxford made it the word of the year for 2023.|Meme
what does sigma mean|The 18th letter of the Greek alphabet|Online it means somebody cool who does their own thing.|Meme
what does 67 mean|Nobody knows, and that is the joke|It came from a song, then from basketball clips, then from every classroom at once.|Meme
what does no cap mean|I am not lying|Cap is a lie.|Meme
what is a googol|A 1 with a hundred zeros after it|This search engine’s name is a joke about a spelling mistake about that.|Search engine
what is the biggest number|There isn’t one|Whatever you say, add one.|
what is the formula for speed|Distance ÷ time|In metres and seconds, that gives metres per second.|Force
what is the formula for density|Mass ÷ volume|Things less dense than water float on it.|
what is the formula for force|Mass × acceleration|In kilograms and metres, that gives newtons.|Force
what is ohms law|Voltage = current × resistance|It is often written V = IR.|Electricity
what are the planets in order|Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune|That is starting at the Sun and working out.|Solar System
what is the closest star to earth|The Sun|After that it is Proxima Centauri, about 4.2 light years away.|Sun
how long does light take from the sun|About 8 minutes and 20 seconds|If the Sun went out, you would have time to make tea.|Light
how long does it take to get to mars|About seven months|That is with the rockets we have, and only when the planets line up.|Rocket
is there life on mars|None has been found|Rovers have found old river beds, so there was water once.|Rocket
who is the king|Charles III|He became king of the United Kingdom, and of 14 other countries, in September 2022.|Elizabeth II
what does the prime minister do|Leads the government of the United Kingdom|He or she is the person whom most of the House of Commons will back. The home and office are at 10 Downing Street.|Parliament
who is the king of england|Charles III|He became king of the United Kingdom in September 2022.|Elizabeth II
how many people live in london|About 9 million|That is more than one in eight of everybody in the United Kingdom.|London
how many wonders of the ancient world are left|One|The Great Pyramid of Giza is the only one still standing.|Pyramids of Giza
what is the loudest animal|The sperm whale|Its clicks reach about 230 decibels under water.|Blue whale
what is the slowest animal|The three-toed sloth, among mammals|It covers about 240 metres in an hour, if it can be bothered.|
what is the most dangerous animal|The mosquito|It spreads diseases that kill hundreds of thousands of people a year.|
what is the smartest animal|Probably the chimpanzee, after us|Dolphins, elephants, crows and octopuses would like a word.|Monkey
how many legs does a centipede have|Never exactly 100|It always has an odd number of pairs, from 15 upwards.|Spider
how many bones does a shark have|None|Its skeleton is made of cartilage, like your nose.|Shark
do fish sleep|Yes, with their eyes open|Most fish have no eyelids.|Goldfish
can dogs see colour|Yes, mostly blues and yellows|Red and green look much the same to them.|Dog
do penguins have knees|Yes|They are hidden under the feathers.|Penguin
why are flamingos pink|Because of what they eat|The colour comes from tiny shrimps and algae.|
why do dogs wag their tails|To show how they feel|It isn’t always happiness. A stiff, high wag can mean go away.|Dog
can cats see in the dark|Nearly|They need about a sixth of the light that you do.|Cat
why do we sneeze|To clear out the nose|Dust, germs, pepper and sudden sunlight can all set it off.|Human body
why do we get hiccups|The muscle under your lungs jumps|Holding your breath or sipping cold water sometimes helps.|Human body
how many hours should i sleep|8 to 10 for teenagers, 7 to 9 for adults|Younger children need more.|Sleep
how much water should i drink a day|About 6 to 8 glasses|More if it is hot or you have been running about.|Human body
how many calories should i eat a day|About 2,500 for men and 2,000 for women, on average|It depends on your age and how much you move. Growing takes a lot of food.|Human body
what is the strongest muscle in the body|The one you bite with, for its size|It is called the masseter.|Human body
when do the clocks change|On the last Sundays of March and October|In the UK they go forward in spring and back in autumn.|
how many days are in each month|31, except April, June, September and November with 30|February has 28, or 29 in a leap year.|
what is the golden ratio|About 1.618|It turns up in shapes, flowers and a lot of arguments about design.|
what is infinity|A quantity with no end|It isn’t a number. Some infinities are bigger than others.|
who won the first world cup|Uruguay|They beat Argentina 4 to 2 in 1930.|Football
where is the next world cup|Morocco, Portugal and Spain, in 2030|A few of the first games will be in South America.|Football
where are the next olympics|Los Angeles, in July 2028|The winter ones after that are in the French Alps in 2030.|Olympic Games
who is the fastest man in the world|Usain Bolt|He ran 100 metres in 9.58 seconds in 2009.|Exercise
how high is a basketball hoop|3.05 metres|That is 10 feet.|Basketball
how do you solve a rubiks cube|One layer at a time|Make a cross, fill in its corners, do the middle, then the top. Practice does the rest.|Puzzle cube
how do i get free robux|You can’t|Any page that promises it wants your password.|Phishing
how do i get free vbucks|You can’t|Any page that promises them wants your password.|Phishing
how do i make money|Do something useful for people who will pay for it|Anybody who promises it quickly wants yours.|Money
how do i copy and paste|Ctrl and C, then Ctrl and V|Ctrl and X takes the thing away as it copies it.|Keyboard
what does ctrl z do|It undoes the last thing you did|Ctrl and Y does it again.|Keyboard
what does alt f4 do|It closes the window that you are in|Don’t trust anybody who tells you to press it.|Keyboard
what do the f keys do|It depends on the program|F stands for function. F11 often makes a page fill the screen.|Keyboard
what is incognito mode|Browsing that your own computer doesn’t remember|The websites, the network and the Wi-Fi still see you.|Web browser
is it safe to turn a pc off at the wall|Not while it is running|Shut it down first. The switch at the back is fine after that.|Power supply
should i leave my pc on overnight|You can, but sleep mode uses far less power|Turning it off now and then helps too.|Power supply
who invented the light bulb first|Several people, a few months apart|Joseph Swan in England and Thomas Edison in the United States both had good ones by about 1879.|LED
who invented the aeroplane|The Wright brothers|Their first flight was in 1903 and lasted 12 seconds.|Aeroplane
who discovered penicillin|Alexander Fleming|It was in 1928, by accident, on a dish that he had forgotten to wash.|Bacteria
who discovered dna|Friedrich Miescher found it in 1869|Its shape was worked out in 1953, with the help of Rosalind Franklin’s pictures.|DNA
who was the first woman in space|Valentina Tereshkova|She orbited the Earth 48 times in 1963.|Rocket
when did the berlin wall come down|9 November 1989|It had divided the city for 28 years.|Cold War
when did the romans invade britain|In the year 43|Julius Caesar had two tries about a hundred years earlier. They stayed until about 410.|Romans
what started world war 1|The shooting of Archduke Franz Ferdinand, in June 1914|Countries had promised to help each other, so one war pulled in the rest.|World War I
what is a leap second|One extra second added to a year|It keeps clocks in step with the Earth. There has not been one since 2016.|
what is dark matter|Something heavy in space that nobody can see|We know it is there because galaxies turn too fast without it.|Black hole
what is the largest animal that ever lived|The blue whale|It is heavier than any dinosaur that we know of.|Blue whale
what is the national animal of scotland|The unicorn|It has been since the Middle Ages.|Scotland
how do you make slime|PVA glue, a little bicarbonate of soda, and contact lens solution|Add the solution a few drops at a time and keep stirring. Keep it off the carpet, and wash your hands after.|
how do you make a paper aeroplane|Fold it in half, then the corners to the middle, twice|Fold it back along the middle and bring the wings down. Throw it gently.|Aeroplane
how do you make toast|Bread, toaster, two minutes|Butter it while it is hot.|Bread
how do you make a cup of tea|Boiling water on the bag for three or four minutes|Milk after, for most people. Then hide the biscuits.|Tea`);

/* A few words in other languages */
export const PHRASES = { langs: ['French', 'Spanish', 'German', 'Italian', 'Portuguese', 'Welsh', 'Japanese'], hello: ['bonjour', 'hola', 'hallo', 'ciao', 'olá', 'helo', 'konnichiwa'], goodbye: ['au revoir', 'adiós', 'auf Wiedersehen', 'arrivederci', 'adeus', 'hwyl fawr', 'sayōnara'], please: ['s’il vous plaît', 'por favor', 'bitte', 'per favore', 'por favor', 'os gwelwch yn dda', 'onegai shimasu'], 'thank you': ['merci', 'gracias', 'danke', 'grazie', 'obrigado (or obrigada)', 'diolch', 'arigatō'], yes: ['oui', 'sí', 'ja', 'sì', 'sim', 'ie', 'hai'], no: ['non', 'no', 'nein', 'no', 'não', 'na', 'iie'], cat: ['chat', 'gato', 'Katze', 'gatto', 'gato', 'cath', 'neko'], dog: ['chien', 'perro', 'Hund', 'cane', 'cão', 'ci', 'inu'], computer: ['ordinateur', 'ordenador', 'Computer', 'computer', 'computador', 'cyfrifiadur', 'konpyūta'], friend: ['ami (or amie)', 'amigo (or amiga)', 'Freund (or Freundin)', 'amico (or amica)', 'amigo (or amiga)', 'ffrind', 'tomodachi'], water: ['eau', 'agua', 'Wasser', 'acqua', 'água', 'dŵr', 'mizu'], school: ['école', 'escuela', 'Schule', 'scuola', 'escola', 'ysgol', 'gakkō'], 'good morning': ['bonjour', 'buenos días', 'guten Morgen', 'buongiorno', 'bom dia', 'bore da', 'ohayō'], 'good night': ['bonne nuit', 'buenas noches', 'gute Nacht', 'buona notte', 'boa noite', 'nos da', 'oyasumi'], 'i love you': ['je t’aime', 'te quiero', 'ich liebe dich', 'ti amo', 'eu te amo', 'rwy’n dy garu di', 'aishiteru'] };
export const JOKES = ['Why did the PC go to the doctor? It had a virus.', 'Why was the computer cold? It left its Windoze open.', 'Why did the graphics card break up with the power supply? It needed more space, and 450 watts.', 'What is a computer’s favourite snack? Chips.', 'I would tell you a joke about USB, but you would get it the wrong way round twice first.', 'Why don’t robots panic? They have nerves of steel.', 'Why did the cable go to school? It wanted to be a little brighter.', 'There are 10 kinds of people: those who know binary and those who don’t.'];
