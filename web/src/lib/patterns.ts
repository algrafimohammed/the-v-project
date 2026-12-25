import type { Locale } from './i18n';

/**
 * Arabic patterns (أوزان): a short note on what each one usually makes, written once per
 * pattern, and the possible patterns of a root made by rule. Roots and the patterns of real
 * words come from the dictionaries and the analyzer; these notes and the possible patterns
 * are general, and a possible pattern is never given a meaning.
 */

const DIAC = /[\u064B-\u0652\u0670\u0640]/g;
/** Without vowel marks, and with the plain alif for its hamza and wasla forms (as the data's keys are). */
/** Shows a wasla alif (ٱ) that carries a short vowel as a plain alif, as books print it. */
export function tidyAr(text: string): string {
	return text.replace(/\u0671(?=[\u064E-\u0650])/g, '\u0627');
}

export function bareAr(text: string): string {
	return text.replace(DIAC, '').replace(/[أإآٱ]/g, 'ا');
}

type Note = Record<Locale, string>;
const n = (en: string, ar: string, it: string, fa: string): Note => ({ en, ar, it, fa });

/** Verb patterns, by the pattern without vowels. */
const VERB: Record<string, Note> = {
	فعل: n('Form I: the basic verb.', 'الوزن الأول: الفعل المجرد.', 'Forma I: il verbo di base.', 'باب اول: فعل ساده.'),
	فعّل: n('Form II: doing it to something, often more strongly, or making it happen.', 'الوزن الثاني: للتكثير أو للتعدية.', 'Forma II: farlo a qualcosa, spesso con più forza, o farlo accadere.', 'باب دوم: برای شدت یا متعدی کردن.'),
	فاعل: n('Form III: doing it with or to someone else.', 'الوزن الثالث: للمشاركة.', 'Forma III: farlo con qualcun altro o verso di lui.', 'باب سوم: برای مشارکت با دیگری.'),
	افعل: n('Form IV: making it happen.', 'الوزن الرابع: للتعدية.', 'Forma IV: far sì che accada.', 'باب چهارم: برای متعدی کردن.'),
	تفعّل: n('Form V: undergoing a Form II action, or doing it to oneself.', 'الوزن الخامس: لمطاوعة فعّل.', 'Forma V: subire un’azione di forma II, o farla a sé stessi.', 'باب پنجم: پذیرش کار باب دوم.'),
	تفاعل: n('Form VI: doing it together, to one another.', 'الوزن السادس: للمشاركة بين اثنين أو أكثر.', 'Forma VI: farlo insieme, l’uno all’altro.', 'باب ششم: انجام کار با هم و دوسویه.'),
	انفعل: n('Form VII: undergoing it.', 'الوزن السابع: للمطاوعة.', 'Forma VII: subirlo.', 'باب هفتم: پذیرش کار (مطاوعه).'),
	افتعل: n('Form VIII: often doing it for oneself.', 'الوزن الثامن: للمطاوعة أو الاتخاذ.', 'Forma VIII: spesso farlo per sé.', 'باب هشتم: اغلب انجام کار برای خود.'),
	افعلّ: n('Form IX: becoming a colour or having a defect.', 'الوزن التاسع: للألوان والعيوب.', 'Forma IX: prendere un colore o avere un difetto.', 'باب نهم: برای رنگ‌ها و عیب‌ها.'),
	استفعل: n('Form X: asking for it, or finding something to be so.', 'الوزن العاشر: للطلب أو لوجود الشيء على صفة.', 'Forma X: chiederlo, o ritenere che qualcosa sia così.', 'باب دهم: برای طلب یا یافتن چیزی بر صفتی.'),
	فعلل: n('A verb of a four-letter root.', 'فعل رباعي مجرد.', 'Un verbo di radice a quattro lettere.', 'فعل چهارحرفی ساده.'),
	تفعلل: n('Undergoing a four-letter verb.', 'مطاوع الرباعي.', 'Subire l’azione di un verbo a quattro lettere.', 'پذیرش کار فعل چهارحرفی.')
};

