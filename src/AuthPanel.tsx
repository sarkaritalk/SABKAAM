import { useEffect, useState, type FormEvent } from 'react'
import './auth-panel.css'
import { Localized, type Language } from './i18n'
import { usePersistentDraft } from './lib/drafts'
import { requestPasswordReset, updatePasswordWithRecoveryToken, authenticateRentSaathiAdmin, saveAuthSession, signInWithEmail, signUpWithEmail, type AuthSession } from './lib/backend'

type Props = {
  language: Language
  onClose: () => void
  onSuccess: (session: AuthSession) => void
  defaultAccountType?: 'candidate' | 'employer'
  brandName?: string
  adminMode?: boolean
}

export default function AuthPanel({ language, onClose, onSuccess, defaultAccountType = 'candidate', brandName = 'SABKAAM', adminMode = false }: Props) {
  const recoveryToken = new URLSearchParams(window.location.hash.slice(1)).get('access_token')
  const recoveryType = new URLSearchParams(window.location.hash.slice(1)).get('type')
  const [authView, setAuthView] = useState<'signin' | 'signup' | 'forgot' | 'recovery'>(() => recoveryToken && recoveryType === 'recovery' ? 'recovery' : 'signin')
  const [mode, setMode] = usePersistentDraft<'signin' | 'signup'>('sabkaam-auth-mode', 'signin')
  useEffect(() => { if (adminMode) setMode('signin') }, [adminMode, setMode])
  const [accountType, setAccountType] = usePersistentDraft<'candidate' | 'employer'>('sabkaam-auth-account-type', defaultAccountType)
  const [fullName, setFullName] = usePersistentDraft('sabkaam-auth-full-name', '')
  const [email, setEmail] = usePersistentDraft('sabkaam-auth-email', '')
  const [adminId, setAdminId] = useState('')
  const [adminKey, setAdminKey] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    setError('')
    try {
      if (adminMode && authView === 'signin') {
        const session = await authenticateRentSaathiAdmin(adminId, adminKey)
        saveAuthSession(session)
        onSuccess(session)
        return
      }
      if (authView === 'forgot') {
        await requestPasswordReset(email)
        setMessage('यदि इस ईमेल पर अकाउंट है, तो पासवर्ड रीसेट लिंक भेज दिया गया है। अपना Inbox और Spam फ़ोल्डर देखें।')
        return
      }
      if (authView === 'recovery') {
        if (!recoveryToken) throw new Error('पासवर्ड रीसेट लिंक अमान्य या समाप्त हो गया है। नया लिंक मँगाएँ।')
        if (password.length < 8) throw new Error('नया पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।')
        if (password !== confirmPassword) throw new Error('दोनों पासवर्ड मेल नहीं खाते।')
        await updatePasswordWithRecoveryToken(recoveryToken, password)
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
        setPassword('')
        setConfirmPassword('')
        setAuthView('signin')
        setMode('signin')
        setMessage('पासवर्ड सफलतापूर्वक बदल गया। अब नए पासवर्ड से लॉगिन करें।')
        return
      }
      if (mode === 'signin') {
        const session = await signInWithEmail(email, password)
        saveAuthSession(session)
        onSuccess(session)
      } else {
        const result = await signUpWithEmail(email, password, fullName, accountType)
        if ('access_token' in result) {
          saveAuthSession(result)
          onSuccess(result)
        } else {
          setMessage('Signup request received. Check your email to confirm your account, then sign in.')
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Authentication failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <Localized language={language}>
    <div className="auth-overlay" role="presentation" onClick={onClose}>
      <section className={`auth-dialog${adminMode ? " auth-dialog-admin" : ""}`} role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={event => event.stopPropagation()}>
        <button className="auth-close" type="button" onClick={onClose} aria-label="बंद करें">×</button>
        <div className="auth-brand-lockup"><span className="auth-brand-mark" aria-hidden="true">R</span><span className="section-kicker">{adminMode ? "RENTSAATHI ADMIN" : `${brandName.toUpperCase()} ACCOUNT`}</span></div>
        <h2 id="auth-title">{authView === 'forgot' ? 'पासवर्ड रीसेट करें' : authView === 'recovery' ? 'नया पासवर्ड बनाएँ' : adminMode ? 'Admin Login' : mode === 'signin' ? 'अपने खाते में लॉगिन करें' : `${brandName} पर खाता बनाएँ`}</h2>
        <p>{authView === 'forgot' ? 'अपने अकाउंट का ईमेल डालें। हम पासवर्ड रीसेट लिंक भेजेंगे।' : authView === 'recovery' ? 'ईमेल में मिले सुरक्षित लिंक के जरिए नया पासवर्ड सेट करें।' : adminMode ? 'केवल अधिकृत RentSaathi Administrator अपने खाते से प्रवेश करें।' : 'ईमेल और पासवर्ड से सुरक्षित रूप से प्रवेश करें। ईमेल पुष्टि आपके Supabase Auth सेटअप पर निर्भर करेगी।'}</p>
        <form onSubmit={submit}>
          {!adminMode && authView === 'signup' && <>
            <label>आपका पूरा नाम<input required value={fullName} onChange={event => setFullName(event.target.value)} autoComplete="name" /></label>
            <label>खाता किसके लिए है?<select value={accountType} onChange={event => setAccountType(event.target.value as 'candidate' | 'employer')}><option value="candidate">काम खोजने वाला</option><option value="employer">नौकरी देने वाला</option></select></label>
          </>}
          {adminMode && authView === 'signin' ? <>
            <label>Admin User ID<input required value={adminId} onChange={event => setAdminId(event.target.value)} autoComplete="username" /></label>
            <label>Admin Access Key<input required type="password" value={adminKey} onChange={event => setAdminKey(event.target.value)} autoComplete="current-password" /></label>
          </> : <><label>ईमेल पता<input required type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" /></label>
          {authView !== 'forgot' && <label>पासवर्ड<div className="auth-password-field"><input required type={showPassword ? 'text' : 'password'} minLength={8} value={password} onChange={event => setPassword(event.target.value)} autoComplete={authView === 'recovery' || mode === 'signup' ? 'new-password' : 'current-password'} /><button type="button" className="auth-password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'पासवर्ड छिपाएँ' : 'पासवर्ड दिखाएँ'}>{showPassword ? 'छिपाएँ' : 'दिखाएँ'}</button></div></label>}</>}
          {authView === 'recovery' && <label>पासवर्ड दोबारा लिखें<input required type={showPassword ? 'text' : 'password'} minLength={8} value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} autoComplete="new-password" /></label>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status">{message}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'कृपया प्रतीक्षा करें...' : authView === 'forgot' ? 'रीसेट लिंक भेजें' : authView === 'recovery' ? 'नया पासवर्ड सेव करें' : adminMode || mode === 'signin' ? 'लॉगिन करें' : 'खाता बनाएँ'}</button>
        </form>
        {!adminMode && authView === 'signin' && <button className="auth-forgot" type="button" onClick={() => { setAuthView('forgot'); setMessage(''); setError('') }}>पासवर्ड भूल गए? Forgot Password</button>}
        {!adminMode && (authView === 'signin' || authView === 'signup') && <button className="auth-switch" type="button" onClick={() => { const next = mode === 'signin' ? 'signup' : 'signin'; setMode(next); setAuthView(next); setMessage(''); setError('') }}>{mode === 'signin' ? 'नया खाता बनाएँ' : 'पहले से खाता है? लॉगिन करें'}</button>}
        {(authView === 'forgot' || authView === 'recovery') && <button className="auth-switch" type="button" onClick={() => { setAuthView('signin'); setMode('signin'); setMessage(''); setError('') }}>लॉगिन पर वापस जाएँ</button>}
      </section>
    </div>
  </Localized>
}
