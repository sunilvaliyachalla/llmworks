# Little Stars Pre-KG

Games for four-year-olds, in Malayalam and English. Plain HTML, no build step.

- `index.html`: start page
- `tap.html`: tap and hear numbers, letters and days
- `studio.html`: writing, colouring and drawing
- `splash.html`: paint-gun colouring
- `songs.html`, `songs.js`: songs. The tune is made by the page; there is no recorded singing
- `games.html`, `games.js`: 17 short games, `?g=name`
- `write.html`, `write.js`, `strokes.js`: writing letters and numbers, `?s=ml|en|num`. The order of the Malayalam strokes follows the clips of the University of Texas at Austin (malayalam.la.utexas.edu, CC BY 4.0)
- `pics2.js`: colouring pages for the Malayalam vowels, numbers and shapes (`studio.html?m=mlcol`, `?m=numcol`)
- `pics.js`: the A to Z pictures, drawn for these pages, used in the games and for colouring (`studio.html?m=atoz`)
- `voice.js`: speech. Malayalam uses the phone's own voice, and the sound files in `ml/` when the phone has none. The files were made with eSpeak NG.
