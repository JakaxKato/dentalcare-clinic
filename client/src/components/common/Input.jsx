import Transition from './Transition';
import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const Input = forwardRef(function Input(
  { label, error, hint, className = '', id, name, type, ...props },
  ref
) {
  const inputId = id || name;
  const [visible, setVisible] = useState(false);
  const password = type === 'password';
  return (
    <div className={className}>
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <div className="relative">
        <input
          id={inputId}
          name={name}
          type={password && visible ? 'text' : type}
          ref={ref}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
          className={`input ${password ? 'pr-12' : ''} ${error ? 'border-rose-400 focus:ring-rose-200' : ''}`}
          {...props}
        />
        {password && (
          <button
            type="button"
            aria-label={`${visible ? 'Sembunyikan' : 'Tampilkan'} ${label || 'kata sandi'}`}
            aria-controls={inputId}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-stone-500 hover:text-brand-800 dark:hover:text-brand-300"
          >
            {visible ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        )}
      </div>
      {hint && !error && <p id={`${inputId}-hint`} className="text-xs text-stone-500 mt-1">{hint}</p>}
      {error && <Transition as="p" role="alert" id={`${inputId}-error`} className="text-xs text-rose-700 dark:text-rose-300 mt-1">{error}</Transition>}
    </div>
  );
});

export const Textarea = forwardRef(function Textarea(
  { label, error, hint, rows = 4, className = '', id, name, ...props },
  ref
) {
  const inputId = id || name;
  return (
    <div className={className}>
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <textarea
        id={inputId}
        name={name}
        ref={ref}
        rows={rows}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        className={`input resize-y ${error ? 'border-rose-400 focus:ring-rose-200' : ''}`}
        {...props}
      />
      {hint && !error && <p id={`${inputId}-hint`} className="text-xs text-stone-500 mt-1">{hint}</p>}
      {error && <Transition as="p" role="alert" id={`${inputId}-error`} className="text-xs text-rose-700 dark:text-rose-300 mt-1">{error}</Transition>}
    </div>
  );
});

export const Select = forwardRef(function Select(
  { label, error, children, className = '', id, name, ...props },
  ref
) {
  const inputId = id || name;
  return (
    <div className={className}>
      {label && <label htmlFor={inputId} className="label">{label}</label>}
      <select
        id={inputId}
        name={name}
        ref={ref}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`input ${error ? 'border-rose-400 focus:ring-rose-200' : ''}`}
        {...props}
      >
        {children}
      </select>
      {error && <Transition as="p" role="alert" id={`${inputId}-error`} className="text-xs text-rose-700 dark:text-rose-300 mt-1">{error}</Transition>}
    </div>
  );
});

export default Input;
