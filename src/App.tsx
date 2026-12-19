import { useEffect, useMemo, useRef, useState } from 'react'
import './job-apply.css'
import RentalMarketplace from './RentalMarketplace'
import CandidateArea from './CandidateArea'
import SafetyCenter from './safety-center'
import EmployerDashboard from './EmployerDashboard'
import AuthPanel from './AuthPanel'
import AdminDashboard from './AdminDashboard'
import { LanguageSelect, Localized, type Language } from './i18n'

import { stateNames, getStateLabel, getDistrictOptions, getStateCode, getDistrictCode, getDistrictNameByCode, getDistrictEnglishName, type StateName } from './locations'
import { getWorkAreaSuggestions, normalizeWorkAreaQuery, type WorkAreaSuggestion } from './work-areas'
import { backendConfigured, listPublishedJobs, readAuthSession, refreshAuthSession, clearAuthSession, submitApplication, getMyProfile, type AuthSession, type PublishedJob } from './lib/backend'
import { restoreAuthSession, revokeAuthSession } from './lib/auth-session'

type Category = { name: string; icon: string; count: string }
type JobListing = { id?: string; title: string; state: string; district?: string; locality?: string; company: string; place: string; pay: string; type: string; category: string; description?: string; isDemo?: boolean }
type SpeechRecognitionLike = { lang: string; interimResults: boolean; maxAlternatives: number; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void }

const categories: Category[] = [
  { name: 'दुकान और रिटेल', icon: '🛍️', count: 'दुकान, सेल्स, काउंटर' },
  { name: 'होटल और रेस्टोरेंट', icon: '🍽️', count: 'कुक, वेटर, हेल्पर' },
  { name: 'अस्पताल और क्लिनिक', icon: '🏥', count: 'स्टाफ, अटेंडेंट' },
  { name: 'फैक्ट्री और गोदाम', icon: '🏭', count: 'पैकिंग, मशीन, लोडिंग' },
  { name: 'ड्राइवर और डिलीवरी', icon: '🚚', count: 'ड्राइवर, डिलीवरी' },
  { name: 'ऑफिस और कंपनी', icon: '💼', count: 'ऑफिस, कंप्यूटर, अकाउंट' },
  { name: 'टेक्निकल काम', icon: '🛠️', count: 'इलेक्ट्रीशियन, रिपेयर' },
  { name: 'खेती और मजदूरी', icon: '🌾', count: 'खेती, दैनिक काम' },
  { name: 'घर और घरेलू काम', icon: '🏠', count: 'हाउसकीपिंग, देखभाल' },
  { name: 'निर्माण और सिक्योरिटी', icon: '🦺', count: 'निर्माण, सुरक्षा' },
  { name: 'शिक्षा और ट्रेनिंग', icon: '📚', count: 'टीचर, ट्यूटर' },
  { name: 'ऑनलाइन और फ्रीलांस', icon: '💻', count: 'रिमोट, ऑनलाइन काम' },
]

const demoJobs: JobListing[] = [
  { title: 'दुकान में सेल्स हेल्पर', state: 'Bihar', company: 'डेमो किराना स्टोर', place: 'मधुबनी', pay: '₹8,000–₹10,000 / माह', type: 'फुल टाइम', category: 'दुकान और रिटेल' },
  { title: 'रेस्टोरेंट में किचन हेल्पर', state: 'Bihar', company: 'डेमो फूड कॉर्नर', place: 'दरभंगा', pay: '₹9,000–₹12,000 / माह', type: 'फुल टाइम', category: 'होटल और रेस्टोरेंट' },
  { title: 'डिलीवरी पार्टनर', state: 'Bihar', company: 'डेमो लोकल सर्विस', place: 'पटना', pay: 'काम के अनुसार', type: 'पार्ट टाइम', category: 'ड्राइवर और डिलीवरी' },
]

