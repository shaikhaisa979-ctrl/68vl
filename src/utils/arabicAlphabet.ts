import type { AvatarOption, BadgeDefinition } from '../types/curriculum';

export interface ArabicLetterItem {
  order: number;
  letter: string;
  name: string;
  word: string;
  wordWithHarakat: string;
  hint: string;
  writingSteps: string[];
  strokeGuidePaths: string[];
  accentBg: string;
  accentText: string;
  accentBorder: string;
}

export const ARABIC_ALPHABET: ArabicLetterItem[] = [
  {
    order: 1, letter: 'أ', name: 'أَلِف', word: 'أرنب', wordWithHarakat: 'أَرْنَب',
    hint: 'يقفز في الحديقة ويحب الجزر',
    writingSteps: ['نرسم عصا مستقيمة من الأعلى إلى السطر', 'نكتب الهمزة الصغيرة فوق الألف: نصف دائرة ثم خط مائل لليسار'],
    strokeGuidePaths: ['M120 55 L120 185', 'M132 32 C110 28 106 46 130 46 L108 50'],
    accentBg: 'bg-amber-50', accentText: 'text-amber-800', accentBorder: 'border-amber-200',
  },
  {
    order: 2, letter: 'ب', name: 'بَاء', word: 'بطة', wordWithHarakat: 'بَطَّة',
    hint: 'تسبح في البحيرة الزرقاء',
    writingSteps: ['نبدأ من اليمين فوق السطر وننزل برفق', 'نسير على السطر لليسار ثم نصعد قليلاً', 'نضع نقطة واحدة تحت الطبق'],
    strokeGuidePaths: ['M180 115 L180 148 Q180 162 155 162 L85 162 Q60 162 60 145 L60 118', 'M120 186 A4 4 0 1 0 120.1 186'],
    accentBg: 'bg-sky-50', accentText: 'text-sky-800', accentBorder: 'border-sky-200',
  },
  {
    order: 3, letter: 'ت', name: 'تَاء', word: 'تفاح', wordWithHarakat: 'تُفَّاح',
    hint: 'فاكهة لذيذة ومفيدة',
    writingSteps: ['نرسم طبقاً مثل الباء من اليمين إلى اليسار على السطر', 'نضع نقطتين جميلتين داخل الطبق من الأعلى'],
    strokeGuidePaths: ['M180 115 L180 148 Q180 162 155 162 L85 162 Q60 162 60 145 L60 118', 'M108 112 A4 4 0 1 0 108.1 112', 'M132 112 A4 4 0 1 0 132.1 112'],
    accentBg: 'bg-rose-50', accentText: 'text-rose-800', accentBorder: 'border-rose-200',
  },
  {
    order: 4, letter: 'ث', name: 'ثَاء', word: 'ثعلب', wordWithHarakat: 'ثَعْلَب',
    hint: 'حيوان ذكي ذيله كثيف',
    writingSteps: ['نرسم طبقاً عريضاً على السطر من اليمين لليسار', 'نضع ثلاث نقاط على شكل مثلث فوق الطبق'],
    strokeGuidePaths: ['M180 115 L180 148 Q180 162 155 162 L85 162 Q60 162 60 145 L60 118', 'M106 116 A4 4 0 1 0 106.1 116', 'M134 116 A4 4 0 1 0 134.1 116', 'M120 96 A4 4 0 1 0 120.1 96'],
    accentBg: 'bg-orange-50', accentText: 'text-orange-800', accentBorder: 'border-orange-200',
  },
  {
    order: 5, letter: 'ج', name: 'جِيم', word: 'جمل', wordWithHarakat: 'جَمَل',
    hint: 'سفينة الصحراء الصبور',
    writingSteps: ['نرسم خطاً مائلاً قصيراً من اليسار لليمين فوق السطر', 'ننزل ببطن دائري كبير تحت السطر', 'نضع نقطة واحدة داخل البطن'],
    strokeGuidePaths: ['M92 94 Q122 86 154 96 C125 110 88 134 92 162 C96 190 146 196 164 172', 'M124 148 A4 4 0 1 0 124.1 148'],
    accentBg: 'bg-emerald-50', accentText: 'text-emerald-800', accentBorder: 'border-emerald-200',
  },
  {
    order: 6, letter: 'ح', name: 'حَاء', word: 'حصان', wordWithHarakat: 'حِصَان',
    hint: 'يركض سريعاً في المرج',
    writingSteps: ['نرسم حاجباً مقوساً فوق السطر من اليسار لليمين', 'ننزل بنصف دائرة كبيرة تحت السطر بدون أي نقاط'],
    strokeGuidePaths: ['M92 94 Q122 86 154 96 C125 110 88 134 92 162 C96 190 146 196 164 172'],
    accentBg: 'bg-amber-50', accentText: 'text-amber-800', accentBorder: 'border-amber-200',
  },
  {
    order: 7, letter: 'خ', name: 'خَاء', word: 'خروف', wordWithHarakat: 'خَرُوف',
    hint: 'صوفه أبيض ناعم',
    writingSteps: ['نرسم شكل الحاء تماماً: حاجب فوق السطر وبطن تحته', 'نضع نقطة واحدة فوق الرأس'],
    strokeGuidePaths: ['M92 94 Q122 86 154 96 C125 110 88 134 92 162 C96 190 146 196 164 172', 'M122 68 A4 4 0 1 0 122.1 68'],
    accentBg: 'bg-teal-50', accentText: 'text-teal-800', accentBorder: 'border-teal-200',
  },
  {
    order: 8, letter: 'د', name: 'دَال', word: 'دب', wordWithHarakat: 'دُبّ',
    hint: 'يحب العسل اللذيذ',
    writingSteps: ['ننزل بخط مائل قصير من الأعلى نحو السطر', 'ننعطف لليسار على السطر بدون نقاط'],
    strokeGuidePaths: ['M134 92 Q148 122 146 152 L92 156'],
    accentBg: 'bg-sky-50', accentText: 'text-sky-800', accentBorder: 'border-sky-200',
  },
  {
    order: 9, letter: 'ذ', name: 'ذَال', word: 'ذئب', wordWithHarakat: 'ذِئْب',
    hint: 'يعيش في الغابة الواسعة',
    writingSteps: ['نرسم الدال جالسة على السطر', 'نضع نقطة واحدة فوقها'],
    strokeGuidePaths: ['M134 92 Q148 122 146 152 L92 156', 'M132 68 A4 4 0 1 0 132.1 68'],
    accentBg: 'bg-stone-100', accentText: 'text-stone-800', accentBorder: 'border-stone-300',
  },
  {
    order: 10, letter: 'ر', name: 'رَاء', word: 'رمان', wordWithHarakat: 'رُمَّان',
    hint: 'ثماره حبات ياقوتية حمراء',
    writingSteps: ['نبدأ بسن صغير فوق السطر', 'نتزحلق بقوس لطيف تحت السطر لليسار'],
    strokeGuidePaths: ['M146 105 Q150 145 126 168 Q105 186 84 184'],
    accentBg: 'bg-rose-50', accentText: 'text-rose-800', accentBorder: 'border-rose-200',
  },
  {
    order: 11, letter: 'ز', name: 'زَاي', word: 'زرافة', wordWithHarakat: 'زَرَافَة',
    hint: 'رقبتها طويلة وتأكل أوراق الشجر',
    writingSteps: ['نرسم قوس الراء يتزحلق تحت السطر', 'نضع نقطة فوق رأس الزاي'],
    strokeGuidePaths: ['M146 105 Q150 145 126 168 Q105 186 84 184', 'M144 76 A4 4 0 1 0 144.1 76'],
    accentBg: 'bg-amber-50', accentText: 'text-amber-800', accentBorder: 'border-amber-200',
  },
  {
    order: 12, letter: 'س', name: 'سِين', word: 'سمكة', wordWithHarakat: 'سَمَكَة',
    hint: 'تسبح برشاقة في البحر',
    writingSteps: ['نرسم ثلاث أسنان صغيرة من اليمين لليسار', 'ننزل بكأس دائري عميق تحت السطر ثم نصعد لليسار'],
    strokeGuidePaths: ['M182 118 Q174 140 162 118 Q152 140 140 118 Q132 140 120 122 L120 160 C120 188 74 188 70 156 L70 132'],
    accentBg: 'bg-cyan-50', accentText: 'text-cyan-800', accentBorder: 'border-cyan-200',
  },
  {
    order: 13, letter: 'ش', name: 'شِين', word: 'شمس', wordWithHarakat: 'شَمْس',
    hint: 'تضيء السماء بنورها الدافئ',
    writingSteps: ['نرسم السين بثلاث أسنان وكأس عميق', 'نضع ثلاث نقاط مثلثة فوق الأسنان'],
    strokeGuidePaths: ['M182 118 Q174 140 162 118 Q152 140 140 118 Q132 140 120 122 L120 160 C120 188 74 188 70 156 L70 132', 'M144 92 A4 4 0 1 0 144.1 92', 'M168 92 A4 4 0 1 0 168.1 92', 'M156 74 A4 4 0 1 0 156.1 74'],
    accentBg: 'bg-yellow-50', accentText: 'text-yellow-800', accentBorder: 'border-yellow-200',
  },
  {
    order: 14, letter: 'ص', name: 'صَاد', word: 'صقر', wordWithHarakat: 'صَقْر',
    hint: 'طائر قوي يحلق عالياً',
    writingSteps: ['نرسم قبة بيضاوية مقفلة على السطر مع سن صغير', 'ننزل بكأس دائري جميل تحت السطر'],
    strokeGuidePaths: ['M130 146 Q155 102 182 126 Q186 146 126 146 L120 162 C116 188 70 188 68 156 L68 134'],
    accentBg: 'bg-emerald-50', accentText: 'text-emerald-800', accentBorder: 'border-emerald-200',
  },
  {
    order: 15, letter: 'ض', name: 'ضَاد', word: 'ضفدع', wordWithHarakat: 'ضِفْدَع',
    hint: 'يقفز على أوراق الزنبق',
    writingSteps: ['نرسم الصاد بقبتها وكأسها تحت السطر', 'نضع نقطة واحدة فوق القبة'],
    strokeGuidePaths: ['M130 146 Q155 102 182 126 Q186 146 126 146 L120 162 C116 188 70 188 68 156 L68 134', 'M156 88 A4 4 0 1 0 156.1 88'],
    accentBg: 'bg-lime-50', accentText: 'text-lime-800', accentBorder: 'border-lime-200',
  },
  {
    order: 16, letter: 'ط', name: 'طَاء', word: 'طائرة', wordWithHarakat: 'طَائِرَة',
    hint: 'تحلّق فوق السحاب الأبيض',
    writingSteps: ['نرسم قبة بيضاوية جالسة على السطر', 'ننزل بعصا مستقيمة من الأعلى لتلامس القبة'],
    strokeGuidePaths: ['M92 154 L168 154 Q178 122 142 120 Q114 122 92 154', 'M116 58 L116 152'],
    accentBg: 'bg-sky-50', accentText: 'text-sky-800', accentBorder: 'border-sky-200',
  },
  {
    order: 17, letter: 'ظ', name: 'ظَاء', word: 'ظبي', wordWithHarakat: 'ظَبْي',
    hint: 'غزال رشيق سريع الجري',
    writingSteps: ['نرسم الطاء مع عصاها الواقفة', 'نضع نقطة واحدة بجانب العصا'],
    strokeGuidePaths: ['M92 154 L168 154 Q178 122 142 120 Q114 122 92 154', 'M116 58 L116 152', 'M148 92 A4 4 0 1 0 148.1 92'],
    accentBg: 'bg-orange-50', accentText: 'text-orange-800', accentBorder: 'border-orange-200',
  },
  {
    order: 18, letter: 'ع', name: 'عَيْن', word: 'عصفور', wordWithHarakat: 'عُصْفُور',
    hint: 'يغرد بأجمل الألحان كل صباح',
    writingSteps: ['نرسم نصف دائرة صغيرة مفتوحة لليمين فوق السطر', 'ننزل بنصف دائرة كبيرة تحت السطر'],
    strokeGuidePaths: ['M142 86 C110 78 106 116 138 118 C96 122 86 168 116 184 C142 196 162 184 170 172'],
    accentBg: 'bg-teal-50', accentText: 'text-teal-800', accentBorder: 'border-teal-200',
  },
  {
    order: 19, letter: 'غ', name: 'غَيْن', word: 'غزال', wordWithHarakat: 'غَزَال',
    hint: 'عيناه جميلتان وخطواته خفيفة',
    writingSteps: ['نرسم حرف العين برأسه الصغير وبطنه الكبير', 'نضع نقطة واحدة فوق الرأس'],
    strokeGuidePaths: ['M142 86 C110 78 106 116 138 118 C96 122 86 168 116 184 C142 196 162 184 170 172', 'M126 62 A4 4 0 1 0 126.1 62'],
    accentBg: 'bg-amber-50', accentText: 'text-amber-800', accentBorder: 'border-amber-200',
  },
  {
    order: 20, letter: 'ف', name: 'فَاء', word: 'فراشة', wordWithHarakat: 'فَرَاشَة',
    hint: 'تتنقل بين الأزهار الملونة',
    writingSteps: ['نلف دائرة صغيرة من اليمين وننزل على السطر', 'نمشي على السطر لليسار ثم نصعد قليلاً مع نقطة فوق الرأس'],
    strokeGuidePaths: ['M160 112 A14 14 0 1 1 174 126 L174 152 Q174 162 148 162 L84 162 Q66 162 66 142', 'M160 80 A4 4 0 1 0 160.1 80'],
    accentBg: 'bg-pink-50', accentText: 'text-pink-800', accentBorder: 'border-pink-200',
  },
  {
    order: 21, letter: 'ق', name: 'قَاف', word: 'قمر', wordWithHarakat: 'قَمَر',
    hint: 'ينير الليل الهادئ بنوره اللطيف',
    writingSteps: ['نرسم رأساً دائرياً ثم ننزل بكأس عميق تحت السطر', 'نضع نقطتين فوق الرأس'],
    strokeGuidePaths: ['M156 108 A14 14 0 1 1 170 122 L170 156 C170 186 92 188 86 150 L86 132', 'M146 78 A4 4 0 1 0 146.1 78', 'M168 78 A4 4 0 1 0 168.1 78'],
    accentBg: 'bg-indigo-50', accentText: 'text-indigo-800', accentBorder: 'border-indigo-200',
  },
  {
    order: 22, letter: 'ك', name: 'كَاف', word: 'كتاب', wordWithHarakat: 'كِتَاب',
    hint: 'صديقنا المليء بالقصص والصور',
    writingSteps: ['ننزل بعصا مستقيمة للسطر ثم نمشي لليسار ونصعد قليلاً', 'نرسم كافاً صغيرة تشبه الهمزة في الوسط'],
    strokeGuidePaths: ['M164 64 L164 152 Q164 164 140 164 L82 164 Q68 164 68 148', 'M128 106 L112 120 L132 124 L110 136'],
    accentBg: 'bg-sky-50', accentText: 'text-sky-800', accentBorder: 'border-sky-200',
  },
  {
    order: 23, letter: 'ل', name: 'لَام', word: 'ليمون', wordWithHarakat: 'لَيْمُون',
    hint: 'لونه أصفر وطعمه منعش',
    writingSteps: ['ننزل بعصا طويلة من الأعلى تحت السطر قليلاً', 'نلف مثل المظلة المقلوبة نحو اليسار للأعلى'],
    strokeGuidePaths: ['M148 56 L148 158 C148 188 92 188 88 152 L88 134'],
    accentBg: 'bg-yellow-50', accentText: 'text-yellow-800', accentBorder: 'border-yellow-200',
  },
  {
    order: 24, letter: 'م', name: 'مِيم', word: 'موز', wordWithHarakat: 'مَوْز',
    hint: 'فاكهة صفراء غنية بالطاقة',
    writingSteps: ['نرسم دائرة صغيرة فوق السطر', 'نمشي قليلاً لليسار ثم ننزل بعصا مستقيمة تحت السطر'],
    strokeGuidePaths: ['M138 118 A16 16 0 1 1 118 132 L106 132 L106 192'],
    accentBg: 'bg-amber-50', accentText: 'text-amber-800', accentBorder: 'border-amber-200',
  },
  {
    order: 25, letter: 'ن', name: 'نُون', word: 'نحلة', wordWithHarakat: 'نَحْلَة',
    hint: 'تصنع العسل الصافي من الأزهار',
    writingSteps: ['نرسم كأساً عميقاً ينزل تحت السطر ثم يصعد لليسار', 'نضع نقطة واحدة داخل الكأس'],
    strokeGuidePaths: ['M162 114 L162 154 C162 188 82 188 80 150 L80 120', 'M122 126 A4 4 0 1 0 122.1 126'],
    accentBg: 'bg-emerald-50', accentText: 'text-emerald-800', accentBorder: 'border-emerald-200',
  },
  {
    order: 26, letter: 'هـ', name: 'هَاء', word: 'هلال', wordWithHarakat: 'هِلَال',
    hint: 'يبتسم في السماء المسائية',
    writingSteps: ['نرسم قبة مائلة وبداخلها دائرة صغيرة جميلة', 'نمد يداً قصيرة على السطر نحو اليسار'],
    strokeGuidePaths: ['M144 96 C174 114 166 156 128 156 C108 156 104 128 126 124 C144 124 146 156 112 156 L78 156'],
    accentBg: 'bg-cyan-50', accentText: 'text-cyan-800', accentBorder: 'border-cyan-200',
  },
  {
    order: 27, letter: 'و', name: 'وَاو', word: 'وردة', wordWithHarakat: 'وَرْدَة',
    hint: 'رائحتها زكية وألوانها زاهية',
    writingSteps: ['نرسم دائرة صغيرة فوق السطر', 'نتزحلق بقوس لطيف تحت السطر لليسار مثل الراء'],
    strokeGuidePaths: ['M138 112 A16 16 0 1 1 154 128 Q152 162 122 178 Q102 186 88 182'],
    accentBg: 'bg-rose-50', accentText: 'text-rose-800', accentBorder: 'border-rose-200',
  },
  {
    order: 28, letter: 'ي', name: 'يَاء', word: 'يمامة', wordWithHarakat: 'يَمَامَة',
    hint: 'حمامة بيضاء ترمز للسلام',
    writingSteps: ['نرسم رقبة البطة فوق السطر ثم ننزل بكأس عريض تحت السطر', 'نضع نقطتين جميلتين تحت الياء'],
    strokeGuidePaths: ['M154 112 C122 104 118 134 154 136 C172 138 168 178 116 180 C84 180 76 156 82 140', 'M108 196 A4 4 0 1 0 108.1 196', 'M132 196 A4 4 0 1 0 132.1 196'],
    accentBg: 'bg-emerald-50', accentText: 'text-emerald-800', accentBorder: 'border-emerald-200',
  },
];

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'star', label: 'نجمة', bgTint: 'bg-amber-50', ringColor: 'ring-amber-400' },
  { id: 'lion', label: 'أسد', bgTint: 'bg-orange-50', ringColor: 'ring-orange-400' },
  { id: 'rabbit', label: 'أرنب', bgTint: 'bg-sky-50', ringColor: 'ring-sky-400' },
  { id: 'butterfly', label: 'فراشة', bgTint: 'bg-pink-50', ringColor: 'ring-pink-400' },
  { id: 'cat', label: 'قطة', bgTint: 'bg-stone-100', ringColor: 'ring-amber-500' },
  { id: 'bird', label: 'عصفور', bgTint: 'bg-cyan-50', ringColor: 'ring-cyan-500' },
  { id: 'flower', label: 'وردة', bgTint: 'bg-emerald-50', ringColor: 'ring-emerald-400' },
  { id: 'car', label: 'سيارة', bgTint: 'bg-red-50', ringColor: 'ring-red-400' },
  { id: 'ball', label: 'كرة', bgTint: 'bg-lime-50', ringColor: 'ring-lime-500' },
  { id: 'gamepad', label: 'يد بلايستيشن', bgTint: 'bg-indigo-50', ringColor: 'ring-indigo-400' },
  { id: 'girl', label: 'بنت', bgTint: 'bg-rose-50', ringColor: 'ring-rose-400' },
  { id: 'boy', label: 'ولد', bgTint: 'bg-blue-50', ringColor: 'ring-blue-400' },
];

