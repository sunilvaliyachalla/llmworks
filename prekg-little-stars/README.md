# Little Stars Pre-KG

Games for four-year-olds, in Malayalam and English. Plain HTML, no build step.

- `index.html`: start page
- `tap.html`: tap and hear numbers, letters and days
- `studio.html`: writing, colouring and drawing
- `splash.html`: paint-gun colouring
- `songs.html`, `songs.js`, `songs/`: songs sung by real people, with the words lighting up in time (see "Who sings")
- `games.html`, `games.js`: 17 short games, `?g=name`
- `write.html`, `write.js`, `strokes.js`: writing letters and numbers, `?s=ml|en|num`. The order of the Malayalam strokes follows the clips of the University of Texas at Austin (malayalam.la.utexas.edu, CC BY 4.0)
- `pics2.js`: colouring pages for the Malayalam vowels, numbers and shapes (`studio.html?m=mlcol`, `?m=numcol`)
- `pics.js`: the A to Z pictures, drawn for these pages, used in the games and for colouring (`studio.html?m=atoz`)
- `voice.js`: speech. Malayalam uses the phone's own voice, and the sound files in `ml/` when the phone has none. The files were made with eSpeak NG.

## Who sings

Each song on the page is a recording of a real person. `songs/voices.js` holds the words with the second each one is sung. If a recording can't load, the page plays the plain tune or beat instead.

| Song | Recording | Licence |
| --- | --- | --- |
| Jana Gana Mana | [Children at a school assembly](https://commons.wikimedia.org/wiki/File:Indian_National_Anthem_in_Indian_School.ogg), file by BajrangiByte, Wikimedia Commons. Words complete and in order; sung in about 67 seconds, slower than the official 52. Only the anthem itself is used, without what follows it | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Omanathinkal kidavo | [Malayalam study guide](https://malayalam.la.utexas.edu/?p=86) by Donald R. Davis, Jr., University of Texas at Austin. First four verses. Trimmed and made smaller | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Twinkle, twinkle; Mary had a little lamb | [Our Old Nursery Rhymes](https://archive.org/details/nursery_rhymes_librivox), student singers of Sigma Alpha Iota, California State University, Stanislaus, for LibriVox | Public domain |
| Baa, baa, black sheep | [The Baby's Opera](https://archive.org/details/thebabysopera_2103_librivox), Jenn Broda, for LibriVox | Public domain |
| A B C | [Alphabet Song](https://archive.org/details/KatieAlphabetSong), Katherine Vallillo. The song only, made smaller | [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/) |
| Row, row, row your boat | [Row Row Row Your Boat](https://archive.org/details/jamendo-634846), Bobby Cole. Sound unchanged | [CC BY-NC-ND 3.0](https://creativecommons.org/licenses/by-nc-nd/3.0/) |
| Rain, rain, go away (spoken) | [Rain Rain Go Away](https://archive.org/details/YourTeacherRainRainGoAway), Your Teacher. Sound unchanged | [CC BY-NC-ND 2.5](https://creativecommons.org/licenses/by-nc-nd/2.5/) |
| One, two, buckle my shoe (spoken) | [Mother Goose Nursery Rhymes](https://archive.org/details/MotherGooseNurseryRhymesRecited), Grant Raymond Barrett. One rhyme, first ten numbers | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) |

The last three may not be used to earn money, so take them out if the page ever does.

Hidden for now, because no recording of a real person that may be used was found: Kuttiyum thallayum, Maveli nadu vaneedum kalam, London Bridge. Their words and tunes are still in `songs.js` (list `HIDDEN`).
