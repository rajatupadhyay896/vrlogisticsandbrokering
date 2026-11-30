import {useState, type FormEvent} from 'react';
import {sendEnquiry} from './enquiries';
import {useWords} from './Services';

const fields = [
  ['company','Company name','कंपनी का नाम'],['site','Site address','गोदाम या साइट का पता'],
  ['contact','Contact person','संपर्क व्यक्ति का नाम'],['phone','Phone number','मोबाइल नंबर'],
  ['work','Work required','क्या काम करवाना है?'],['volume','Expected tonnage or number of workers','अनुमानित वजन (टन) या कर्मचारियों की संख्या'],
  ['shifts','Shift timings','शिफ्ट का समय'],['equipment','Equipment available or required','उपलब्ध या ज़रूरी उपकरण'],
  ['start','Expected start date','काम शुरू करने की तारीख'],['housing','Nearby accommodation','साइट के पास रहने की व्यवस्था'],
  ['notes','Additional details','अन्य जानकारी']
] as const;


export function Warehouse(){
  const w=useWords();
  const [status,setStatus]=useState<'ready'|'sending'|'received'|'error'>('ready');
  const [reference,setReference]=useState('');
  async function enquire(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    if(status==='sending') return;
    setStatus('sending');
    try{
      setReference(await sendEnquiry(event.currentTarget,'Warehouse services'));
      setStatus('received');
    }catch{
      setStatus('error');
    }
  }
  return <div className="service-desk container warehouse" data-react-i18n="">
    <header><h1>{w('Warehouse & Labour Services','गोदाम और श्रमिक सेवाएँ')}</h1><p>{w('Tell us what moves through your site and when you need a team. Setu will review the work with you and prepare a quotation.','अपने गोदाम का काम और शिफ्ट का समय बताएँ। सेतु की टीम आपसे जानकारी लेकर दर का प्रस्ताव भेजेगी।')}</p><button className="btn primary" type="button" onClick={()=>document.querySelector<HTMLInputElement>('.warehouse-form input:not([hidden])')?.focus()}>{w('Request a quotation','दर पूछें')} <span aria-hidden="true">↓</span></button></header>
    <div className="warehouse-sections">
    <section><h2>{w('Contract staffing','गोदाम के लिए कर्मचारी')}</h2><p>{w('Request a team for a warehouse, distribution hub or branch. Agree on staffing for each shift and a site supervisor to manage attendance and allocate work.','गोदाम, वितरण केंद्र या शाखा के लिए टीम की ज़रूरत बताएँ। हर शिफ्ट में कितने लोग चाहिए और हाज़िरी व काम बाँटने की ज़िम्मेदारी किस सुपरवाइज़र की होगी, यह पहले तय करें।')}</p>
    <p>{w('The client arranges accommodation near the site. Location, capacity and readiness are agreed before deployment.','कर्मचारियों के रहने की व्यवस्था ग्राहक कंपनी साइट के पास करती है। काम शुरू होने से पहले जगह, क्षमता और उपलब्धता तय की जाती है।')}</p></section>
    <section><h2>{w('Warehouse operations','गोदाम में माल की सँभाल')}</h2><p>{w('Teams can load and unload trucks, move pallets and handle goods with trolleys. For manual handling, share package weights, carrying distance and the layout of the loading bay.','टीम ट्रक में माल चढ़ाने और उतारने, पैलेट खिसकाने और ट्रॉली से सामान ले जाने का काम करती है। हाथ से ढुलाई के लिए हर पैकेट का वजन, दूरी और लोडिंग की जगह बताएँ।')}</p></section>
    <section><h2>{w('How pricing works','दर कैसे तय होती है?')}</h2><ul>
    <li>{w('Per worker for an agreed shift, day or month.','प्रति कर्मचारी, तय शिफ्ट, दिन या महीने के हिसाब से।')}</li>
    <li>{w('Per tonne of goods handled, using an agreed weight record.','संभाले गए माल के वजन के हिसाब से, प्रति टन। वजन का रिकॉर्ड पहले तय किया जाता है।')}</li>
    <li>{w('A fixed price for a defined scope and period.','तय काम और अवधि के लिए एकमुश्त रकम।')}</li></ul></section>
    </div>
    <section className="warehouse-enquiry"><h2>{w('Request a warehouse quotation','गोदाम के काम की दर पूछें')}</h2><p>{w('Send your site details to our team for a quotation.','दर पूछने के लिए अपनी साइट की जानकारी हमारी टीम को भेजें।')}</p>
    {status!=='received'&&<form onSubmit={enquire} className="warehouse-form"><input name="website" hidden tabIndex={-1} autoComplete="off"/>{fields.map(([key,en,hi])=>{
      const required=['company','contact','site','phone','work'].includes(key);
      return <label key={key}>{w(en,hi)}{required?' *':''}{key==='notes'?<textarea name={key} rows={3} maxLength={500}/>:<input name={key} required={required} type={key==='phone'?'tel':key==='start'?'date':'text'} maxLength={180}/>}</label>;
    })}<div className="inline-actions"><button className="btn primary" type="submit" disabled={status==='sending'}>{w('Send enquiry','पूछताछ भेजें')}</button><a className="btn" href="tel:+917738103505">{w('Call','फ़ोन करें')} +91 7738103505</a></div></form>}
    {status==='received'&&<p role="status">{w('Enquiry received. Your reference','आपकी पूछताछ मिल गई है। आपका अनुरोध नंबर')} <strong>{reference}</strong></p>}
    {status==='error'&&<p role="alert">{w('We could not confirm receipt. Try again or call Setu.','आपकी पूछताछ मिलने की पुष्टि नहीं हो पाई। फिर कोशिश करें या सेतु को फ़ोन करें।')}</p>}</section>
  </div>;
}