/** Noun and adjective patterns, by the pattern without vowels; a few depend on their vowels. */
const NOUN: Record<string, Note> = {
	فاعل: n('Active participle: the one who does it.', 'اسم فاعل: من يقوم بالفعل.', 'Participio attivo: chi lo fa.', 'اسم فاعل: انجام‌دهندهٔ کار.'),
	فاعلة: n('Feminine active participle: she who does it, or a thing that does it.', 'اسم فاعل مؤنث: من تقوم بالفعل أو ما يقوم به.', 'Participio attivo femminile: colei che lo fa, o una cosa che lo fa.', 'اسم فاعل مؤنث: زنی یا چیزی که کار را انجام می‌دهد.'),
	مفعول: n('Passive participle: the one it is done to.', 'اسم مفعول: من وقع عليه الفعل.', 'Participio passivo: ciò che lo subisce.', 'اسم مفعول: آنچه کار بر آن انجام می‌شود.'),
	فعّال: n('One who does it a lot, or does it for a living.', 'صيغة مبالغة أو اسم حرفة.', 'Chi lo fa spesso, o per mestiere.', 'صیغهٔ مبالغه یا نام پیشه.'),
	فعّالة: n('One who does it a lot, or a tool or machine that does it.', 'صيغة مبالغة أو اسم آلة.', 'Chi lo fa spesso, o uno strumento o una macchina che lo fa.', 'صیغهٔ مبالغه یا نام ابزار و دستگاه.'),
	فعيل: n('A lasting quality, or sometimes one it is done to.', 'صفة مشبهة، وقد يأتي بمعنى مفعول.', 'Una qualità durevole, o a volte chi lo subisce.', 'صفت مشبهه، گاهی به معنای مفعول.'),
	فعيلة: n('Feminine of فعيل, or a thing with that quality.', 'مؤنث فعيل أو اسم لما اتصف بالصفة.', 'Femminile di فعيل, o una cosa con quella qualità.', 'مؤنث فعيل یا نام چیزی با آن صفت.'),
	فعلان: n('A passing state, such as hunger or anger.', 'صفة مشبهة لحال عارضة كالجوع والغضب.', 'Uno stato passeggero, come fame o rabbia.', 'صفت حالتی گذرا مانند گرسنگی یا خشم.'),
	افعل: n('A colour or defect, or "more" (the comparative).', 'صفة للون أو العيب، أو اسم تفضيل.', 'Un colore o un difetto, o il comparativo ("più").', 'صفت رنگ یا عیب، یا صفت برتر.'),
	مفعل: n('The place or time where it happens.', 'اسم مكان أو زمان.', 'Il luogo o il tempo in cui accade.', 'اسم مکان یا زمان.'),
	مفعلة: n('A place where it happens or is found, often in plenty.', 'اسم مكان، وكثيرًا ما يدل على الكثرة.', 'Un luogo dove accade o si trova, spesso in abbondanza.', 'اسم مکان، اغلب جای فراوانی چیزی.'),
	مفعال: n('A tool for doing it.', 'اسم آلة.', 'Uno strumento per farlo.', 'اسم ابزار.'),
	فعالة: n('A craft or trade, or a quality.', 'اسم حرفة أو صفة.', 'Un mestiere, o una qualità.', 'نام پیشه یا صفت.'),
	فعلة: n('One time it is done, or the way it is done.', 'اسم المرة أو اسم الهيئة.', 'Una volta che si fa, o il modo di farlo.', 'یک بار انجام کار یا چگونگی آن.'),
	فعل: n('A verbal noun: the doing of it, or a thing.', 'مصدر أو اسم.', 'Un nome verbale: il farlo, o una cosa.', 'مصدر یا اسم.'),
	فعال: n('A verbal noun, often of Form III, or a plural.', 'مصدر، كثيرًا ما يكون للوزن الثالث، أو جمع.', 'Un nome verbale, spesso della forma III, o un plurale.', 'مصدر، اغلب باب سوم، یا جمع.'),
	فعلي: n('Related to the thing (a nisba adjective).', 'اسم منسوب.', 'Relativo alla cosa (aggettivo di relazione).', 'صفت نسبی: مربوط به آن چیز.'),
	تفعيل: n('Verbal noun of Form II: the doing of it.', 'مصدر الوزن الثاني.', 'Nome verbale della forma II.', 'مصدر باب دوم.'),
	مفاعلة: n('Verbal noun of Form III.', 'مصدر الوزن الثالث.', 'Nome verbale della forma III.', 'مصدر باب سوم.'),
	افعال: n('Verbal noun of Form IV, or a plural.', 'مصدر الوزن الرابع أو جمع.', 'Nome verbale della forma IV, o un plurale.', 'مصدر باب چهارم یا جمع.'),
	تفعّل: n('Verbal noun of Form V.', 'مصدر الوزن الخامس.', 'Nome verbale della forma V.', 'مصدر باب پنجم.'),
	تفاعل: n('Verbal noun of Form VI.', 'مصدر الوزن السادس.', 'Nome verbale della forma VI.', 'مصدر باب ششم.'),
	انفعال: n('Verbal noun of Form VII.', 'مصدر الوزن السابع.', 'Nome verbale della forma VII.', 'مصدر باب هفتم.'),
	افتعال: n('Verbal noun of Form VIII.', 'مصدر الوزن الثامن.', 'Nome verbale della forma VIII.', 'مصدر باب هشتم.'),
	استفعال: n('Verbal noun of Form X.', 'مصدر الوزن العاشر.', 'Nome verbale della forma X.', 'مصدر باب دهم.'),
	مفعّل: n('Participle of Form II: the one who does it, or it is done to.', 'اسم فاعل أو مفعول من الوزن الثاني.', 'Participio della forma II: chi lo fa, o chi lo subisce.', 'اسم فاعل یا مفعول باب دوم.'),
	متفعّل: n('Active participle of Form V.', 'اسم فاعل من الوزن الخامس.', 'Participio attivo della forma V.', 'اسم فاعل باب پنجم.'),
	مفاعل: n('Participle of Form III, or a plural.', 'اسم فاعل أو مفعول من الوزن الثالث، أو جمع.', 'Participio della forma III, o un plurale.', 'اسم فاعل یا مفعول باب سوم، یا جمع.'),
	متفاعل: n('Active participle of Form VI.', 'اسم فاعل من الوزن السادس.', 'Participio attivo della forma VI.', 'اسم فاعل باب ششم.'),
	مفتعل: n('Participle of Form VIII.', 'اسم فاعل أو مفعول من الوزن الثامن.', 'Participio della forma VIII.', 'اسم فاعل یا مفعول باب هشتم.'),
	منفعل: n('Participle of Form VII.', 'اسم فاعل من الوزن السابع.', 'Participio della forma VII.', 'اسم فاعل باب هفتم.'),
	مستفعل: n('Participle of Form X.', 'اسم فاعل أو مفعول من الوزن العاشر.', 'Participio della forma X.', 'اسم فاعل یا مفعول باب دهم.'),
	فعللة: n('Verbal noun of a four-letter verb.', 'مصدر الرباعي.', 'Nome verbale di un verbo a quattro lettere.', 'مصدر فعل چهارحرفی.'),
	فعلل: n('A noun of a four-letter root.', 'اسم رباعي.', 'Un nome di radice a quattro lettere.', 'اسم چهارحرفی.')
};

