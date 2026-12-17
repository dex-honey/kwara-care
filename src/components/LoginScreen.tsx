import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { ArrowLeft, Delete, HeartPulse, IdCard, Loader2 } from 'lucide-react';
import { DEMO_USERS, StaffUser, findStaff, initials } from '../auth/auth';

const PIN_LENGTH = 4;
const MAX_TRIES = 5;

export function LoginScreen({ onSignIn }: { onSignIn: (u: StaffUser) => void }) {
  const [step, setStep] = useState<'id' | 'pin'>('id');
  const [staffId, setStaffId] = useState('');
  const [idError, setIdError] = useState<string | null>(null);
  const [user, setUser] = useState<StaffUser | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [tries, setTries] = useState(0);
  const [checking, setChecking] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const shake = useAnimationControls();

  const submitId = (e?: React.FormEvent, value = staffId) => {
    e?.preventDefault();
    if (!value.trim()) {
      setIdError('Enter your staff ID to continue.');
      return;
    }
    const found = findStaff(value);
    if (!found) {
      setIdError('We don’t recognise that staff ID. Check the number on your ID card.');
      return;
    }
    setIdError(null);
    setUser(found);
    setPin('');
    setPinError(null);
    setTries(0);
    setStep('pin');
  };

  const back = () => {
    setStep('id');
    setPin('');
    setPinError(null);
  };

  // Check the PIN once all digits are entered
  useEffect(() => {
    if (pin.length !== PIN_LENGTH || !user) return;
    setChecking(true);
    const t = setTimeout(() => {
      if (pin === user.pin) {
        onSignIn(user);
        return;
      }
      const left = MAX_TRIES - (tries + 1);
      setTries((n) => n + 1);
      setChecking(false);
      setPin('');
      setPinError(left > 0 ? `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Too many wrong tries. Ask your supervisor to reset your PIN.');
      shake.start({ x: [0, -12, 12, -8, 8, -4, 0], transition: { duration: 0.45 } });
    }, 450);
    return () => clearTimeout(t);
  }, [pin, user, tries, onSignIn, shake]);

  const locked = tries >= MAX_TRIES;

  const press = (d: string) => {
    if (checking || locked) return;
    setPinError(null);
    setPin((p) => (p.length < PIN_LENGTH ? p + d : p));
  };
  const erase = () => !checking && setPin((p) => p.slice(0, -1));

  // Physical keyboard support on the PIN step
  useEffect(() => {
    if (step !== 'pin') return;
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === 'Backspace') erase();
      else if (e.key === 'Escape') back();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="flex min-h-dvh flex-col bg-brand lg:flex-row">
      {/* Brand panel */}
      <div className={`relative overflow-hidden px-6 pt-10 text-white ${step === 'pin' ? 'pb-14' : 'pb-16'} lg:flex lg:w-[45%] lg:flex-col lg:justify-between lg:p-14`}>
        <span className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-white/5" aria-hidden="true" />
        <span className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-white/5" aria-hidden="true" />
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand">
            <HeartPulse className="h-6 w-6" aria-hidden="true" />
          </span>
          <span className="text-2xl font-extrabold tracking-tight">KwaraCare</span>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={`relative mt-8 lg:mt-0 ${step === 'pin' ? 'hidden lg:block' : ''}`}
        >
          <h1 className="max-w-md text-3xl font-extrabold leading-tight tracking-tight lg:text-5xl">
            Spot danger signs early. Keep medicines on the shelf.
          </h1>
          <p className="mt-3 max-w-md text-base text-white/75 lg:text-lg">
            Triage and stock for primary health centres across Kwara State. Works without a connection.
          </p>
        </motion.div>
        <p className="relative hidden text-sm text-white/60 lg:block">Kwara State Primary Health Care Development Agency</p>
      </div>

      {/* Form panel */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15, type: 'spring', damping: 26 }}
        className="-mt-8 flex flex-1 flex-col rounded-t-[2rem] bg-surface lg:mt-0 lg:items-center lg:justify-center lg:rounded-none"
      >
        <div className="mx-auto w-full max-w-sm flex-1 px-6 py-8 lg:flex-none">
          <AnimatePresence mode="wait" initial={false}>
            {step === 'id' ? (
              <motion.form
                key="id"
                onSubmit={submitId}
                initial={{ x: -30, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -30, opacity: 0 }}
                transition={{ duration: 0.22 }}
                className="space-y-6"
                noValidate
              >
                <div>
                  <h2 className="text-2xl font-extrabold">Sign in</h2>
                  <p className="mt-1 text-base text-muted">Use the staff ID on your card.</p>
                </div>

                <label className="block">
                  <span className="mb-2 block text-sm font-bold text-muted">Staff ID</span>
                  <span className="relative block">
                    <IdCard className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-faint" aria-hidden="true" />
                    <input
                      autoFocus
                      value={staffId}
                      onChange={(e) => {
                        setStaffId(e.target.value);
                        setIdError(null);
                      }}
                      placeholder="KW-1001"
                      autoCapitalize="characters"
                      autoComplete="username"
                      aria-invalid={!!idError}
                      aria-describedby={idError ? 'id-error' : undefined}
                      className={`min-h-[56px] w-full rounded-2xl border-2 bg-surface pl-12 pr-4 text-lg font-bold tracking-wide placeholder:font-normal placeholder:text-faint focus:outline-none ${
                        idError ? 'border-crit' : 'border-rule focus:border-brand'
                      }`}
                    />
                  </span>
                  <AnimatePresence>
                    {idError && (
                      <motion.span
                        id="id-error"
                        role="alert"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="mt-2 block text-sm font-bold text-crit-ink"
                      >
                        {idError}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </label>

                <button
                  type="submit"
                  className="flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-brand text-lg font-bold text-white shadow-[var(--shadow-float)] transition hover:bg-brand-hover active:scale-[0.98]"
                >
                  Continue
                </button>

                <div className="rounded-2xl bg-sunk p-4">
                  <button
                    type="button"
                    aria-expanded={showDemo}
                    onClick={() => setShowDemo((s) => !s)}
                    className="flex w-full items-center justify-between text-left text-sm font-bold"
                  >
                    Demo accounts
                    <span className="text-muted">{showDemo ? 'Hide' : 'Show'}</span>
                  </button>
                  <AnimatePresence initial={false}>
                    {showDemo && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                        <p className="mt-2 text-xs text-muted">Every demo PIN is 1234. Tap an account to use it.</p>
                        <ul className="mt-2 space-y-1">
                          {DEMO_USERS.map((u) => (
                            <li key={u.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  setStaffId(u.staffId);
                                  submitId(undefined, u.staffId);
                                }}
                                className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left text-sm transition hover:bg-surface"
                              >
                                <span className="min-w-0">
                                  <span className="block truncate font-bold">{u.name}</span>
                                  <span className="block truncate text-xs text-muted">{u.title}</span>
                                </span>
                                <span className="shrink-0 rounded-lg bg-surface px-2 py-1 text-xs font-bold text-brand">{u.staffId}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.form>
            ) : (
              user && (
                <motion.div
                  key="pin"
                  initial={{ x: 30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  exit={{ x: 30, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col items-center text-center"
                >
                  <button
                    type="button"
                    onClick={back}
                    className="-ml-2 inline-flex items-center gap-1.5 self-start rounded-full px-2 py-1.5 text-sm font-bold text-muted transition hover:bg-sunk hover:text-ink"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Not you?
                  </button>

                  <span className="mt-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-xl font-extrabold text-brand">
                    {initials(user.name)}
                  </span>
                  <h2 className="mt-3 text-2xl font-extrabold">Welcome back, {user.name.split(' ')[0]}</h2>
                  <p className="text-sm text-muted">{user.title}</p>

                  <p className="mt-6 text-base font-bold" id="pin-label">
                    Enter your 4-digit PIN
                  </p>
                  <motion.div animate={shake} className="mt-4 flex gap-4" role="status" aria-labelledby="pin-label" aria-live="polite">
                    {Array.from({ length: PIN_LENGTH }).map((_, i) => {
                      const filled = i < pin.length;
                      return (
                        <motion.span
                          key={i}
                          animate={{ scale: filled ? 1.15 : 1 }}
                          transition={{ type: 'spring', damping: 14, stiffness: 400 }}
                          className={`h-4 w-4 rounded-full border-2 transition-colors ${
                            pinError ? 'border-crit' : filled ? 'border-brand bg-brand' : 'border-rule-strong'
                          }`}
                        />
                      );
                    })}
                    <span className="sr-only">{pin.length} of {PIN_LENGTH} digits entered</span>
                  </motion.div>

                  <div className="mt-3 h-6 text-sm font-bold" aria-live="assertive">
                    {checking ? (
                      <span className="inline-flex items-center gap-1.5 text-muted">
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Checking
                      </span>
                    ) : (
                      pinError && <span className="text-crit-ink">{pinError}</span>
                    )}
                  </div>

                  {/* Keypad */}
                  <div className="mt-4 grid w-full max-w-[18rem] grid-cols-3 gap-3">
                    {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                      <KeyButton key={d} onClick={() => press(d)} disabled={locked}>
                        {d}
                      </KeyButton>
                    ))}
                    <span />
                    <KeyButton onClick={() => press('0')} disabled={locked}>
                      0
                    </KeyButton>
                    <button
                      type="button"
                      onClick={erase}
                      aria-label="Delete last digit"
                      className="flex h-16 items-center justify-center rounded-2xl text-muted transition hover:bg-sunk active:scale-95"
                    >
                      <Delete className="h-6 w-6" />
                    </button>
                  </div>

                  <p className="mt-6 text-xs text-muted">Forgot your PIN? Ask your facility supervisor to reset it.</p>
                </motion.div>
              )
            )}
          </AnimatePresence>
        </div>
        <p className="px-6 pb-6 text-center text-xs text-faint lg:hidden">Kwara State Primary Health Care Development Agency</p>
      </motion.div>
    </div>
  );
}

function KeyButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.9 }}
      className="flex h-16 items-center justify-center rounded-2xl bg-sunk text-2xl font-extrabold transition-colors hover:bg-rule disabled:opacity-40"
    >
      {children}
    </motion.button>
  );
}