function App() {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [showAuth, setShowAuth] = useState(() => localStorage.getItem('sabkaam-auth-panel-open') === 'true')
  const [accountRole, setAccountRole] = useState('')
  const [showAdmin, setShowAdmin] = useState(false)
  const [liveApplyBusy, setLiveApplyBusy] = useState(false)
  const [liveApplyMessage, setLiveApplyMessage] = useState('')
  const [language, setLanguage] = useState<Language>(() => { const saved = localStorage.getItem('sabkaam-language'); return saved === 'en' || saved === 'hinglish' ? saved : 'hi' })
  const [stateName, setStateName] = useState<StateName>('Bihar')
  const [district, setDistrict] = useState('सभी जिले')
  const [areaQuery, setAreaQuery] = useState('')
  const [appliedAreaQuery, setAppliedAreaQuery] = useState('')
  const [showAreaSuggestions, setShowAreaSuggestions] = useState(false)
  const [voiceStatus, setVoiceStatus] = useState<'idle' | 'listening' | 'unsupported' | 'error'>('idle')
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedCategoryInfo, setSelectedCategoryInfo] = useState<Category | null>(null)
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem('sabkaam-active-tab') || 'होम')
  const [showDemo, setShowDemo] = useState(false)
  const [selectedJob, setSelectedJob] = useState<JobListing | null>(null)
  const [liveJobs, setLiveJobs] = useState<JobListing[]>([])
  const [jobsLoading, setJobsLoading] = useState(false)
  const [jobsError, setJobsError] = useState('')
  const [showNoJobsModal, setShowNoJobsModal] = useState(false)
  const [searchSubmitted, setSearchSubmitted] = useState(false)
  const [searchBusy, setSearchBusy] = useState(false)
  const areaSearchRef = useRef<HTMLDivElement>(null)
  const jobsLoadingRef = useRef(jobsLoading)
  jobsLoadingRef.current = jobsLoading
  const [applicationSent, setApplicationSent] = useState(false)
  const [showSafety, setShowSafety] = useState(false)
  const [showEmployer, setShowEmployer] = useState(() => localStorage.getItem('sabkaam-entry-complete') === 'true' && localStorage.getItem('sabkaam-selected-role') === 'employer')
  const [showBrandIntro, setShowBrandIntro] = useState(() => localStorage.getItem('sabkaam-entry-complete') !== 'true')
  const [showRolePicker, setShowRolePicker] = useState(() => localStorage.getItem('sabkaam-entry-complete') === 'true' && !localStorage.getItem('sabkaam-selected-role'))
  const [selectedRole, setSelectedRole] = useState<'candidate' | 'employer'>(() => {
    const saved = localStorage.getItem('sabkaam-selected-role')
    return saved === 'employer' ? 'employer' : 'candidate'
  })

  useEffect(() => { localStorage.setItem('sabkaam-active-tab', activeTab) }, [activeTab])

  useEffect(() => {
    if (showAuth) localStorage.setItem('sabkaam-auth-panel-open', 'true')
    else localStorage.removeItem('sabkaam-auth-panel-open')
  }, [showAuth])

  useEffect(() => {
    let active = true
    let refreshing = false

    const syncSession = async () => {
      if (refreshing) return
      refreshing = true
      try {
        const nextSession = await refreshAuthSession()
        if (active) setSession(nextSession)
      } catch {
        if (active && !readAuthSession()) setSession(null)
      } finally {
        refreshing = false
      }
    }

    void restoreAuthSession().then(restored => { if (active) setSession(restored); return syncSession() }).catch(() => { if (active) setSession(null) })
    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncSession()
    }, 30_000)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void syncSession()
    }
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      active = false
      window.clearInterval(refreshTimer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  useEffect(() => {
    const introTimer = window.setTimeout(() => {
      localStorage.setItem('sabkaam-entry-complete', 'true')
      setShowBrandIntro(false)
      setShowRolePicker(!localStorage.getItem('sabkaam-selected-role'))
    }, 1450)
    return () => window.clearTimeout(introTimer)
  }, [])

  function chooseRole(role: 'candidate' | 'employer') {
    localStorage.setItem('sabkaam-selected-role', role)
    localStorage.setItem('sabkaam-entry-complete', 'true')
    setSelectedRole(role)
    setShowRolePicker(false)
    setShowEmployer(role === 'employer')
    setActiveTab('होम')
  }

  function openRolePicker() {
    setShowEmployer(false)
    setShowRolePicker(true)
  }

  function signOut() {
    if (session) void revokeAuthSession(session.access_token)
    clearAuthSession()
    setSession(null)
    setAccountRole('')
  }

  const preferredDistrict = district === 'सभी जिले' ? undefined : getDistrictEnglishName(stateName, district, language)
  const areaSuggestions = useMemo(() => getWorkAreaSuggestions(areaQuery, stateName, preferredDistrict, 8), [areaQuery, stateName, preferredDistrict])

  useEffect(() => {
    if (!showAreaSuggestions) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target
      if (target instanceof Node && !areaSearchRef.current?.contains(target)) setShowAreaSuggestions(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [showAreaSuggestions])

  const visibleJobs = useMemo(() => (backendConfigured ? liveJobs : demoJobs).filter((job) => {
    const matchesQuery = !query || `${job.title} ${job.company} ${job.place} ${job.category}`.toLowerCase().includes(query.toLowerCase())
    const matchesCategory = !selectedCategory || job.category === selectedCategory
    const matchesState = job.state === stateName
    const matchesLocation = district === 'सभी जिले' || (job.district || job.place) === district
    const normalizedArea = normalizeWorkAreaQuery(appliedAreaQuery)
    const matchesArea = !normalizedArea || normalizeWorkAreaQuery([job.place, job.locality, job.district].filter(Boolean).join(' ')).includes(normalizedArea)
    return matchesQuery && matchesCategory && matchesState && matchesLocation && matchesArea
  }), [query, selectedCategory, stateName, district, appliedAreaQuery, liveJobs])

  useEffect(() => { if (!session) { setAccountRole(''); return } getMyProfile(session.access_token, session.user.id).then(profile => setAccountRole(profile?.role ?? '')).catch(() => setAccountRole('')) }, [session?.access_token])
  useEffect(() => {
    if (!backendConfigured) { setLiveJobs([]); return }
    let cancelled = false
    setJobsLoading(true)
    setJobsError('')
    listPublishedJobs({ stateLgdCode: getStateCode(stateName), districtLgdCode: district === 'सभी जिले' ? undefined : getDistrictCode(stateName, district, language), townOrMarket: appliedAreaQuery || undefined })
      .then((rows: PublishedJob[]) => {
        if (cancelled) return
        setLiveJobs(rows.map((job) => {
          const number = new Intl.NumberFormat('en-IN')
          const salary = job.salary_min != null && job.salary_max != null ? '₹' + number.format(job.salary_min) + '–₹' + number.format(job.salary_max) + (job.salary_period ? ' / ' + job.salary_period : '') : job.salary_max != null ? 'Up to ₹' + number.format(job.salary_max) : 'वेतन विवरण उपलब्ध नहीं'
          const workTypes: Record<string, string> = { full_time: 'फुल टाइम', part_time: 'पार्ट टाइम', daily_wage: 'दैनिक मजदूरी', contract: 'कॉन्ट्रैक्ट', work_from_home: 'वर्क फ्रॉम होम', freelance: 'फ्रीलांस', internship: 'इंटर्नशिप' }
          const districtLabel = job.district_lgd_code ? getDistrictNameByCode(stateName, job.district_lgd_code, language) || job.district : job.district
          return { id: job.id, title: job.title, state: stateName, district: districtLabel, company: job.employer_display_name || 'नियोक्ता विवरण', place: job.town_or_market || job.locality || districtLabel, locality: job.locality || undefined, pay: salary, type: workTypes[job.work_type] || job.work_type, category: job.category, description: job.description, isDemo: false }
        }))
      })
      .catch((error: unknown) => { if (!cancelled) setJobsError(error instanceof Error ? error.message : 'Jobs could not be loaded') })
      .finally(() => { if (!cancelled) setJobsLoading(false) })
    return () => { cancelled = true }
  }, [stateName, district, language, appliedAreaQuery])

  useEffect(() => {
    if (!searchSubmitted) return
    const frame = window.requestAnimationFrame(() => {
      if (jobsLoadingRef.current) return
      setSearchSubmitted(false)
      setSearchBusy(false)
      if (jobsError) return
      if (backendConfigured && visibleJobs.length === 0) {
        setShowNoJobsModal(true)
        return
      }
      setShowNoJobsModal(false)
      window.requestAnimationFrame(() => document.getElementById('jobs-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    })
    return () => window.cancelAnimationFrame(frame)
  }, [searchSubmitted, jobsLoading, jobsError, visibleJobs.length])

  function changeLanguage(next: Language) { setLanguage(next); localStorage.setItem('sabkaam-language', next) }

  if (window.location.pathname.replace(/\/$/, '').endsWith('/rentals')) return <RentalMarketplace />

  if (showBrandIntro) return <Localized language={language}><div className="brand-intro-screen" role="status" aria-label="SABKAAM खुल रहा है">
    <div className="brand-intro-glow brand-intro-glow-one" /><div className="brand-intro-glow brand-intro-glow-two" />
    <div className="brand-intro-orbit brand-intro-orbit-one" /><div className="brand-intro-orbit brand-intro-orbit-two" />
    <div className="brand-intro-lockup"><img src={`${import.meta.env.BASE_URL}sabkaam-mark.webp`} alt="" /><span><strong>SABKAAM</strong><small>हर काम, हर इंसान के लिए।</small></span></div>
    <div className="brand-intro-progress"><span /></div>
    <p>काम के नए अवसर खुल रहे हैं</p>
    <small className="brand-intro-foot">JOBS · WORK · OPPORTUNITIES</small>
  </div></Localized>

  if (showRolePicker) return <Localized language={language}><div className="role-gateway">
    <div className="gateway-glow gateway-glow-one" /><div className="gateway-glow gateway-glow-two" />
    <header className="gateway-header"><div className="gateway-brand"><img src={`${import.meta.env.BASE_URL}sabkaam-mark.webp`} alt="" /><span><strong>SABKAAM</strong><small>हर काम, हर इंसान के लिए।</small></span></div><LanguageSelect language={language} onChange={changeLanguage} /></header>
    <main className="gateway-content">
      <span className="gateway-kicker"><i /> YOUR NEXT STEP STARTS HERE</span>
      <h1>आप SABKAAM पर<br /><em>क्या करना चाहते हैं?</em></h1>
      <p className="gateway-subtitle">अपनी ज़रूरत के अनुसार आगे बढ़ें। सही अनुभव आपका इंतज़ार कर रहा है।</p>
      <div className="role-choice-grid">
        <button className="role-choice role-choice-candidate" type="button" onClick={() => chooseRole('candidate')} aria-label="मुझे काम / नौकरी चाहिए">
          <span className="role-choice-icon">⌕</span><span className="role-choice-label">FOR JOB SEEKERS</span><strong>मुझे काम / नौकरी चाहिए</strong><small>अपने आसपास नौकरी, रोज़गार और नए अवसर खोजें।</small><span className="role-choice-action">नौकरी खोजें <b>↗</b></span>
        </button>
        <button className="role-choice role-choice-employer" type="button" onClick={() => chooseRole('employer')} aria-label="मुझे कामगार / कर्मचारी चाहिए">
          <span className="role-choice-icon">✦</span><span className="role-choice-label">FOR EMPLOYERS</span><strong>मुझे कामगार / कर्मचारी चाहिए</strong><small>अपनी टीम के लिए सही लोगों को खोजें और भर्ती करें।</small><span className="role-choice-action">हायरिंग शुरू करें <b>↗</b></span>
        </button>
      </div>
      <div className="gateway-reassurance"><span>✓</span> आप बाद में भी अपना रोल बदल सकते हैं</div>
      <div className="gateway-last-choice">आपकी पिछली पसंद: <strong>{selectedRole === 'employer' ? 'कामगार / कर्मचारी चाहिए' : 'काम / नौकरी चाहिए'}</strong></div>
    </main>
    <footer className="gateway-footer"><span>© SABKAAM</span><span>हर काम, हर इंसान के लिए।</span><span>MADE FOR INDIA</span></footer>
  </div></Localized>

  if (showAdmin && session) return <AdminDashboard session={session} language={language} onBack={() => setShowAdmin(false)} onLanguageChange={changeLanguage} />

  if (showEmployer) return <><EmployerDashboard onBack={openRolePicker} language={language} onLanguageChange={changeLanguage} session={session} onSignIn={() => setShowAuth(true)} onSignOut={signOut} />{showAuth && <AuthPanel language={language} defaultAccountType={selectedRole} onClose={() => setShowAuth(false)} onSuccess={(nextSession) => { setSession(nextSession); setShowAuth(false) }} />}</>


  function startVoiceSearch() {
    const speechWindow = window as Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike }
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition
    if (!SpeechRecognition) { setVoiceStatus('unsupported'); return }
    const recognition = new SpeechRecognition()
    recognition.lang = language === 'en' ? 'en-IN' : 'hi-IN'
    recognition.interimResults = false
    recognition.maxAlternatives = 1
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? ''
      if (transcript) { setQuery(transcript); setShowDemo(true); setVoiceStatus('idle') }
    }
    recognition.onerror = () => setVoiceStatus('error')
    recognition.onend = () => setVoiceStatus((current) => current === 'listening' ? 'idle' : current)
    setVoiceStatus('listening')
    try { recognition.start() } catch { setVoiceStatus('error') }
  }

  function changeState(next: StateName) {
    setStateName(next)
    setDistrict('सभी जिले')
    setAreaQuery('')
    setAppliedAreaQuery('')
  }

  function chooseWorkArea(suggestion: WorkAreaSuggestion) {
    setStateName(suggestion.state)
    const localizedDistrict = suggestion.district === '*' ? 'सभी जिले' : getDistrictOptions(suggestion.state, language).find(label => getDistrictEnglishName(suggestion.state, label, language) === suggestion.district) ?? suggestion.district
    setDistrict(localizedDistrict)
    setAreaQuery(suggestion.area)
    setShowAreaSuggestions(false)
    setAppliedAreaQuery(suggestion.area === suggestion.city ? '' : suggestion.area)
  }

  function searchJobs() {
    const normalized = normalizeWorkAreaQuery(areaQuery)
    const exactCity = normalized ? areaSuggestions.find(item => normalizeWorkAreaQuery(item.area) === normalizeWorkAreaQuery(item.city)) : undefined
    if (exactCity) {
      setStateName(exactCity.state)
      const localizedDistrict = exactCity.district === '*' ? 'सभी जिले' : getDistrictOptions(exactCity.state, language).find(label => getDistrictEnglishName(exactCity.state, label, language) === exactCity.district) ?? exactCity.district
      setDistrict(localizedDistrict)
      setAppliedAreaQuery('')
    } else {
      setAppliedAreaQuery(normalized)
    }
    setShowAreaSuggestions(false)
    setShowDemo(true)
    setShowNoJobsModal(false)
    setSearchSubmitted(true)
    setSearchBusy(true)
    setActiveTab('होम')
  }

  return (
    <Localized language={language}><div className="app-shell" data-active-tab={activeTab} data-safety-open={showSafety}>
      <header className="topbar">
        <a className="brand" href="#" aria-label="SABKAAM होम">
          <img className="brand-logo-image" src={`${import.meta.env.BASE_URL}sabkaam-mark.webp`} alt="" />
          <span><strong>SABKAAM</strong><small>हर काम, हर इंसान के लिए।</small></span>
        </a>
        <div className="topbar-actions">{(accountRole === "moderator" || accountRole === "admin") && <button className="account-link" onClick={() => setShowAdmin(true)}>Admin</button>}{session ? <button className="account-link" onClick={signOut}>लॉगआउट</button> : backendConfigured ? <button className="account-link" onClick={() => setShowAuth(true)}>लॉगिन</button> : <span className="account-link">Preview mode</span>}<LanguageSelect language={language} onChange={changeLanguage} /><button className="safety-link" onClick={() => setShowSafety(!showSafety)}>{showSafety ? '← वापस' : '🛡️ सुरक्षा और शिकायत'}</button><button className="employer-link" onClick={openRolePicker}>रोल बदलें <span>↗</span></button></div>
      </header>

      <main>{showSafety && <SafetyCenter language={language} session={session} onSignIn={() => setShowAuth(true)} />}
        {(activeTab === 'मेरे आवेदन' || activeTab === 'सूचनाएँ' || activeTab === 'प्रोफ़ाइल') && <CandidateArea mode={activeTab} language={language} session={session} onSignIn={() => setShowAuth(true)} />}
        {activeTab === 'AI आवेदक' && <section className="ai-screen"><div className="ai-orb">✦</div><span className="section-kicker">SABKAAM SMART ASSISTANT</span><h1>आपके लिए सही काम<br/><em>ढूँढने में मदद करें?</em></h1><p>अपनी पसंद, अनुभव और जगह बताइए। AI सहायक आपको सही काम के विकल्प समझने में मदद करेगा।</p><div className="ai-suggestions"><button onClick={() => { setQuery('सेल्स'); setActiveTab('होम'); setShowDemo(true) }}>🛍️ दुकान में काम खोजें</button><button onClick={() => { setQuery('डिलीवरी'); setActiveTab('होम'); setShowDemo(true) }}>🛵 डिलीवरी का काम</button><button onClick={() => { setQuery('ऑफिस'); setActiveTab('होम'); setShowDemo(true) }}>💼 ऑफिस जॉब</button></div><small>AI सुविधा का यह शुरुआती डिज़ाइन है। लाइव AI सेवा अभी कनेक्ट नहीं है।</small></section>}
        {activeTab === 'होम' && <>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow"><span className="live-dot" /> पूरे भारत में काम के अवसर</span>
            <h1>काम की तलाश अब<br /><em>आसान होगी।</em></h1>
            <p>अपने आसपास नौकरी, रोज़गार और काम के मौके खोजें। छोटी दुकान से लेकर बड़ी कंपनी तक — सब एक जगह।</p>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="art-card"><span>✦</span><strong>आपका अगला<br />मौका यहीं है</strong><small>काम खोजें · आगे बढ़ें</small></div>
            <div className="art-bubble bubble-one">💼</div><div className="art-bubble bubble-two">📍</div>
          </div>
        </section>

        <section className="search-panel" aria-label="काम खोजें">
          <div className="search-heading"><div><span className="section-kicker">अपना अगला काम खोजें</span><h2>आप क्या काम ढूँढ रहे हैं?</h2></div><span className="search-step">01 <i>/</i> 03</span></div>
          <div className="search-controls">
            <label className="query-field"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="काम, पद या दुकान का नाम लिखें..." /></label>
            <label className="select-field"><span>राज्य</span><select value={stateName} onChange={(event) => changeState(event.target.value as StateName)}>{stateNames.map((state) => <option key={state} value={state}>{getStateLabel(state, language)}</option>)}</select></label>
            <label className="select-field"><span>जिला</span><select value={district} onChange={(event) => setDistrict(event.target.value)}><option value="सभी जिले">सभी जिले</option>{getDistrictOptions(stateName, language).map((item) => <option key={item}>{item}</option>)}</select></label>
            <button className={`search-button ${searchBusy ? 'is-searching' : ''}`} onClick={searchJobs} aria-busy={searchBusy} disabled={searchBusy}>{searchBusy ? 'खोज रहे हैं...' : 'काम खोजें'} <span>→</span></button>
          </div>
          <div className="area-search-wrap" ref={areaSearchRef}>
            <label className="area-query-field" onClick={event => { if (!(event.target as HTMLElement).closest("button")) setShowAreaSuggestions(open => !open) }}><span aria-hidden="true">⌖</span><input aria-label="शहर, इलाका या सेक्टर" value={areaQuery} onChange={event => { setAreaQuery(event.target.value); setShowAreaSuggestions(true) }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); searchJobs() } if (event.key === "Escape") setShowAreaSuggestions(false) }} placeholder="शहर, कॉलोनी, सेक्टर, ब्लॉक, फेज़, मेट्रो, चौक या PIN कोड लिखें..." /><button type="button" aria-label="इलाका खोजें" onClick={searchJobs}>⌕</button></label>
            {showAreaSuggestions && <div className="area-suggestions" role="listbox" aria-label="इलाके के सुझाव">
              {areaSuggestions.length ? areaSuggestions.map((suggestion, index) => <button type="button" role="option" aria-selected="false" key={suggestion.state + suggestion.district + suggestion.city + suggestion.area + index} onClick={() => chooseWorkArea(suggestion)}><span>📍</span><strong>{suggestion.area}</strong><small>{suggestion.city} · {suggestion.district === '*' ? 'पूरी दिल्ली NCR' : suggestion.district}, {getStateLabel(suggestion.state, language)}</small></button>) : <p>यह इलाका सूची में नहीं है। अपना लिखा हुआ नाम वैसे ही खोज सकते हैं।</p>}
              <div className="area-suggestion-hint">सूची के बाहर का इलाका भी लिखकर खोजें</div>
            </div>}
          </div>
          <div className="search-foot"><span>⌖ {getStateLabel(stateName, language)} में अवसर खोजें</span><button onClick={startVoiceSearch} disabled={voiceStatus === 'listening'}>🎙️ {voiceStatus === 'listening' ? 'सुन रहा हूँ...' : 'बोलकर खोजें'} <small>{voiceStatus === 'unsupported' ? 'इस ब्राउज़र में उपलब्ध नहीं' : voiceStatus === 'error' ? 'माइक अनुमति जाँचें' : voiceStatus === 'listening' ? 'बोलिए' : 'हिंदी / English'}</small></button></div>
        </section>

        <section className="categories-section">
          <div className="section-heading"><div><span className="section-kicker">हर तरह के काम</span><h2>आप किस क्षेत्र में काम चाहते हैं?</h2></div><button className="text-link" onClick={() => { setSelectedCategory(''); setShowDemo(true); }}>सभी श्रेणियाँ <span>→</span></button></div>
          <div className="category-grid">
            {categories.map((category, index) => (
              <button className={`category-card ${selectedCategory === category.name ? 'selected' : ''}`} key={category.name} onClick={() => { setSelectedCategory(category.name); setShowDemo(true); setSelectedCategoryInfo(category) }} aria-pressed={selectedCategory === category.name}>
                <span className={`category-icon tone-${index % 4}`}>{category.icon}</span><strong>{category.name}</strong><small>{category.count}</small><span className="card-arrow">↗</span>
              </button>
            ))}
          </div>

        </section>

        {showNoJobsModal && <div className="category-overlay search-empty-overlay" role="presentation" onClick={() => setShowNoJobsModal(false)}>
          <section className="category-modal search-empty-modal" role="dialog" aria-modal="true" aria-labelledby="search-empty-title" onClick={event => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowNoJobsModal(false)} aria-label="बंद करें">×</button>
            <div className="category-modal-icon">⌕</div>
            <span className="section-kicker">SABKAAM · JOB SEARCH</span>
            <h2 id="search-empty-title">अभी यहाँ नौकरी उपलब्ध नहीं है</h2>
            <p>{getStateLabel(stateName, language)}{district !== 'सभी जिले' ? ` · ${district}` : ''} में अभी कोई प्रकाशित नौकरी उपलब्ध नहीं मिली। नई नौकरी प्रकाशित होते ही वह यहाँ दिखाई देगी। आप बाद में फिर खोज सकते हैं या अपना जिला/इलाका बदलकर देख सकते हैं।</p>
            <div className="category-modal-actions"><button className="category-modal-primary" onClick={() => setShowNoJobsModal(false)}>ठीक है <span>✓</span></button></div>
          </section>
        </div>}

        {selectedCategoryInfo && <div className="category-overlay" role="presentation" onClick={() => setSelectedCategoryInfo(null)}>
          <section className="category-modal" role="dialog" aria-modal="true" aria-labelledby="category-modal-title" onClick={event => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedCategoryInfo(null)} aria-label="बंद करें">×</button>
            <div className="category-modal-icon">{selectedCategoryInfo.icon}</div>
            <span className="section-kicker">SABKAAM · काम की श्रेणी</span>
            <h2 id="category-modal-title">{selectedCategoryInfo.name}</h2>
            <p>{selectedCategoryInfo.count} से जुड़े अवसर इस श्रेणी में मिलेंगे। अपना राज्य और जिला चुनकर नज़दीकी काम खोजें।</p>
            <div className="category-modal-actions">
              <button className="category-modal-primary" onClick={() => { setSelectedCategoryInfo(null); setActiveTab('होम'); setShowDemo(true); window.requestAnimationFrame(() => document.getElementById('jobs-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })) }}>इस क्षेत्र के काम देखें <span>→</span></button>
              <button className="category-modal-secondary" onClick={() => { setSelectedCategory(''); setSelectedCategoryInfo(null) }}>दूसरी श्रेणी चुनें</button>
            </div>
          </section>
        </div>}

        {showDemo && <section id="jobs-section" className="jobs-section" style={{ scrollMarginTop: '24px' }}>
          <div className="section-heading"><div><span className="section-kicker">{backendConfigured ? "Live listings" : "उदाहरण के लिए"}</span><h2>{backendConfigured ? "उपलब्ध नौकरियाँ" : "काम के नमूने"}</h2></div><span className="demo-label">{backendConfigured ? "प्रकाशित नौकरी" : "डेमो डेटा · असली नौकरी नहीं"}</span></div>
          {jobsLoading && <p className="empty-state">नौकरियाँ लोड हो रही हैं...</p>}{jobsError && <p className="empty-state">नौकरी लोड नहीं हुई: {jobsError}</p>}{!jobsLoading && !jobsError && (visibleJobs.length ? <div className="job-list">{visibleJobs.map((job) => <article className="job-card" key={job.id || job.title} onClick={() => { setSelectedJob(job); setApplicationSent(false) }}><div><span className="job-type">{job.type}</span><h3>{job.title}</h3><p>{job.company} · 📍 {job.place}</p></div><div className="job-pay">{job.pay}{job.isDemo && <small>वेतन का डेमो उदाहरण</small>}<button type="button" className="job-detail-button">विवरण देखें →</button></div></article>)}</div> : <p className="empty-state">{selectedCategory ? 'इस श्रेणी में अभी कोई प्रकाशित नौकरी उपलब्ध नहीं है। नई नौकरियाँ प्रकाशित होने पर यहाँ दिखाई देंगी।' : 'इस फ़िल्टर के लिए अभी कोई नौकरी उपलब्ध नहीं है। फ़िल्टर बदलकर देखें।'}</p>)}
          {!backendConfigured && <p className="demo-note">ये केवल स्क्रीन समझाने के लिए काल्पनिक उदाहरण हैं। SABKAAM पर अभी वास्तविक नौकरी की लिस्टिंग उपलब्ध नहीं है।</p>}
        </section>}

        {selectedJob && <div className="apply-overlay" role="presentation" onClick={() => setSelectedJob(null)}>
          <section className="apply-modal" role="dialog" aria-modal="true" aria-labelledby="apply-title" onClick={event => event.stopPropagation()}>
            <button className="modal-close" onClick={() => setSelectedJob(null)} aria-label="बंद करें">×</button>
            <span className="section-kicker">{selectedJob.isDemo === false ? "नौकरी का विवरण" : "नौकरी का विवरण · डेमो"}</span>
            <h2 id="apply-title">{selectedJob.title}</h2>
            <p className="modal-company">{selectedJob.company} · {selectedJob.place}</p>
            <div className="modal-facts"><span>वेतन <b>{selectedJob.pay}</b></span><span>काम <b>{selectedJob.type}</b></span><span>श्रेणी <b>{selectedJob.category}</b></span></div>
            <p className="modal-disclaimer">{selectedJob.isDemo === false ? "यह प्रकाशित नौकरी है। आवेदन भेजने के लिए candidate खाते से लॉगिन करें।" : "यह एक काल्पनिक उदाहरण है, वास्तविक नौकरी या नियोक्ता नहीं। यहाँ आवेदन भेजने से किसी कंपनी को जानकारी नहीं जाएगी।"}</p>
            {selectedJob.isDemo === false ? (session && accountRole === 'candidate' && selectedJob.id ? <form className="apply-form" onSubmit={async event => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              setLiveApplyBusy(true)
              setLiveApplyMessage('')
              try {
                await submitApplication(session.access_token, { job_id: selectedJob.id ?? '', candidate_id: session.user.id, full_name: String(form.get('full_name') || ''), phone: String(form.get('phone') || ''), message: String(form.get('message') || '') })
                setLiveApplyMessage('आपका आवेदन सफलतापूर्वक भेजा गया।')
              } catch (error) {
                setLiveApplyMessage(error instanceof Error ? error.message : 'आवेदन नहीं भेजा जा सका।')
              } finally { setLiveApplyBusy(false) }
            }}>
              <h3>इस नौकरी के लिए आवेदन करें</h3>
              <label>आपका नाम *<input required name="full_name" defaultValue={session.user.user_metadata?.full_name || ''} /></label>
              <label>मोबाइल नंबर *<input required name="phone" type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10 अंकों का नंबर" /></label>
              <label>संदेश (वैकल्पिक)<textarea name="message" rows={3} placeholder="अपने अनुभव के बारे में लिखें" /></label>
              {liveApplyMessage && <p role="status">{liveApplyMessage}</p>}
              <button type="submit" disabled={liveApplyBusy}>{liveApplyBusy ? 'भेजा जा रहा है...' : 'आवेदन भेजें →'}</button>
            </form> : <div className="application-confirm"><strong>उम्मीदवार खाता जरूरी है।</strong><p>वास्तविक नौकरी में आवेदन करने के लिए candidate खाते से लॉगिन करें।</p><button type="button" onClick={() => setShowAuth(true)}>लॉगिन करें</button></div>) : applicationSent ? <div className="application-confirm"><strong>डेमो आवेदन तैयार हुआ।</strong><p>आपका विवरण केवल इस स्क्रीन पर दिखाया गया है; कहीं सेव या भेजा नहीं गया।</p></div> : <form className="apply-form" onSubmit={event => { event.preventDefault(); setApplicationSent(true) }}>
              <h3>आवेदन का नमूना</h3>
              <label>आपका नाम *<input required placeholder="पूरा नाम" /></label>
              <label>मोबाइल नंबर *<input required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10 अंकों का नंबर" /></label>
              <label>आपके बारे में (वैकल्पिक)<textarea rows={3} placeholder="अनुभव या काम की जानकारी लिखें" /></label>
              <button type="submit">डेमो आवेदन देखें →</button>
            </form>}
          </section>
        </div>}
        <section className="trust-strip"><span className="trust-icon">✓</span><div><strong>सही जानकारी, सुरक्षित शुरुआत</strong><p>हमारा लक्ष्य है कि हर नौकरी में वेतन, समय और जगह की जानकारी साफ़ दिखाई दे।</p></div><span className="trust-side">SABKAAM <b>01</b></span></section>
        </>}
      </main>

      {showAuth && <AuthPanel language={language} defaultAccountType={selectedRole} onClose={() => setShowAuth(false)} onSuccess={(nextSession) => { setSession(nextSession); setShowAuth(false) }} />}
      <nav className="bottom-nav" aria-label="मुख्य नेविगेशन">
        {['होम', 'AI आवेदक', 'मेरे आवेदन', 'सूचनाएँ', 'प्रोफ़ाइल'].map((tab, index) => <button key={tab} className={activeTab === tab ? 'active' : ''} onClick={() => { setActiveTab(tab); setSelectedCategoryInfo(null) }}><span>{['⌂', '✦', '▤', '♧', '◉'][index]}</span>{tab}</button>)}
      </nav>
      <footer><span>© SABKAAM · Jobs, Work & Opportunities</span><span>भारत · शुरुआती संस्करण</span></footer>
    </div></Localized>
  )
}

export default App