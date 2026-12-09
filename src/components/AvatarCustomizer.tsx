import { Sparkles } from 'lucide-react';
import type { AvatarCustomization, AvatarId } from '../types/curriculum';
import {
  AVATAR_ACCESSORIES,
  AVATAR_OPTIONS,
  BOY_HAIR_STYLES,
  GIRL_HAIR_STYLES,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SHAPE_COLOR_PALETTE,
  SKIN_TONES,
  getDefaultShapeColor,
} from '../utils/arabicAlphabet';
import { playTapChime } from '../utils/soundFx';
import { AvatarArt } from './AvatarArt';

interface AvatarCustomizerProps {
  avatarId: AvatarId;
  value: AvatarCustomization;
  onChange: (next: AvatarCustomization) => void;
}

export function AvatarCustomizer({
  avatarId,
  value,
  onChange,
}: AvatarCustomizerProps) {
  const avatarLabel =
    AVATAR_OPTIONS.find((a) => a.id === avatarId)?.label ?? 'الشخصية';

  const update = (patch: Partial<AvatarCustomization>) => {
    playTapChime();
    onChange({ ...value, ...patch });
  };

  if (avatarId !== 'girl' && avatarId !== 'boy') {
    const activeColor = value.primaryColor || getDefaultShapeColor(avatarId);
    return (
      <div className="rounded-3xl border-2 border-indigo-100 bg-gradient-to-b from-[#F8FAFF] to-white p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-2xl bg-white border border-indigo-100 shadow-xs flex items-center justify-center shrink-0">
            <AvatarArt
              avatarId={avatarId}
              customization={{ primaryColor: activeColor }}
              size={60}
            />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
              <Sparkles className="w-3.5 h-3.5" />
              <span>تلوين الصورة الرمزية</span>
            </div>
            <h3 className="font-display text-base font-extrabold text-slate-900">
              اختر لون ({avatarLabel}) المفضل لديك
            </h3>
            <p className="text-xs text-slate-500">
              اضغط على اللون الذي تحبه ليتغير شكل {avatarLabel} فوراً
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {SHAPE_COLOR_PALETTE.map((c) => {
            const selected = activeColor === c.hex;
            return (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => update({ primaryColor: c.hex })}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border-2 text-xs font-bold transition-all cursor-pointer ${
                  selected
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-950 scale-[1.04] shadow-xs'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full border border-slate-300 shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const hairStyles = avatarId === 'girl' ? GIRL_HAIR_STYLES : BOY_HAIR_STYLES;

  return (
    <div className="rounded-3xl border-2 border-indigo-100 bg-gradient-to-b from-[#F8FAFF] to-white p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-16 h-16 rounded-2xl bg-white border border-indigo-100 shadow-xs flex items-center justify-center shrink-0">
          <AvatarArt avatarId={avatarId} customization={value} size={60} />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
            <Sparkles className="w-3.5 h-3.5" />
            <span>تخصيص الشخصية</span>
          </div>
          <h3 className="font-display text-base font-extrabold text-slate-900">
            {avatarId === 'girl' ? 'صمّمي شكل البنت كما تحبين' : 'صمّم شكل الولد كما تحب'}
          </h3>
          <p className="text-xs text-slate-500">
            اختاري تسريحة الشعر والألوان ولون الملابس والإكسسوار
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Hair Style */}
        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">تسريحة الشعر:</p>
          <div className="flex flex-wrap gap-1.5">
            {hairStyles.map((style) => {
              const active = value.hairStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => update({ hairStyle: style.id })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {style.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Accessory */}
        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">الإكسسوار:</p>
          <div className="flex flex-wrap gap-1.5">
            {AVATAR_ACCESSORIES.map((acc) => {
              const active = value.accessory === acc.id;
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => update({ accessory: acc.id })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                  }`}
                >
                  {acc.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Hair Color */}
        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">لون الشعر:</p>
          <div className="flex items-center gap-2">
            {HAIR_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => update({ hairColor: c.hex })}
                className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                  value.hairColor === c.hex
                    ? 'border-indigo-600 scale-110 ring-2 ring-indigo-200'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        {/* Outfit Color */}
        <div>
          <p className="text-xs font-bold text-slate-700 mb-2">لون الملابس:</p>
          <div className="flex items-center gap-2 flex-wrap">
            {OUTFIT_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => update({ outfitColor: c.hex })}
                className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                  value.outfitColor === c.hex
                    ? 'border-indigo-600 scale-110 ring-2 ring-indigo-200'
                    : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        {/* Skin Tone */}
        <div className="sm:col-span-2">
          <p className="text-xs font-bold text-slate-700 mb-2">لون البشرة:</p>
          <div className="flex items-center gap-2">
            {SKIN_TONES.map((s) => (
              <button
                key={s.hex}
                type="button"
                title={s.label}
                aria-label={s.label}
                onClick={() => update({ skinTone: s.hex })}
                className={`w-8 h-8 rounded-full border-2 transition-transform cursor-pointer ${
                  value.skinTone === s.hex
                    ? 'border-indigo-600 scale-110 ring-2 ring-indigo-200'
                    : 'border-slate-200'
                }`}
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