export const GIRL_HAIR_STYLES = [
  { id: 'pigtails' as const, label: 'ضفيرتان' },
  { id: 'long' as const, label: 'شعر طويل' },
  { id: 'bob' as const, label: 'شعر قصير' },
  { id: 'hijab' as const, label: 'حجاب جميل' },
];

export const BOY_HAIR_STYLES = [
  { id: 'short' as const, label: 'شعر قصير' },
  { id: 'curly' as const, label: 'شعر مموج' },
  { id: 'spiky' as const, label: 'تسريحة رياضية' },
  { id: 'cap' as const, label: 'قبعة' },
];

export const HAIR_COLORS = [
  { hex: '#291709', label: 'أسود' },
  { hex: '#6D3B1A', label: 'بني' },
  { hex: '#C68642', label: 'أشقر' },
  { hex: '#581C87', label: 'بنفسجي مرح' },
  { hex: '#9F1239', label: 'عنابي' },
];

export const OUTFIT_COLORS = [
  { hex: '#EC4899', label: 'وردي' },
  { hex: '#2563EB', label: 'أزرق' },
  { hex: '#10B981', label: 'أخضر' },
  { hex: '#8B5CF6', label: 'بنفسجي' },
  { hex: '#F59E0B', label: 'ذهبي' },
  { hex: '#EF4444', label: 'أحمر' },
];

