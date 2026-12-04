import {useWords} from './Services';

const serviceGroups = [
  {title:['Send Freight','माल भेजें'],links:[
    ['find-trucks','Find Trucks','ट्रक खोजें'],['post-load','Post a Load','माल की जानकारी दें'],
    ['transporters','Find Trucks by Route','रूट के हिसाब से ट्रक खोजें'],['track','Track a Shipment','माल की स्थिति देखें']
  ]},
  {title:['Run Your Truck','ट्रक मालिकों के लिए'],links:[
    ['find-loads','Find Loads','लोड खोजें'],['list-truck','List Your Truck','अपना ट्रक दर्ज करें'],
    ['truck-owners','Find a Return Load','वापसी का लोड खोजें'],['account','Create Account / Sign In','खाता बनाएँ / लॉग इन करें']
  ]},
  {title:['Operations','संचालन'],links:[
    ['warehouse','Warehouse & Labour','गोदाम और श्रमिक'],['driver','Driver Updates','ड्राइवर अपडेट'],
    ['broker','Broker Sign-In','ब्रोकर लॉग इन']
  ]}
] as const;

export function Landing(){
  const w=useWords();
  return <div className="home-entry container" data-react-i18n="">
    <section className="freight-intro">
      <div className="freight-intro-copy">
        <h1>{w('Road Freight & Warehouse Teams','माल ढुलाई और गोदाम के लिए टीम')}</h1>
        <p>{w('Book a truck, find your next load or arrange a handling crew for your warehouse.','माल भेजने के लिए ट्रक माँगें, अपने ट्रक के लिए लोड खोजें या गोदाम के काम के लिए टीम बुलाएँ।')}</p>
        <div className="entry-actions">
          <a className="btn primary" href="#post-load">{w('Request a Truck','ट्रक माँगें')}</a>
          <a className="btn primary" href="#find-loads">{w('Request a Load','अपने ट्रक के लिए लोड माँगें')}</a>
          <a className="btn primary" href="#warehouse">{w('Arrange a Warehouse Team','गोदाम के लिए टीम बुलाएँ')}</a>
        </div>
      </div>
      <div className="freight-photo"><img src="/warehouse-freight.webp" width="1536" height="1024" fetchPriority="high" alt=""/></div>
    </section>
    <nav className="service-directory" aria-labelledby="directory-title">
      <h2 id="directory-title">{w('All Services','सभी सेवाएँ')}</h2>
      <div className="directory-groups">{serviceGroups.map(({title,links})=>
        <section key={title[0]}><h3>{w(title[0],title[1])}</h3><ul>{links.map(([page,en,hi])=>
          <li key={page}><a href={'#'+page}>{w(en,hi)}</a></li>
        )}</ul></section>
      )}</div>
    </nav>
  </div>;
}
