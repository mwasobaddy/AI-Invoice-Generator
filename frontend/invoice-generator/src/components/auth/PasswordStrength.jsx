import { Check } from 'lucide-react';

const STRENGTH_LEVELS = [
  { color: 'bg-slate-200', text: 'text-slate-500', label: '' },
  { color: 'bg-red-400', text: 'text-red-600', label: 'Weak' },
  { color: 'bg-amber-400', text: 'text-amber-600', label: 'Fair' },
  { color: 'bg-sky-500', text: 'text-sky-700', label: 'Good' },
  { color: 'bg-emerald-500', text: 'text-emerald-700', label: 'Strong' },
];

const getStrengthScore = (password, minLength) => {
  if (!password) return 0;

  let score = 1;
  if (password.length >= 8) score = 2;
  if (password.length >= minLength) score = 3;

  if (password.length >= minLength) {
    const variety = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/]
      .filter((pattern) => pattern.test(password)).length;
    if (password.length >= minLength + 4 || variety >= 3) score = 4;
  }

  return score;
};

const PasswordStrength = ({ password = '', minLength = 12 }) => {
  const score = getStrengthScore(password, minLength);
  const level = STRENGTH_LEVELS[score];
  const meetsMinimum = password.length >= minLength;

  return (
    <div className="mt-2.5" aria-live="polite">
      <div className="flex gap-1.5" role="progressbar" aria-label="Password strength" aria-valuemin={0} aria-valuemax={4} aria-valuenow={score}>
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-200 ${segment <= score ? level.color : 'bg-slate-200'}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-xs">
        <span className={`inline-flex items-center gap-1 ${meetsMinimum ? 'font-medium text-emerald-700' : 'text-slate-500'}`}>
          {meetsMinimum && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
          {password.length}/{minLength} characters minimum
        </span>
        {score > 0 && <span className={`font-semibold ${level.text}`}>{level.label}</span>}
      </div>
    </div>
  );
};

export default PasswordStrength;
