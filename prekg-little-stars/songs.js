/* Songs: only the national anthem and songs old enough to be free. Each word: [text, notes] or [text, notes, english letters].
   Notes: letter + ' (higher) or , (lower) + beats. x = no tune, only the beat. _ = rest. */
window.SONGS = [
{ id:'jana', group:'ml', title:'ജനഗണമന', titleEn:'Jana Gana Mana', by:'രബീന്ദ്രനാഥ ടാഗോർ, 1911', plain:true, beat:.245, lines:[
 [['ജനഗണമന','c d e e e e','Jana-gana-mana'],['അധിനായക','e e e2 e e','adhinayaka'],['ജയ ഹേ','d e f2','jaya he']],
 [['ഭാരത','e2 e e','Bharata'],['ഭാഗ്യ','d2 d','bhagya'],['വിധാതാ','d b, d c5 _1','vidhata']],
 [['പഞ്ചാബ','c2 g g','Punjab'],['സിന്ധു','g2 g2','Sindh'],['ഗുജറാത്ത','g g g g','Gujarat'],['മറാഠാ','g f# a g','Maratha']],
 [['ദ്രാവിഡ','f2 f f','Dravida'],['ഉത്കല','f2 f e','Utkala'],['ബംഗാ','d f e5 _1','Banga']],
 [['വിന്ധ്യ','e2 e','Vindhya'],['ഹിമാചല','e e2 e d','Himachala'],['യമുനാ','g g g2','Yamuna'],['ഗംഗാ','f2 f2','Ganga']],
 [['ഉച്ഛല','e2 e e','uchchala'],['ജലധി','d d d','jaladhi'],['തരംഗാ','d b, d c5 _1','taranga']],
 [['തവ','c d','Tava'],['ശുഭ','e e','shubha'],['നാമേ','e2 e2','name'],['ജാഗേ','d e f5 _1','jage']],
 [['തവ','e f','tava'],['ശുഭ','g g','shubha'],['ആശിഷ','g2 f e','asisa'],['മാഗേ','d f e5 _1','mage']],
 [['ഗാഹേ','e2 e2','gahe'],['തവ','d d','tava'],['ജയ','d d','jaya'],['ഗാഥാ','b, d c5 _1','gatha']],
 [['ജനഗണ','g g g g','Jana-gana'],['മംഗല','g2 g g','mangala'],['ദായക','g2 g g','dayaka'],['ജയ ഹേ','f# a g2','jaya he']],
 [['ഭാരത','f2 f f','Bharata'],['ഭാഗ്യ','f2 f','bhagya'],['വിധാതാ',"e d f e5 _1",'vidhata']],
 [['ജയ ഹേ,',"b b c'5 _1",'Jaya he,'],['ജയ ഹേ,','b a b5 _1','jaya he,'],['ജയ ഹേ,','a g a5 _1','jaya he,']],
 [['ജയ','c c','jaya'],['ജയ','d d','jaya'],['ജയ','e e','jaya'],['ജയ ഹേ!','d e f8','jaya he!']]
]},
{ id:'kutti', group:'ml', emoji:'🦋', title:'കുട്ടിയും തള്ളയും', by:'കുമാരനാശാൻ', beat:.46, lines:[
 [['ഈ','x1'],['വല്ലിയിൽ','x2'],['നിന്നു','x2'],['ചെമ്മേ','x3']],
 [['പൂക്കൾ','x2'],['പോകുന്നിതാ','x3'],['പറന്നമ്മേ!','x3']],
 [['തെറ്റി!','x2'],['നിനക്കുണ്ണി','x3'],['ചൊല്ലാം','x3']],
 [['നൽപ്പൂമ്പാറ്റകളല്ലേ','x5'],['ഇതെല്ലാം.','x3']],
 [['മേൽക്കുമേലിങ്ങിവ','x5'],['പൊങ്ങീ','x3']],
 [['വിണ്ണിൽ','x2'],['നോക്കമ്മേ,','x2'],['എന്തൊരു','x2'],['ഭംഗി!','x2']],
 [['അയ്യോ!','x2'],['പോയ്ക്കൂടിക്കളിപ്പാൻ','x6']],
 [['അമ്മേ!','x2'],['വയ്യേ','x2'],['എനിക്കു','x2'],['പറപ്പാൻ!','x2']]
]},
{ id:'omana', group:'ml', emoji:'🌙', title:'ഓമനത്തിങ്കൾക്കിടാവോ', by:'ഇരയിമ്മൻ തമ്പി', beat:.62, lines:[
 [['ഓമനത്തിങ്കൾക്കിടാവോ','x5'],['നല്ല','x1']],
 [['കോമളത്താമരപ്പൂവോ','x6']],
 [['പൂവിൽ','x1'],['നിറഞ്ഞ','x2'],['മധുവോ','x3']],
 [['പരിപൂർണ്ണേന്ദു','x3'],['തന്റെ','x1'],['നിലാവോ','x2']],
 [['പുത്തൻ','x2'],['പവിഴക്കൊടിയോ','x4']],
 [['ചെറുതത്തകൾ','x2'],['കൊഞ്ചും','x2'],['മൊഴിയോ','x2']],
 [['ചാഞ്ചാടിയാടും','x4'],['മയിലോ','x2']],
 [['മൃദുപഞ്ചമം','x2'],['പാടും','x2'],['കുയിലോ','x2']]
]},
{ id:'maveli', group:'ml', emoji:'👑', title:'മാവേലി നാടു വാണീടും കാലം', by:'പഴയ ഓണപ്പാട്ട്', beat:.44, lines:[
 [['മാവേലി','x2'],['നാടു','x1'],['വാണീടും','x2'],['കാലം','x3']],
 [['മാനുഷരെല്ലാരും','x4'],['ഒന്നുപോലെ','x4']],
 [['ആമോദത്തോടെ','x3'],['വസിക്കും','x2'],['കാലം','x3']],
 [['ആപത്തങ്ങാർക്കും','x4'],['ഒട്ടില്ല','x2'],['താനും','x2']],
 [['കള്ളവുമില്ല','x4'],['ചതിയുമില്ല','x4']],
 [['എള്ളോളമില്ല','x4'],['പൊളിവചനം','x4']]
]},
{ id:'abc', group:'en', emoji:'🔤', title:'A B C', by:'Old tune, 1761', beat:.46, lines:[
 [['A','c'],['B','c'],['C','g'],['D','g'],['E','a'],['F','a'],['G','g2']],
 [['H','f'],['I','f'],['J','e'],['K','e'],['L','d.5'],['M','d.5'],['N','d.5'],['O','d.5'],['P','c2']],
 [['Q','g'],['R','g'],['S','f2'],['T','e'],['U','e'],['V','d2']],
 [['W','g.5 g.5 g'],['X','f2'],['Y','e'],['and','e'],['Z','d2']],
 [['Sing','c'],['it','c'],['with','g'],['me,','g'],['A','a'],['B','a'],['C!','g2']],
 [['Clap','f'],['your','f'],['hands','e'],['and','e'],['count','d'],['to','d'],['three!','c2']]
]},
{ id:'twinkle', group:'en', emoji:'⭐', title:'Twinkle, twinkle', by:'Jane Taylor, 1806', beat:.5, lines:[
 [['Twinkle,','c c'],['twinkle,','g g'],['little','a a'],['star,','g2']],
 [['How','f'],['I','f'],['wonder','e e'],['what','d'],['you','d'],['are!','c2']],
 [['Up','g'],['above','g f'],['the','f'],['world','e'],['so','e'],['high,','d2']],
 [['Like','g'],['a','g'],['diamond','f f'],['in','e'],['the','e'],['sky.','d2']],
 [['Twinkle,','c c'],['twinkle,','g g'],['little','a a'],['star,','g2']],
 [['How','f'],['I','f'],['wonder','e e'],['what','d'],['you','d'],['are!','c2']]
]},
{ id:'baa', group:'en', emoji:'🐑', title:'Baa, baa, black sheep', by:'Traditional, 1744', beat:.5, lines:[
 [['Baa,','c'],['baa,','c'],['black','g'],['sheep,','g']],
 [['Have','a.5'],['you','b.5'],['any',"c'.5 a.5"],['wool?','g2']],
 [['Yes','f'],['sir,','f'],['yes','e'],['sir,','e']],
 [['Three','d'],['bags','d'],['full.','c2']],
 [['One','g'],['for','g.5'],['the','g.5'],['master,','f f']],
 [['One','e'],['for','e.5'],['the','e.5'],['dame,','d2']],
 [['One','g'],['for','g.5'],['the','g.5'],['little','f.5 f.5'],['boy','f']],
 [['Who','e.5'],['lives','e.5'],['down','e.5'],['the','e.5'],['lane.','d2']],
 [['Baa,','c'],['baa,','c'],['black','g'],['sheep,','g']],
 [['Have','a.5'],['you','b.5'],['any',"c'.5 a.5"],['wool?','g2']],
 [['Yes','f'],['sir,','f'],['yes','e'],['sir,','e']],
 [['Three','d'],['bags','d'],['full.','c2']]
]},
{ id:'mary', group:'en', emoji:'🐏', title:'Mary had a little lamb', by:'Sarah Hale, 1830', beat:.42, lines:[
 [['Mary','e d'],['had','c'],['a','d'],['little','e e'],['lamb,','e2']],
 [['Little','d d'],['lamb,','d2'],['little','e g'],['lamb,','g2']],
 [['Mary','e d'],['had','c'],['a','d'],['little','e e'],['lamb,','e'],['its','e']],
 [['Fleece','d'],['was','d'],['white','e'],['as','d'],['snow.','c4']],
 [['Everywhere','e d c'],['that','d'],['Mary','e e'],['went,','e2']],
 [['Mary','d d'],['went,','d2'],['Mary','e g'],['went,','g2']],
 [['Everywhere','e d c'],['that','d'],['Mary','e e'],['went,','e'],['the','e']],
 [['Lamb','d'],['was','d'],['sure','e'],['to','d'],['go.','c4']]
]},
{ id:'row', group:'en', emoji:'🚣', title:'Row, row, row your boat', by:'Traditional, 1852', beat:.24, lines:[
 [['Row,','c3'],['row,','c3'],['row','c2'],['your','d'],['boat','e3']],
 [['Gently','e2 d'],['down','e2'],['the','f'],['stream.','g6']],
 [['Merrily,',"c' c' c'"],['merrily,','g g g'],['merrily,','e e e'],['merrily,','c c c']],
 [['Life','g2'],['is','f'],['but','e2'],['a','d'],['dream.','c6']]
]},
{ id:'london', group:'en', emoji:'🌉', title:'London Bridge', by:'Traditional, 1744', beat:.4, lines:[
 [['London','g1.5 a.5'],['Bridge','g'],['is','f'],['falling','e f'],['down,','g2']],
 [['Falling','d e'],['down,','f2'],['falling','e f'],['down,','g2']],
 [['London','g1.5 a.5'],['Bridge','g'],['is','f'],['falling','e f'],['down,','g2']],
 [['My','d2'],['fair','g2'],['lady.','e c3']]
]},
{ id:'rain', group:'en', emoji:'🌧️', title:'Rain, rain, go away', by:'Traditional', beat:.42, lines:[
 [['Rain,','g2'],['rain,','e2'],['go','g'],['away,','g e2']],
 [['Come','g'],['again','g e'],['another','a g g'],['day.','e2']],
 [['Little','g g'],['children','e e'],['want','g'],['to','g'],['play,','e2']],
 [['Rain,','g2'],['rain,','e2'],['go','g'],['away!','g e2']]
]},
{ id:'buckle', group:'en', emoji:'👟', title:'One, two, buckle my shoe', by:'Traditional, 1805', beat:.5, lines:[
 [['One,','x1'],['two,','x1'],['buckle','x1'],['my','x.5'],['shoe;','x1.5']],
 [['Three,','x1'],['four,','x1'],['knock','x1'],['at the','x.5'],['door;','x1.5']],
 [['Five,','x1'],['six,','x1'],['pick','x1'],['up','x.5'],['sticks;','x1.5']],
 [['Seven,','x1'],['eight,','x1'],['lay','x1'],['them','x.5'],['straight;','x1.5']],
 [['Nine,','x1'],['ten,','x1'],['a big','x1'],['fat','x.5'],['hen!','x1.5']]
]}
];
/* Hidden for now: no free recording by a real singer was found for these. Take an id out of the list to bring the song back. */
const HIDDEN = ['kutti', 'maveli', 'abc', 'mary', 'row', 'london', 'rain', 'buckle'];
window.SONGS = window.SONGS.filter(s => !HIDDEN.includes(s.id));
