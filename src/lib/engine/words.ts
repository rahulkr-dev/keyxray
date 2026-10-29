// Common English words, roughly ordered by frequency.
const RAW = `
the be to of and a in that have i it for not on with he as you do at this but his by from they we
say her she or an will my one all would there their what so up out if about who get which go me
when make can like time no just him know take people into year your good some could them see
other than then now look only come its over think also back after use two how our work first well
way even new want because any these give day most us is was are been has had were said did made
find long down very still own should through where much before must same right too here old many
great while last might since against high each small every large between under never world life
hand part place case week company system number group problem fact point home school night water
room mother area money story month lot study book eye job word business side kind head house
service friend father power hour game line end member law car city community name team minute idea
body information nothing ago lead social understand whether watch together follow around parent
stop face anything create public already speak others read level allow add office spend door
health person art sure such history party within grow result open change morning walk reason low
win research girl guy early food moment himself air teacher force offer enough education across
although remember foot second boy maybe toward able age policy everything love process music
including consider appear actually buy probably human wait serve market send expect sense build
stay fall oh nation plan cut college interest course someone experience behind reach local six
remain effect yeah suggest class control raise care perhaps little late hard field else pass former
sell major sometimes require along development themselves report role better effort decide rate
strong possible heart show leader light voice wife whole mind finally pull return free price less
according decision explain son hope develop view relationship carry town road drive arm true break
difference thank receive value building action full model join season society director position
player agree especially record pick wear paper special space ground form support event official
whose matter everyone center couple site project hit base activity star table need court produce
eat half situation easy cost industry figure street image itself phone either data cover quite
picture clear practice piece land recent describe product doctor wall worker news test movie
certain north personal simply third technology catch step baby computer type attention draw film
tree source red nearly organization choose cause hair century evidence window difficult listen
soon culture chance brother energy period summer realize hundred available plant likely
opportunity term short letter condition choice single rule daughter husband floor material economy
close thousand risk current fire future wrong involve anyone increase bank myself certainly west
sport board seek per subject private rest behavior deal performance throw top quickly past goal
bed order author fill represent focus foreign drop upon push nature color recently store reduce
sound note fine near movement page enter share common poor natural race concern series similar hot
language usually response rise animal factor decade article east save seven artist away scene stock
career despite central eight thus beyond happy exactly protect approach lie size dog fund serious
occur media ready sign thought list individual simple quality pressure accept answer resource
identify left meeting determine prepare whatever success argue cup particularly amount ability
staff recognize indicate character growth loss degree wonder region television box training pretty
trade everybody physical lay general feeling standard bill message fail outside arrive analysis
benefit forward present section glass skill sister professor operation financial stage compare
authority miss design sort act ten knowledge station blue state strategy clearly discuss indeed
truth song example check environment leg dark various rather laugh guess prove hang entire rock
forget claim remove manager enjoy network legal cold final main science green memory card above
seat cell establish nice trial expert spring firm radio visit management avoid imagine tonight
huge ball finish yourself theory impact respond statement maintain charge popular traditional onto
reveal direction employee contain peace apply play measure wide shake fly interview manage chair
fish particular camera structure perform bit weight suddenly discover production treat trip
evening affect inside conference unit style adult worry range mention deep edge specific writer
trouble necessary throughout challenge shoulder middle sea dream bar beautiful property instead
improve stuff garden quiet bright river island kitchen travel letter coffee cloud silver winter
`;

/** Unique common English words, lowercase, no punctuation. */
export const COMMON_WORDS: readonly string[] = [...new Set(RAW.trim().split(/\s+/))];

/** Small, fast, seedable PRNG (mulberry32) so word sequences are reproducible in tests. */
export function seededRandom(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Picks `count` random words, never repeating a word back to back. */
export function randomWords(
	count: number,
	random: () => number = Math.random,
	words: readonly string[] = COMMON_WORDS
): string[] {
	const picked: string[] = [];
	while (picked.length < count) {
		const word = words[Math.floor(random() * words.length)];
		if (word !== picked.at(-1)) picked.push(word);
	}
	return picked;
}
