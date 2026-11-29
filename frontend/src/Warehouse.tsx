import {useState, type FormEvent} from 'react';
import {useWords} from './Services';

const fields = [
  ['company','Company name','कंपनी का नाम'],['site','Site address','गोदाम या साइट का पता'],
  ['contact','Contact person','संपर्क व्यक्ति का नाम'],['phone','Phone number','मोबाइल नंबर'],
  ['work','Work required','क्या काम करवाना है?'],['volume','Expected tonnage or number of workers','अनुमानित वजन (टन) या कर्मचारियों की संख्या'],
  ['shifts','Shift timings','शिफ्ट का समय'],['equipment','Equipment available or required','उपलब्ध या ज़रूरी उपकरण'],
  ['start','Expected start date','काम शुरू करने की तारीख'],['housing','Nearby accommodation','साइट के पास रहने की व्यवस्था'],
  ['notes','Additional details','अन्य जानकारी']
] as const;
const email='setusupplychain@outlook.com';

export function Warehouse(){
  const w=useWords();
  const [draft,setDraft]=useState(false);
  function enquire(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const body=fields.filter(([key])=>String(data.get(key)||'').trim()).map(([key,en,hi])=>w(en,hi)+': '+data.get(key)).join('\n');
    location.href='mailto:'+email+'?subject='+encodeURIComponent(w('Warehouse services enquiry','गोदाम सेवाओं के लिए पूछताछ'))+'&body='+encodeURIComponent(body);
    setDraft(true);
  }
  return <div className="service-desk container warehouse" data-react-i18n="">
    <header><h1>{w('Warehouse & Labour Services','गोदाम और श्रमिक सेवाएँ')}</h1><p>{w('Tell us what moves through your site and when you need a team. Setu will review the work with you and prepare a quotation.','अपने गोदाम का काम और शिफ्ट का समय बताएँ। सेतु की टीम आपसे जानकारी लेकर दर का प्रस्ताव भेजेगी।')}</p><button className="btn primary" type="button" onClick={()=>document.querySelector<HTMLInputElement>('.warehouse-form input')?.focus()}>{w('Request a quotation','दर पूछें')} <span aria-hidden="true">↓</span></button></header>
    <div className="warehouse-sections">
    <section><h2>{w('Contract staffing','गोदाम के लिए कर्मचारी')}</h2><p>{w('Request a team for a warehouse, distribution hub or branch. Agree on staffing for each shift and a site supervisor to manage attendance and allocate work.','गोदाम, वितरण केंद्र या शाखा के लिए टीम की ज़रूरत बताएँ। हर शिफ्ट में कितने लोग चाहिए और हाज़िरी व काम बाँटने की ज़िम्मेदारी किस सुपरवाइज़र की होगी, यह पहले तय करें।')}</p>
    <p>{w('The client arranges accommodation near the site. Location, capacity and readiness are agreed before deployment.','कर्मचारियों के रहने की व्यवस्था ग्राहक कंपनी साइट के पास करती है। काम शुरू होने से पहले जगह, क्षमता और उपलब्धता तय की जाती है।')}</p></section>
    <section><h2>{w('Warehouse operations','गोदाम में माल की सँभाल')}</h2><p>{w('Teams can load and unload trucks, move pallets and handle goods with trolleys. For manual handling, share package weights, carrying distance and the layout of the loading bay.','टीम ट्रक में माल चढ़ाने और उतारने, पैलेट खिसकाने और ट्रॉली से सामान ले जाने का काम करती है। हाथ से ढुलाई के लिए हर पैकेट का वजन, दूरी और लोडिंग की जगह बताएँ।')}</p></section>
    <section><h2>{w('How pricing works','दर कैसे तय होती है?')}</h2><ul>
    <li>{w('Per worker for an agreed shift, day or month.','प्रति कर्मचारी, तय शिफ्ट, दिन या महीने के हिसाब से।')}</li>
    <li>{w('Per tonne of goods handled, using an agreed weight record.','संभाले गए माल के वजन के हिसाब से, प्रति टन। वजन का रिकॉर्ड पहले तय किया जाता है।')}</li>
    <li>{w('A fixed price for a defined scope and period.','तय काम और अवधि के लिए एकमुश्त रकम।')}</li></ul></section>
    </div>
    <section className="warehouse-enquiry"><h2>{w('Request a warehouse quotation','गोदाम के काम की दर पूछें')}</h2><p>{w('Fill in your site details to prepare an email to Setu. You can also call the team.','साइट की जानकारी भरें। अगले चरण में अपना ईमेल खोलकर सेतु को भेजें। चाहें तो टीम को फ़ोन भी कर सकते हैं।')}</p>
    <form onSubmit={enquire} className="warehouse-form">{fields.map(([key,en,hi])=>{
      const required=['company','contact','site','phone','work'].includes(key);
      return <label key={key}>{w(en,hi)}{required?' *':''}{key==='notes'?<textarea name={key} rows={3} maxLength={500}/>:<input name={key} required={required} type={key==='phone'?'tel':key==='start'?'date':'text'} maxLength={180}/>}</label>;
    })}<div className="inline-actions"><button className="btn primary" type="submit">{w('Open email draft','ईमेल तैयार करें')}</button><a className="btn" href="tel:+917738103505">{w('Call','फ़ोन करें')} +91 7738103505</a></div></form>
    {draft&&<p role="status">{w('Send the draft from your email app. If it did not open, contact','अपने ईमेल ऐप में ड्राफ़्ट खोलकर भेजें। अगर ऐप नहीं खुला, तो इस पते पर लिखें')} <a href={'mailto:'+email}>{email}</a>.</p>}</section>
  </div>;
}
