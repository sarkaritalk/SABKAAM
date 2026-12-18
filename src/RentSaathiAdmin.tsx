import { useEffect, useState, type ChangeEvent } from 'react'
import type { AuthSession } from './lib/backend'
import { getRentSaathiSettings, saveRentSaathiSettings, uploadRentSaathiMedia, type RentSaathiSettings } from './lib/backend'
import './rentsaathi-admin.css'

type Props = { session: AuthSession; onClose: () => void }
const slots = [
  { key: 'heroDesktop', title: 'Homepage Hero — Desktop', hint: 'मुख्य होमपेज की बड़ी चौड़ी फोटो', ratio: '16:9' },
  { key: 'heroMobile', title: 'Homepage Hero — Mobile', hint: 'मोबाइल पर अलग फोटो वैकल्पिक', ratio: '4:5' },
  { key: 'property', title: 'Property & Home', hint: 'घर, फ्लैट, दुकान और प्रॉपर्टी', ratio: '4:3' },
  { key: 'vehicle', title: 'Vehicles', hint: 'बाइक, कार, ऑटो और वाहन', ratio: '4:3' },
  { key: 'furniture', title: 'Furniture & Home Goods', hint: 'फर्नीचर और घरेलू सामान', ratio: '4:3' },
  { key: 'shop', title: 'Shop & Business', hint: 'दुकान, फूड कार्ट और बिजनेस सेटअप', ratio: '4:3' },
  { key: 'equipment', title: 'Machines & Equipment', hint: 'औजार, मशीन और कमर्शियल उपकरण', ratio: '4:3' },
  { key: 'bannerOne', title: 'Homepage Banner 1', hint: 'होमपेज का अतिरिक्त प्रमोशनल बैनर', ratio: '16:9' },
  { key: 'bannerTwo', title: 'Homepage Banner 2', hint: 'दूसरा प्रमोशनल बैनर', ratio: '16:9' },
] as const
type SlotKey = typeof slots[number]['key']
const emptySettings: RentSaathiSettings = { images: {}, heroTitle: 'What do you need?', heroSubtitle: 'Find it. Buy it. Rent it.', heroDescription: 'Find what you need. Sell what you no longer need. Discover homes, vehicles, furniture, shops, equipment and more—all in one place.', heroKicker: 'RENTSAATHI · INDIA-WIDE MARKETPLACE', primaryColor: '#174638', accentColor: '#e9c879', heroOverlay: 72 }

