import React, { useEffect, useRef, useState } from 'react';
import {
  ConfirmationResult,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  LogIn,
  MailCheck,
  Phone,
  UserPlus,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { ACCOMMODATION_TYPES, COUNTRY_MARKETS, RUSSIAN_UNIVERSITIES } from '../data/markets';
import { AccommodationType, Language, StudentProfile } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  lang: Language;
  currentUser: User | null;
  existingProfile: StudentProfile | null;
  initialMode?: 'login' | 'register' | 'complete_profile';
  onClose: () => void;
  onProfileSaved: (profile: StudentProfile) => void;
}

function generateReferralCode(name: string, uid: string): string {
  const clean = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 4) || 'GHAR';
  const suffix = uid.slice(0, 4).toUpperCase();
  return `${clean}${suffix}`;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  lang,
  currentUser,
  existingProfile,
  initialMode = 'login',
  onClose,
  onProfileSaved,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'phone' | 'complete_profile'>(initialMode);
  const [accountType, setAccountType] = useState<'student' | 'parent'>(
    existingProfile?.accountType || 'student'
  );
  const [email, setEmail] = useState(currentUser?.email || '');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState(currentUser?.displayName || existingProfile?.fullName || '');
  const [countryCode, setCountryCode] = useState('+7');
  const [mobileLocal, setMobileLocal] = useState('');
  const [country, setCountry] = useState('Russia');
  const [city, setCity] = useState('Moscow');
  const [university, setUniversity] = useState(RUSSIAN_UNIVERSITIES[0].name);
  const [customUniversity, setCustomUniversity] = useState('');
  const [studentId, setStudentId] = useState('');
  const [accommodationType, setAccommodationType] = useState<AccommodationType>('Hostel');
  const [accommodationName, setAccommodationName] = useState('');
  const [referredBy, setReferredBy] = useState('');

  // Phone OTP auth state
  const [phonePrefix, setPhonePrefix] = useState<'+7' | '+91'>('+7');
  const [phoneNumberLocal, setPhoneNumberLocal] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setErrorMsg('');
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen && recaptchaRef.current) {
      try {
        recaptchaRef.current.clear();
      } catch {
        // ignore cleanup error
      }
      recaptchaRef.current = null;
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const russiaMarket = COUNTRY_MARKETS[0];

  const saveStudentProfileToFirestore = async (
    user: User,
    profileFields: Omit<
      StudentProfile,
      'uid' | 'email' | 'role' | 'referralCode' | 'wishlist' | 'createdAt' | 'updatedAt'
    >
  ) => {
    const ref = doc(db, 'students', user.uid);
    const referralCode = existingProfile?.referralCode || generateReferralCode(profileFields.fullName, user.uid);
    const payload: StudentProfile = {
      uid: user.uid,
      fullName: profileFields.fullName.trim().slice(0, 120),
      email: (user.email || email).trim().slice(0, 160),
      mobile: (profileFields.mobile || user.phoneNumber || '').trim().slice(0, 32),
      country: profileFields.country.trim().slice(0, 60),
      city: profileFields.city.trim().slice(0, 80),
      university: profileFields.university.trim().slice(0, 160),
      studentId: profileFields.studentId.trim().slice(0, 60),
      accommodationType: profileFields.accommodationType,
      accommodationName: profileFields.accommodationName.trim().slice(0, 120),
      accountType: profileFields.accountType || 'student',
      role: 'student',
      referralCode,
      referredBy: profileFields.referredBy.trim().toUpperCase().slice(0, 24),
      wishlist: existingProfile?.wishlist || [],
      createdAt: existingProfile?.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(ref, payload);
      onProfileSaved(payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `students/${user.uid}`);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user) {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const digits = phoneNumberLocal.replace(/\D/g, '');
    if (digits.length < 9) {
      setErrorMsg('Please enter a valid 10-digit Russian (+7) or Indian (+91) mobile number.');
      return;
    }
    const e164 = `${phonePrefix}${digits}`;
    setLoading(true);

    try {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // ignore
        }
      }
      const verifier = new RecaptchaVerifier(auth, 'gharse-recaptcha-container', {
        size: 'normal',
      });
      recaptchaRef.current = verifier;
      const result = await signInWithPhoneNumber(auth, e164, verifier);
      setConfirmationResult(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Phone OTP failed.';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Phone SMS sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Phone). Please enable Phone Auth there, or sign in via Google or Email.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await confirmationResult.confirm(otpCode.trim());
      if (cred.user) {
        setMode('complete_profile');
        setMobileLocal(phoneNumberLocal);
        setCountryCode(phonePrefix);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!cred.user.emailVerified) {
        setVerificationSent(true);
        setErrorMsg(
          lang === 'ru'
            ? 'Подтвердите email по ссылке из письма, затем нажмите «Я подтвердил email».'
            : 'Please verify your email via the link sent to your inbox, or use Google / Phone Sign-In.'
        );
      } else {
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it there or sign in immediately with Google.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const chosenUni = university === '__OTHER__' ? customUniversity.trim() : university;
    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!chosenUni) {
      setErrorMsg('Please select or enter the Russian university / institution name.');
      return;
    }
    if (!mobileLocal.trim() && !currentUser?.phoneNumber) {
      setErrorMsg('Please enter your mobile number.');
      return;
    }

    setLoading(true);
    try {
      let user = currentUser;
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        user = cred.user;
        await updateProfile(user, { displayName: fullName.trim() });
        await sendEmailVerification(user);
        setVerificationSent(true);
        localStorage.setItem(
          `gharse_pending_profile_${user.uid}`,
          JSON.stringify({
            fullName: fullName.trim(),
            mobile: `${countryCode} ${mobileLocal.trim()}`,
            country,
            city,
            university: chosenUni,
            studentId,
            accommodationType,
            accommodationName,
            accountType,
            referredBy,
          })
        );
        setLoading(false);
        return;
      }

      if (user) {
        const verified = user.emailVerified || Boolean(user.phoneNumber);
        if (!verified) {
          setVerificationSent(true);
          setErrorMsg('Please verify your email first so your account can be activated.');
          setLoading(false);
          return;
        }
        await saveStudentProfileToFirestore(user, {
          fullName: fullName.trim(),
          mobile: mobileLocal.trim() ? `${countryCode} ${mobileLocal.trim()}` : user.phoneNumber || '',
          country,
          city,
          university: chosenUni,
          studentId,
          accommodationType,
          accommodationName: accommodationName.trim() || `${accommodationType} Residence`,
          accountType,
          referredBy,
        });
        onClose();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      if (msg.includes('operation-not-allowed')) {
        setErrorMsg(
          'Email/Password registration is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Please enable it or click "Continue with Google" to register instantly.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      await auth.currentUser.reload();
      if (auth.currentUser.emailVerified) {
        const chosenUni = university === '__OTHER__' ? customUniversity.trim() : university;
        await saveStudentProfileToFirestore(auth.currentUser, {
          fullName: fullName.trim() || auth.currentUser.displayName || 'Customer',
          mobile: `${countryCode} ${mobileLocal.trim()}`,
          country,
          city,
          university: chosenUni,
          studentId,
          accommodationType,
          accommodationName: accommodationName.trim() || `${accommodationType} Residence`,
          accountType,
          referredBy,
        });
        localStorage.removeItem(`gharse_pending_profile_${auth.currentUser.uid}`);
        onClose();
      } else {
        setErrorMsg('Email is still unverified. Please click the verification link in your inbox, then try again.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification check failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[92vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {mode === 'complete_profile'
                ? lang === 'ru'
                  ? 'Завершите профиль студента / родителя'
                  : 'Complete Student / Parent Profile'
                : mode === 'register'
                ? lang === 'ru'
                  ? 'Регистрация в Dhiresh'
                  : 'Create Student or Parent Account'
                : mode === 'phone'
                ? lang === 'ru'
                  ? 'Вход по номеру телефона (+7 / +91)'
                  : 'Sign In with Russian (+7) or Indian (+91) Phone'
                : lang === 'ru'
                ? 'Вход в Dhiresh'
                : 'Sign In to Dhiresh'}
            </h2>
            <p className="text-xs text-slate-500">
              {lang === 'ru'
                ? 'Поддержка +7 (РФ), +91 (Индия), Email с подтверждением и Google'
                : 'Supports +7 (Russia), +91 (India), Email verification & Google'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {mode !== 'complete_profile' && (
            <>
              <div className="flex p-1 bg-slate-100 rounded-lg border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    mode === 'login' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? 'Email Вход' : 'Email Login'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('phone');
                    setErrorMsg('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    mode === 'phone' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? 'Телефон (+7/+91)' : 'Phone OTP (+7/+91)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMsg('');
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    mode === 'register' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lang === 'ru' ? 'Регистрация' : 'New Sign-Up'}
                </button>
              </div>

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 text-sm font-semibold text-slate-900 flex items-center justify-center gap-2.5 transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                {lang === 'ru' ? 'Быстрый вход через Google' : 'Continue with Google (Instant Verified)'}
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="flex-shrink mx-3 text-xs text-slate-400">
                  {mode === 'phone'
                    ? lang === 'ru'
                      ? 'или подтверждение по SMS'
                      : 'or verify mobile via SMS'
                    : lang === 'ru'
                    ? 'или через email и пароль'
                    : 'or with email & password'}
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>
            </>
          )}

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {verificationSent && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
              <div className="flex items-start gap-2.5 text-sm text-emerald-900 font-medium">
                <MailCheck className="w-5 h-5 shrink-0 text-emerald-700" />
                <div>
                  Verification link sent to <span className="font-semibold">{email}</span>. Click the link in your inbox to activate your account, then press below.
                </div>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleCheckEmailVerified}
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800"
              >
                <CheckCircle2 className="w-4 h-4" />
                I&apos;ve Verified My Email — Continue
              </button>
            </div>
          )}

          {mode === 'phone' ? (
            <div className="space-y-4">
              {!confirmationResult ? (
                <form onSubmit={handleSendPhoneOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Russian (+7) or Indian (+91) Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={phonePrefix}
                        onChange={(e) => setPhonePrefix(e.target.value as '+7' | '+91')}
                        className="w-28 px-2.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-slate-50 font-semibold"
                      >
                        <option value="+7">+7 (RU)</option>
                        <option value="+91">+91 (IN)</option>
                      </select>
                      <input
                        type="tel"
                        required
                        value={phoneNumberLocal}
                        onChange={(e) => setPhoneNumberLocal(e.target.value)}
                        placeholder={phonePrefix === '+7' ? '999 123 45 67' : '98201 44550'}
                        className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                  </div>
                  <div id="gharse-recaptcha-container" />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2"
                  >
                    <Phone className="w-4 h-4" />
                    {loading ? 'Sending SMS Code...' : 'Send SMS Verification Code'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Enter 6-Digit SMS Code sent to {phonePrefix} {phoneNumberLocal}
                    </label>
                    <input
                      type="text"
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 text-sm font-mono tracking-widest border border-slate-300 rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg"
                  >
                    {loading ? 'Verifying...' : 'Verify Code & Continue'}
                  </button>
                </form>
              )}
            </div>
          ) : mode === 'login' ? (
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.ru or parent@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-2 focus:outline-orange-600"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              {/* Role Selection: Student in Russia vs Parent in India */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">I am registering as:</label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountType('student');
                      setCountryCode('+7');
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      accountType === 'student'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold">Student in Russia</div>
                    <div className={`text-[11px] mt-0.5 ${accountType === 'student' ? 'text-slate-300' : 'text-slate-500'}`}>
                      Order groceries, links &amp; hostel drops
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountType('parent');
                      setCountryCode('+91');
                    }}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      accountType === 'parent'
                        ? 'bg-orange-600 text-white border-orange-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold">Parent / Family in India</div>
                    <div className={`text-[11px] mt-0.5 ${accountType === 'parent' ? 'text-orange-100' : 'text-slate-500'}`}>
                      Send parcels to Indian hub for your ward
                    </div>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={accountType === 'parent' ? 'Rajesh Sharma' : 'Aarav Sharma'}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aarav@rudn.ru"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
                  <div className="flex gap-2">
                    <select
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="w-24 px-2 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                    >
                      <option value="+7">+7 (RU)</option>
                      <option value="+91">+91 (IN)</option>
                      <option value="+995">+995 (GE)</option>
                      <option value="+49">+49 (DE)</option>
                      <option value="+48">+48 (PL)</option>
                    </select>
                    <input
                      type="tel"
                      required={!currentUser?.phoneNumber}
                      value={mobileLocal}
                      onChange={(e) => setMobileLocal(e.target.value)}
                      placeholder={countryCode === '+91' ? '98201 44550' : '999 123 45 67'}
                      className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Password *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student Destination Country</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {COUNTRY_MARKETS.map((m) => (
                      <option key={m.code} value={m.name} disabled={!m.active}>
                        {m.name} {!m.active ? '(Expanding Soon)' : '(Active)'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student City in Russia *</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {russiaMarket.cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {accountType === 'parent'
                      ? 'Ward’s University / Institution in Russia *'
                      : 'University / Institution Name *'}
                  </label>
                  <select
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {RUSSIAN_UNIVERSITIES.map((u) => (
                      <option key={u.id} value={u.name}>
                        {u.name} ({u.city})
                      </option>
                    ))}
                    <option value="__OTHER__">Other Russian University / College</option>
                  </select>
                  {university === '__OTHER__' && (
                    <input
                      type="text"
                      required
                      value={customUniversity}
                      onChange={(e) => setCustomUniversity(e.target.value)}
                      placeholder="Enter university or institute name"
                      className="mt-2 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Student ID (Optional)</label>
                  <input
                    type="text"
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="e.g. RUDN-2025-8841"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Accommodation Type *</label>
                  <select
                    value={accommodationType}
                    onChange={(e) => setAccommodationType(e.target.value as AccommodationType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ACCOMMODATION_TYPES.map((acc) => (
                      <option key={acc} value={acc}>
                        {acc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Hostel / PG / Apartment Name</label>
                  <input
                    type="text"
                    value={accommodationName}
                    onChange={(e) => setAccommodationName(e.target.value)}
                    placeholder="e.g. Hostel Block 6 / Miklukho-Maklaya"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Referral Code (Optional)</label>
                  <input
                    type="text"
                    value={referredBy}
                    onChange={(e) => setReferredBy(e.target.value)}
                    placeholder="e.g. AARA12F9"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg uppercase"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-lg inline-flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                {loading
                  ? 'Saving...'
                  : mode === 'complete_profile'
                  ? 'Save Profile'
                  : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
