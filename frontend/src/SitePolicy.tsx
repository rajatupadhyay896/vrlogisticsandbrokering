import {useWords} from './Services';

export function SitePolicy({privacy}:{privacy:boolean}){
  const w=useWords();
  return <article className="policy-page container" data-react-i18n="">
    <h1>{privacy?w('Privacy Policy','गोपनीयता नीति'):w('Terms of Service','सेवा की शर्तें')}</h1>
    {privacy?<><h2>{w('What you share','आप क्या जानकारी देते हैं')}</h2>
      <p>{w('When you make an enquiry, we receive the contact details, route, cargo, vehicle or staffing requirements you enter. A trip can also include driver check-ins, delivery documents and payment references.','पूछताछ करते समय आप जो संपर्क विवरण, रूट, माल, वाहन या कर्मचारियों की ज़रूरत बताते हैं, वे हमें मिलते हैं। ट्रिप के रिकॉर्ड में ड्राइवर की भेजी हुई जानकारी, डिलीवरी के कागज़ और भुगतान का संदर्भ नंबर भी हो सकता है।')}</p>
      <h2>{w('How the freight desk uses it','टीम इस जानकारी का उपयोग कैसे करती है')}</h2>
      <p>{w('Setu uses these details to answer enquiries, match loads with vehicles, prepare quotes and manage trips. Public boards show route and capacity information. The brokerage team uses your contact details to follow up. Hosting, enquiry handling and phone verification involve service providers.','सेतु इस जानकारी से पूछताछ का जवाब देता है, माल के लिए गाड़ी ढूँढता है, भाड़ा बताता है और ट्रिप संभालता है। सार्वजनिक सूची में रूट और क्षमता दिखाई जाती है। संपर्क करने के लिए ब्रोकर टीम आपके दिए विवरण इस्तेमाल करती है। वेबसाइट चलाने, पूछताछ लेने और फ़ोन नंबर की पुष्टि करने में सेवा प्रदाता मदद करते हैं।')}</p>
      <h2>{w('Questions about your information','अपनी जानकारी के बारे में पूछें')}</h2>
      <p>{w('To ask about your information or request a correction or deletion, email the freight desk with your enquiry reference. Please leave OTPs and identity documents out of the email.','अपनी जानकारी के बारे में पूछने, उसे ठीक कराने या हटाने का अनुरोध करने के लिए अपना संदर्भ नंबर लिखकर टीम को ईमेल करें। ईमेल में ओटीपी या पहचान के कागज़ न भेजें।')}</p></>:<>
      <h2>{w('Requests and bookings','अनुरोध और बुकिंग')}</h2>
      <p>{w('Setu coordinates road freight and warehouse staffing enquiries. A submitted request starts a review. Before relying on a booking, obtain confirmation from the freight desk and check the agreed route, vehicle, dates, charges and payment terms.','सेतु माल ढुलाई और गोदाम के लिए टीम की व्यवस्था करता है। अनुरोध मिलने पर टीम विवरण जाँचती है। बुकिंग पर आगे बढ़ने से पहले टीम से पुष्टि लें और तय रूट, गाड़ी, तारीख, भाड़ा और भुगतान की शर्तें जाँचें।')}</p>
      <h2>{w('Using the service','सेवा का उपयोग')}</h2>
      <p>{w('Submit accurate information for work you are authorised to arrange. Keep account codes and private trip links with the intended recipient. Contact the freight desk promptly if a booking detail changes or a private link reaches someone else.','जिस काम की व्यवस्था करने का आपको अधिकार है, उसी की सही जानकारी दें। खाते का कोड और ट्रिप का निजी लिंक केवल संबंधित व्यक्ति को दें। बुकिंग का विवरण बदलने या लिंक गलत व्यक्ति तक पहुँचने पर तुरंत टीम को बताएँ।')}</p></>}
    <a href="mailto:setusupplychain@outlook.com">setusupplychain@outlook.com</a>
  </article>;
}
