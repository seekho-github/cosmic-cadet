/* Cosmic Cadet content: quiz bank, honesty dilemmas, levels 3-6.
   Question format: [question, CORRECT answer, [wrong answers], hint]  (options are shuffled at runtime) */
window.CC_QUIZ=[
["On the Moon, gravity is 1/6 of Earth's. A 60 lb backpack would weigh about…","10 lbs",["6 lbs","30 lbs","360 lbs"],"Divide 60 by 6!"],
["How many planets are in our Solar System?","8",["7","9","10"],"Pluto is now called a dwarf planet."],
["Which planet is called the Red Planet?","Mars",["Venus","Jupiter","Mercury"],"Its dusty soil is full of rust."],
["Which is the biggest planet?","Jupiter",["Earth","Mars","Saturn"],"It has a giant red storm."],
["What is 7 × 8?","56",["54","63","48"],"Remember: 5, 6, 7, 8 → 56 = 7 × 8."],
["What is 144 ÷ 12?","12",["11","14","10"],"What number times itself makes 144?"],
["What is half of 250?","125",["105","150","120"],"Half of 200 is 100. Half of 50 is 25."],
["What is 1/2 + 1/4?","3/4",["2/6","1/6","2/4"],"Turn 1/2 into 2/4 first."],
["12 apples are shared equally between 4 friends. How many does each get?","3",["4","2","8"],"Make 4 piles and deal the apples out."],
["Which shape has 6 square faces?","A cube",["A pyramid","A sphere","A cylinder"],"Think of a dice."],
["What gas do plants take in to make their food?","Carbon dioxide",["Oxygen","Helium","Smoke"],"We breathe it out!"],
["What does the Moon travel around?","The Earth",["Mars","Jupiter","The Sun"],"It circles our home planet."],
["How long does the Earth take to go around the Sun?","1 year",["1 day","1 month","10 years"],"It is how often your birthday comes!"],
["Which gas do we need to breathe?","Oxygen",["Helium","Smoke","Gold"],"Astronauts carry tanks of it."],
["Which of these can be recycled?","A glass jar",["A banana peel","A used tissue","Chewing gum"],"It can be melted and made into new things."],
["Reduce, Reuse, … what is the third R?","Recycle",["Repeat","Rest","Race"],"It turns old things into new things."],
["What happens to ice when it gets warm?","It melts",["It grows bigger","It turns into rock","It floats away as smoke"],"Think of ice cream on a hot day."],
["Which is the closest star to Earth?","The Sun",["The North Star","Mars","Sirius"],"It lights up our day."],
["How many sides does a hexagon have?","6",["5","8","7"],"'Hex' means six."],
["What force pulls things down to the ground?","Gravity",["Wind","Magnetism","Friction"],"It stops you floating away."],
["Why can't you hear sounds in outer space?","There is no air",["It is too bright","It is too hot","Stars are too loud"],"Sound needs something to travel through."],
["What is 9 × 9?","81",["72","80","91"],"9 × 10 is 90, then take away 9."],
["Which animal was the first to orbit the Earth, in 1957?","A dog named Laika",["A cat","A monkey","A rabbit"],"Dogs are our best friends."],
["What is 3/4 of 8?","6",["4","5","2"],"1/4 of 8 is 2. Now take three of them."],
["Which planet has beautiful rings?","Saturn",["Mars","Mercury","Earth"],"It is the sixth planet from the Sun."],
["What do we call the path a planet takes around the Sun?","An orbit",["A tunnel","A bridge","A ladder"],"Round and round it goes."],
["What is 100 − 37?","63",["73","67","57"],"Take away 40, then add 3 back."],
["Which season comes after winter?","Spring",["Autumn","Summer","Winter again"],"Flowers start to bloom."]
];
window.CC_DILEMMAS=[
["You broke a friend's toy and nobody saw. What do you do?","Tell the truth and help fix it",["Walk away and say nothing","Blame the cat"],"Honest friends are trusted friends."],
["The shop gave you too much change by mistake. What do you do?","Give it back to the cashier",["Keep it quietly","Spend it on sweets"],"It isn't your money."],
["You peeked at a friend's answers in a test. What do you do?","Tell the teacher the truth",["Hope nobody notices","Tell others to peek too"],"Telling the truth feels lighter."],
["You find a wallet on the playground. What do you do?","Hand it to a teacher",["Keep the money","Leave it on the ground"],"Someone is probably worried about it."],
["You ate the last cookie and your sister asks who did it.","Say it was you and say sorry",["Say you don't know","Say the dog did it"],"Own up, then offer to share next time."],
["You spilled paint on the floor and nobody is around.","Tell the teacher and help clean up",["Hide the paint","Go off and play"],"Mistakes are fine. Hiding them is the problem."]
];
window.CC_LEVELS=[
{name:"Mars Colony",intro:"Dust storm! You can only see nearby. Follow the compass! 🌪️",sky:0xd9825b,ground:0xb5532d,g:3.7,drain:15,grip:60,size:18,fog:[5,24],spawn:[0,12],
 plats:[[-10,-8,6,2.4,0xa0442a],[10,-10,6,3.2,0x934029],[11,10,6,2.4,0xa0442a]],stars:[[-10,-8,2.4],[10,-10,3.2],[11,10,2.4]]},
{name:"Asteroid Belt",intro:"Fuel only refills when you stand on a rock. Plan your jumps! ☄️",sky:0x0b0b2e,ground:0x555566,g:3,drain:24,grip:60,size:22,void:true,space:true,spawn:[0,10],
 plats:[[0,10,6,0,0x8a8a9a],[0,3,4,1,0x9a8a8a],[-7,-2,4,2.5,0x8a9a8a],[-3,-10,4,4,0x9a9a8a],[7,-6,4,3,0x8a8a9a],[10,-14,4,5,0x9a8a8a],[3,-17,4,6,0x8a9a8a],[-9,-16,4,3.5,0x9a9a8a]],
 stars:[[-3,-10,4],[10,-14,5],[-9,-16,3.5]]},
{name:"Ice Moon",intro:"Careful, the ice is slippery! 🧊",sky:0x0e2a4a,ground:0xcfeeff,g:3.7,drain:15,grip:1.1,size:16,space:true,spawn:[0,10],
 plats:[[-8,-6,4,1.2,0xa6d8f0],[8,-8,4,2,0x92c9e8],[-10,8,4,1.4,0xa6d8f0]],stars:[[-8,-6,1.2],[8,-8,2],[-10,8,1.4]]},
{name:"Space Station",intro:"Sort the trash: blue=Paper, yellow=Plastic, green=Glass. Then find 3 stars! 🛰️",sky:0x120a2a,ground:0x5a5a78,g:3.7,drain:15,grip:60,size:16,space:true,spawn:[0,12],
 plats:[[-12,6,5,2,0x8888aa],[12,6,5,3,0x7777aa],[0,-4,5,2.4,0x8888aa]],stars:[[-12,6,2],[12,6,3],[0,-4,2.4]],
 trash:[[-4,4,0],[3,5,1],[-2,-1,2],[5,1,0],[-6,-2,1],[2,-7,2]],bins:[[-12,-12,0],[12,-12,1],[0,-14,2]]}
];