export const SKIN_TONES = [
  { hex: '#FDE2C8', label: 'فاتح' },
  { hex: '#FDBA74', label: 'قمحي' },
  { hex: '#D9915B', label: 'حنطي' },
  { hex: '#9A5B32', label: 'أسمر' },
];

export const AVATAR_ACCESSORIES = [
  { id: 'none' as const, label: 'بدون' },
  { id: 'bow' as const, label: 'فيونكة' },
  { id: 'glasses' as const, label: 'نظارة' },
  { id: 'crown' as const, label: 'تاج' },
];

export function getDefaultCustomization(avatarId: 'girl' | 'boy') {
  return avatarId === 'girl'
    ? {
        hairStyle: 'pigtails' as const,
        hairColor: '#581C87',
        outfitColor: '#EC4899',
        skinTone: '#FDBA74',
        accessory: 'bow' as const,
      }
    : {
        hairStyle: 'short' as const,
        hairColor: '#291709',
        outfitColor: '#2563EB',
        skinTone: '#FDBA74',
        accessory: 'none' as const,
      };
}

export const SHAPE_COLOR_PALETTE = [
  { hex: '#FBBF24', label: 'ذهبي' },
  { hex: '#F97316', label: 'برتقالي' },
  { hex: '#EF4444', label: 'أحمر' },
  { hex: '#FB7185', label: 'وردي' },
  { hex: '#8B5CF6', label: 'بنفسجي' },
  { hex: '#0EA5E9', label: 'سماوي' },
  { hex: '#2563EB', label: 'أزرق' },
  { hex: '#10B981', label: 'أخضر' },
  { hex: '#312E81', label: 'كحلي' },
  { hex: '#F8FAFC', label: 'أبيض' },
];