/** Patterns the same letters stand for, told apart by their vowels. */
const BY_VOWELS: Record<string, Note> = {
	فَعُول: n('One who does it a lot.', 'صيغة مبالغة.', 'Chi lo fa molto.', 'صیغهٔ مبالغه.'),
	فُعُول: n('A verbal noun, or a plural.', 'مصدر أو جمع.', 'Un nome verbale, o un plurale.', 'مصدر یا جمع.'),
	مُفْعِل: n('Active participle of Form IV: the one who makes it happen.', 'اسم فاعل من الوزن الرابع.', 'Participio attivo della forma IV.', 'اسم فاعل باب چهارم.'),
	مُفْعَل: n('Passive participle of Form IV.', 'اسم مفعول من الوزن الرابع.', 'Participio passivo della forma IV.', 'اسم مفعول باب چهارم.'),
	مِفْعَل: n('A tool for doing it.', 'اسم آلة.', 'Uno strumento per farlo.', 'اسم ابزار.'),
	مِفْعَلَة: n('A tool for doing it.', 'اسم آلة.', 'Uno strumento per farlo.', 'اسم ابزار.'),
	فِعْلَة: n('The way it is done.', 'اسم الهيئة.', 'Il modo in cui si fa.', 'چگونگی انجام کار.'),
	فَعْلَة: n('One time it is done.', 'اسم المرة.', 'Una volta che si fa.', 'یک بار انجام کار.'),
	مُفَعِّل: n('Active participle of Form II: the one who does it.', 'اسم فاعل من الوزن الثاني.', 'Participio attivo della forma II.', 'اسم فاعل باب دوم.'),
	مُفَعَّل: n('Passive participle of Form II: the one it is done to.', 'اسم مفعول من الوزن الثاني.', 'Participio passivo della forma II.', 'اسم مفعول باب دوم.')
};

