import {FormEvent,useEffect,useState} from 'react';
import {api} from './lib';
import {useWords} from './Services';

type Profile={phone:string;name:string;baseCity:string};
const post=(path:string,body:object)=>api(path,{method:'POST',body:JSON.stringify(body)});

export function TruckerAccount(){
  const w=useWords();
  const [profile,setProfile]=useState<Profile|null>(null),[phone,setPhone]=useState(''),[code,setCode]=useState('');
  const [step,setStep]=useState<'loading'|'phone'|'code'|'profile'>('loading');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[saved,setSaved]=useState(false);
  useEffect(()=>{let active=true;
    api('account/me').then(p=>{if(active){setProfile(p);setStep('profile');}})
      .catch(()=>{if(active)setStep('phone');});return ()=>{active=false;};},[]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;
    const fields=new FormData(e.currentTarget);
    setBusy(true);setError('');setSaved(false);
    try{
      if(step==='phone'){await post('account/send',{phone});setStep('code');}
      if(step==='code'){setProfile(await post('account/verify',{phone,code}));setCode('');setStep('profile');}
      if(step==='profile'){setProfile(await post('account/profile',{name:fields.get('name'),baseCity:fields.get('baseCity')}));setSaved(true);}
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function logout(){
    setBusy(true);setError('');
    try{await post('account/logout',{});setProfile(null);setPhone('');setStep('phone');setSaved(false);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="service-desk container" data-react-i18n=""><header><h1>{w('Trucker account','ट्रक मालिक का खाता')}</h1>
    <p>{step==='profile'?w('Your verified mobile number and account details.','आपका सत्यापित मोबाइल नंबर और खाते की जानकारी।'):w('Register or sign in with your Indian mobile number. We’ll send you a code by SMS.','खाता बनाने या लॉग इन करने के लिए अपना भारतीय मोबाइल नंबर दें। हम SMS से कोड भेजेंगे।')}</p></header>
    {step==='loading'?<p>{w('Loading account…','खाता खुल रहा है…')}</p>:<form className="account-form surface surface-body" onSubmit={submit}>
    {step==='phone'&&<label>{w('Mobile number','मोबाइल नंबर')}<input autoComplete="tel-national" type="tel" required pattern="(\+91)?[6-9][0-9]{9}" placeholder="9876543210" value={phone} onChange={e=>setPhone(e.target.value)}/></label>}
    {step==='code'&&<><label>{w('SMS code for','SMS कोड दर्ज करें ·')} {phone}<input required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{4,10}" value={code} onChange={e=>setCode(e.target.value)}/></label>
    <button type="button" className="btn" disabled={busy} onClick={()=>{setCode('');setError('');setStep('phone');}}>{w('Change number or resend code','नंबर बदलें या कोड फिर भेजें')}</button></>}
    {step==='profile'&&profile&&<><strong>{profile.phone}</strong><label>{w('Your name','आपका नाम')}<input name="name" required minLength={2} maxLength={100} autoComplete="name" defaultValue={profile.name}/></label>
    <label>{w('Base city','मुख्य शहर')}<input name="baseCity" required minLength={2} maxLength={100} defaultValue={profile.baseCity}/></label></>}
    <button disabled={busy} className="btn primary">{step==='phone'?w('Send SMS code','SMS कोड भेजें'):step==='code'?w('Verify and sign in','कोड की पुष्टि करके लॉग इन करें'):w('Save profile','जानकारी सहेजें')}</button>
    {step==='profile'&&<button type="button" disabled={busy} className="btn" onClick={logout}>{w('Sign out','लॉग आउट')}</button>}
    </form>}
    {error&&<p role="alert">{error}</p>}{saved&&<p role="status">{w('Profile saved.','जानकारी सहेजी गई।')}</p>}</section>;
}

type Quote={id:string;origin:string;destination:string;loadingDate:string;customerRate:number;terms:string;notes:string;validUntil:string;material:string;weightMt:number;feet:number};
export function BookingAgreement({token}:{token:string}){
  const w=useWords(),[quote,setQuote]=useState<Quote|null>(null),[accepted,setAccepted]=useState(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const path='public/agreements/'+encodeURIComponent(token);
  useEffect(()=>{let active=true;api(path).then(r=>{if(active){setQuote(r.quote);setAccepted(r.accepted);}})
    .catch(e=>{if(active)setError(e.message);});return ()=>{active=false;};},[path]);
  async function accept(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return;const form=new FormData(e.currentTarget);
    setBusy(true);setError('');try{await post(path,{name:form.get('name'),agree:form.has('agree')});setAccepted(true);}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="service-desk container" data-react-i18n=""><header><h1>{w('Booking agreement','बुकिंग की शर्तें')}</h1></header>
    {quote&&<article className="surface surface-body"><h2>{quote.origin} → {quote.destination}</h2>
    <p>{quote.id} · ₹{quote.customerRate.toLocaleString('en-IN')}</p><p>{quote.material} · {quote.weightMt} MT · {quote.feet} ft</p>
    <p>{w('Loading date','लोडिंग की तारीख')} · {quote.loadingDate}</p><p>{w('Quote valid until','भाड़े की पेशकश इस तारीख तक मान्य है')} · {quote.validUntil}</p>
    {quote.terms&&<p><strong>{w('Freight terms','भाड़े की शर्तें')}</strong><br/>{quote.terms}</p>}
    {quote.notes&&<p>{quote.notes}</p>}</article>}
    {quote&&(accepted?<p role="status">{w('Your acceptance is recorded. Dispatch will confirm vehicle placement.','आपकी सहमति दर्ज है। डिस्पैच टीम गाड़ी की पुष्टि करेगी।')}</p>:
    <form className="account-form surface surface-body" onSubmit={accept}><label>{w('Name of person accepting','सहमति देने वाले का नाम')}<input required minLength={2} maxLength={100} name="name" autoComplete="name"/></label>
    <label className="agreement-check"><input required name="agree" type="checkbox"/>{w('I accept the route, freight amount and terms shown in this quotation.','मैं इस कोटेशन में दिए गए रूट, भाड़े और शर्तों से सहमत हूँ।')}</label>
    <button disabled={busy} className="btn primary">{w('Accept quotation','कोटेशन स्वीकार करें')}</button></form>)}
    {!quote&&!error&&<p>{w('Loading quotation…','कोटेशन खुल रहा है…')}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