export function getDefaultShapeColor(avatarId: string): string {
  switch (avatarId) {
    case 'star':
      return '#FBBF24';
    case 'lion':
      return '#F97316';
    case 'rabbit':
      return '#F8FAFC';
    case 'butterfly':
      return '#FB7185';
    case 'cat':
      return '#FBBF24';
    case 'bird':
      return '#0EA5E9';
    case 'flower':
      return '#FB7185';
    case 'car':
      return '#EF4444';
    case 'gamepad':
      return '#312E81';
    case 'ball':
    default:
      return '#2563EB';
  }
}

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  { id: 'first-star', title: 'أول نجمة', description: 'حصل على أول نجمة تشجيعية', requiredStars: 1 },
  { id: 'star-collector', title: 'جامع النجوم', description: 'حصد ١٠ نجوم في رحلته', requiredStars: 10 },
  { id: 'golden-sprout', title: 'البرعم الذهبي', description: 'وصل إلى ٢٥ نجمة متألقة', requiredStars: 25 },
  { id: 'letter-explorer', title: 'مستكشف الحروف', description: 'أتقن ٧ حروف هجائية', requiredLetters: 7 },
  { id: 'half-alphabet', title: 'نصف الطريق', description: 'أتقن ١٤ حرفاً هجائياً', requiredLetters: 14 },
  { id: 'alphabet-master', title: 'بطل الأبجدية', description: 'أتمّ جميع الحروف (٢٨ حرفاً)', requiredLetters: 28 },
  { id: 'curious-listener', title: 'المشاهد الذكي', description: 'شاهد فيديوهات تعليمية بنجاح', requiredVideos: 2 },
  { id: 'game-champion', title: 'فارس الألعاب', description: 'أكمل ٣ ألعاب تعليمية بنجاح', requiredStars: 5 },
  { id: 'teacher-hero', title: 'وسام المعلمة', description: 'تقدير خاص من معلمة الصف' },
];