export default function RentSaathiAdmin({ session, onClose }: Props) {
  const [settings, setSettings] = useState<RentSaathiSettings>(emptySettings)
  const [tab, setTab] = useState<'hero'|'media'|'style'>('hero')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { let live = true; getRentSaathiSettings().then(value => { if (live) setSettings({ ...emptySettings, ...value, images: { ...value.images } }) }).catch(e => { if (live) setError(e instanceof Error ? e.message : 'सेटिंग लोड नहीं हुई।') }).finally(() => { if (live) setLoading(false) }); return () => { live = false } }, [])
  const change = (key: keyof RentSaathiSettings, value: string | number) => setSettings(current => ({ ...current, [key]: value }))
  async function save() {
    setBusy('save'); setError(''); setMessage('')
    try { await saveRentSaathiSettings(session.access_token, settings, session.user.id); setMessage('सेटिंग सुरक्षित हो गई। अब वेबसाइट पर बदलाव दिखना चाहिए।') }
    catch (e) { setError(e instanceof Error ? e.message : 'सेटिंग सेव नहीं हुई।') }
    finally { setBusy('') }
  }
  async function upload(key: SlotKey, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) { setError('कृपया JPG, PNG, WEBP या AVIF फोटो चुनें।'); return }
    if (file.size > 10 * 1024 * 1024) { setError('फोटो 10 MB से छोटी रखें।'); return }
    setBusy(key); setError(''); setMessage('')
    try { const url = await uploadRentSaathiMedia(session.access_token, file, key); setSettings(current => ({ ...current, images: { ...current.images, [key]: url } })); setMessage('फोटो अपलोड हो गई। बदलाव लागू करने के लिए Save & Publish दबाएँ।') }
    catch (e) { setError(e instanceof Error ? e.message : 'फोटो अपलोड नहीं हुई।') }
    finally { setBusy('') }
  }
  function removeImage(key: SlotKey) { setSettings(current => { const images = { ...current.images }; delete images[key]; return { ...current, images } }) }
  return <div className="rsa-shell">
    <header className="rsa-head"><div><span>RENTSAATHI · CONTROL ROOM</span><h1>Website Design & Media</h1><p>होमपेज का डिजाइन, फोटो और ब्रांडिंग खुद मैनेज करें।</p></div><button onClick={onClose}>← वेबसाइट पर वापस</button></header>
    <nav className="rsa-tabs"><button className={tab==='hero'?'active':''} onClick={()=>setTab('hero')}>Homepage Content</button><button className={tab==='media'?'active':''} onClick={()=>setTab('media')}>Photo Library</button><button className={tab==='style'?'active':''} onClick={()=>setTab('style')}>Design & Colours</button></nav>
    {error && <p className="rsa-alert error" role="alert">{error}</p>}{message && <p className="rsa-alert success" role="status">{message}</p>}
    {loading ? <p className="rsa-loading">सेटिंग लोड हो रही है…</p> : <>
      {tab==='hero' && <section className="rsa-panel"><div className="rsa-panel-title"><div><h2>Homepage Hero Manager</h2><p>अपनी ओरिजिनल HD फोटो लगाएँ। टेक्स्ट फोटो के ऊपर दिखाई देगा।</p></div></div>
        <div className="rsa-hero-upload-grid">
          <article className="rsa-hero-upload-card"><b>Desktop Background · 16:9</b><small>लैपटॉप और बड़ी स्क्रीन के लिए चौड़ी फोटो</small><div className="rsa-hero-thumb">{settings.images.heroDesktop?<img src={settings.images.heroDesktop} alt="Desktop hero background preview"/>:<span>Desktop photo not uploaded</span>}</div><label className="rsa-upload">{busy==='heroDesktop'?'Uploading…':settings.images.heroDesktop?'Replace desktop photo':'Upload desktop photo'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!busy} onChange={e=>void upload('heroDesktop',e)}/></label></article>
          <article className="rsa-hero-upload-card"><b>Mobile Background · 4:5</b><small>मोबाइल पर अलग फोटो लगाना वैकल्पिक है</small><div className="rsa-hero-thumb mobile">{settings.images.heroMobile?<img src={settings.images.heroMobile} alt="Mobile hero background preview"/>:<span>Desktop photo will be used on mobile</span>}</div><label className="rsa-upload">{busy==='heroMobile'?'Uploading…':settings.images.heroMobile?'Replace mobile photo':'Upload mobile photo'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!busy} onChange={e=>void upload('heroMobile',e)}/></label>{settings.images.heroMobile&&<button className="rsa-remove" disabled={!!busy} onClick={()=>removeImage('heroMobile')}>Use desktop photo on mobile</button>}</article>
        </div>
        <label>छोटा परिचय / Kicker<input value={settings.heroKicker} onChange={e=>change('heroKicker',e.target.value)} /></label>
        <label>मुख्य हेडिंग<input value={settings.heroTitle} onChange={e=>change('heroTitle',e.target.value)} /></label>
        <label>गोल्डन सबहेडिंग<input value={settings.heroSubtitle} onChange={e=>change('heroSubtitle',e.target.value)} /></label>
        <label>विवरण<textarea rows={3} value={settings.heroDescription} onChange={e=>change('heroDescription',e.target.value)} /></label>
        <div className="rsa-live-preview" style={{backgroundImage:`linear-gradient(90deg,rgba(7,28,21,.94),rgba(7,28,21,.70) 55%,rgba(7,28,21,.12)),url("${settings.images.heroDesktop||'/rentsaathi-hero.webp'}")`}}>
          <span style={{color:settings.accentColor}}>{settings.heroKicker}</span><h2>{settings.heroTitle}</h2><strong style={{color:settings.accentColor}}>{settings.heroSubtitle}</strong><p>{settings.heroDescription}</p><small>LIVE DESIGN PREVIEW · Actual homepage text over background image</small>
        </div>
        <p className="rsa-help-note">फोटो अपलोड होने के बाद नीचे Save & Publish changes दबाएँ। तभी नई फोटो और टेक्स्ट होमपेज पर लागू होंगे। हर फोटो अधिकतम 10 MB हो सकती है।</p>
      </section>}
      {tab==='media' && <section className="rsa-panel"><div className="rsa-panel-title"><div><h2>Photo Library</h2><p>हर स्लॉट में फोटो अपलोड करें, बदलें या हटाएँ। अधिकतम 10 MB प्रति फोटो।</p></div></div><div className="rsa-media-grid">{slots.map(slot => <article className="rsa-media-card" key={slot.key}><div className="rsa-media-image">{settings.images[slot.key] ? <img src={settings.images[slot.key]} alt={slot.title}/> : <span>PHOTO<br/>SLOT</span>}</div><div className="rsa-media-info"><b>{slot.title}</b><small>{slot.hint} · {slot.ratio}</small><label className="rsa-upload"> {busy===slot.key?'Uploading…':settings.images[slot.key]?'Replace photo':'Upload photo'}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!busy} onChange={e=>void upload(slot.key,e)}/></label>{settings.images[slot.key]&&<button className="rsa-remove" disabled={!!busy} onClick={()=>removeImage(slot.key)}>Remove from design</button>}</div></article>)}</div></section>}
      {tab==='style' && <section className="rsa-panel"><div className="rsa-panel-title"><div><h2>Design & Colours</h2><p>मुख्य ब्रांड रंग और Hero overlay की तीव्रता नियंत्रित करें।</p></div></div>
        <div className="rsa-style-grid"><label>Primary colour<input type="color" value={settings.primaryColor} onChange={e=>change('primaryColor',e.target.value)}/></label><label>Gold accent<input type="color" value={settings.accentColor} onChange={e=>change('accentColor',e.target.value)}/></label><label className="rsa-range">Hero image overlay <b>{settings.heroOverlay}%</b><input type="range" min="25" max="90" value={settings.heroOverlay} onChange={e=>change('heroOverlay',Number(e.target.value))}/></label></div>
        <div className="rsa-style-preview" style={{background:settings.primaryColor}}><b style={{color:settings.accentColor}}>RentSaathi</b><h2>Find it. Buy it. Rent it.</h2><p>Premium India-wide marketplace preview</p></div>
      </section>}
      <div className="rsa-savebar"><span>Admin: {session.user.email || session.user.id}</span><button disabled={!!busy} onClick={()=>void save()}>{busy==='save'?'Saving…':'Save & Publish changes'}</button></div>
    </>}
  </div>
}