/** A pattern's letters without its short vowels, keeping the shadda that tells فعّل from فعل. */
export function patternKey(pat: string): string {
	return pat.replace(/[\u064B-\u0650\u0652\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا');
}

/** Where a verb pattern comes in the usual order of the forms (I to X), for listing. */
const FORM_ORDER = ['فعل', 'فعّل', 'فاعل', 'افعل', 'تفعّل', 'تفاعل', 'انفعل', 'افتعل', 'افعلّ', 'استفعل', 'فعلل', 'تفعلل'];
export function formRank(pat: string): number {
	const i = FORM_ORDER.indexOf(patternKey(pat));
	return i < 0 ? FORM_ORDER.length : i;
}

/** The short note on what a pattern usually makes, if there is one. */
export function patternNote(pat: string, pos: string, locale: Locale): string | null {
	const exact = BY_VOWELS[pat.replace(/ٱ/g, 'ا')];
	if (exact) return exact[locale];
	const note = (pos === 'verb' ? VERB : NOUN)[patternKey(pat)];
	return note ? note[locale] : null;
}

/** Patterns that can be made from any three-letter root, in the order they're usually taught. */
const POSSIBLE3: { pat: string; pos: 'verb' | 'noun' }[] = [
	{ pat: 'فَعَلَ', pos: 'verb' },
	{ pat: 'فَعَّلَ', pos: 'verb' },
	{ pat: 'فاعَلَ', pos: 'verb' },
	{ pat: 'أَفْعَلَ', pos: 'verb' },
	{ pat: 'تَفَعَّلَ', pos: 'verb' },
	{ pat: 'تَفاعَلَ', pos: 'verb' },
	{ pat: 'اِنْفَعَلَ', pos: 'verb' },
	{ pat: 'اِفْتَعَلَ', pos: 'verb' },
	{ pat: 'اِسْتَفْعَلَ', pos: 'verb' },
	{ pat: 'فاعِل', pos: 'noun' },
	{ pat: 'مَفْعُول', pos: 'noun' },
	{ pat: 'فَعّال', pos: 'noun' },
	{ pat: 'فَعِيل', pos: 'noun' },
	{ pat: 'مَفْعَل', pos: 'noun' },
	{ pat: 'مَفْعَلَة', pos: 'noun' },
	{ pat: 'مِفْعال', pos: 'noun' },
	{ pat: 'فِعالَة', pos: 'noun' },
	{ pat: 'فَعْلَة', pos: 'noun' },
	{ pat: 'تَفْعِيل', pos: 'noun' },
	{ pat: 'إِفْعال', pos: 'noun' },
	{ pat: 'اِسْتِفْعال', pos: 'noun' }
];
const POSSIBLE4: { pat: string; pos: 'verb' | 'noun' }[] = [
	{ pat: 'فَعْلَلَ', pos: 'verb' },
	{ pat: 'تَفَعْلَلَ', pos: 'verb' },
	{ pat: 'فَعْلَلَة', pos: 'noun' },
	{ pat: 'مُفَعْلِل', pos: 'noun' }
];

/** A root's letters put into a pattern: ف ع ل stand for the first, second and last letters. */
export function fillPattern(pat: string, root: string[]): string {
	let i = 0;
	const slots = root.length === 4 ? [0, 1, 2, 3] : [0, 1, 2];
	return [...pat]
		.map((ch) => {
			if (ch === 'ف') return root[slots[0]];
			if (ch === 'ع') return root[slots[1]];
			if (ch === 'ل') return root[slots[Math.min(2 + i++, slots.length - 1)]];
			return ch;
		})
		.join('');
}

/**
 * The patterns a root could take by rule but that no word in the data shows yet. Roots with a
 * weak letter (و ي ا ء) change their letters in ways the rule can't show, so they get none.
 */
export function possiblePatterns(root: string, attested: string[]): { pat: string; pos: 'verb' | 'noun'; word: string }[] {
	const letters = root.split(' ').filter(Boolean);
	if (letters.some((x) => 'وياءأإآئؤى'.includes(x))) return [];
	if (letters.length === 4) return POSSIBLE4.filter((p) => !attested.includes(patternKey(p.pat))).map((p) => ({ ...p, word: fillPattern(p.pat, letters) }));
	if (letters.length !== 3) return [];
	const doubled = letters[1] === letters[2];
	return POSSIBLE3.filter((p) => !attested.includes(patternKey(p.pat)) && !(doubled && p.pos === 'verb')).map((p) => ({ ...p, word: fillPattern(p.pat, letters) }));
}
