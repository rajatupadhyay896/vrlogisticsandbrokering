import {useWords} from './Services';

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
    <nav className="home-desks" aria-label={w('Service directories','सेवाएँ')}>
      <div><h2>{w('For transporters','ट्रांसपोर्टरों के लिए')}</h2><a href="#transporters">{w('Find a truck by route','रूट के हिसाब से ट्रक खोजें')}</a><a href="#track">{w('Track a shipment','माल की स्थिति देखें')}</a></div>
      <div><h2>{w('For truck owners','ट्रक मालिकों के लिए')}</h2><a href="#find-loads">{w('Find loads','लोड खोजें')}</a><a href="#truck-owners">{w('Find a return load','वापसी का लोड खोजें')}</a><a href="#list-truck">{w('List your truck','अपना ट्रक दर्ज करें')}</a><a href="#account">{w('Trucker account','ट्रक मालिक का खाता')}</a></div>
      <div><h2>{w('For warehouse operators','गोदाम संचालकों के लिए')}</h2><a href="#warehouse">{w('Explore staffing & handling','कर्मचारी और लोडिंग सेवाएँ देखें')}</a></div>
    </nav>
  </div>;
}
