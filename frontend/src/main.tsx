import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import './styles.css';
import './light-theme.css';
import './setu.css';

const routes = [
  ['home','Home'], ['find-trucks','Find trucks'], ['find-loads','Find loads'],
  ['list-truck','List your truck'], ['post-load','Post a load'],
  ['warehouse','Warehouse & Labour'], ['driver','Driver updates'], ['broker','Broker desk']
] as const;

function Navigation() {
  return <nav className="site-nav" id="nav" aria-label="Primary navigation">
    {routes.map(([page,label])=><a key={page} href={'#'+page} data-page={page}>{label}</a>)}
  </nav>;
}
function Shell(){
  return <div className="site-wrap"><header className="site-header">
    <a className="setu-brand" data-page="home" href="#home" aria-label="Setu Supply Chain Solutions home"><img className="setu-mark" src="/setu-logo.svg" alt="" width="98" height="50"/></a>
    <Navigation/><div className="header-actions"><div className="language-switch" role="group" aria-label="Select website language">
      <button type="button" data-lang="en" lang="en">EN</button><button type="button" data-lang="hi" lang="hi">हिंदी</button></div>
      <button type="button" className="menu-btn" id="menu-toggle" aria-expanded="false" aria-controls="nav" aria-label="Toggle navigation">☰</button></div>
  </header><main id="app" aria-live="polite"><div className="container initial-board pending-lines" role="status">{document.documentElement.lang==='hi'?'जानकारी लोड हो रही है…':'Loading…'}</div></main>
  <footer className="site-footer"><div className="footer-main">
    <div><strong>Setu Supply Chain Solutions</strong><nav className="policy-links" aria-label="Policies"><a href="#terms">Terms of Service</a><a href="#privacy">Privacy Policy</a></nav></div>
    <nav className="footer-group" aria-label="Services"><h2>Services</h2><a href="#find-trucks">Find trucks</a><a href="#find-loads">Find loads</a><a href="#warehouse">Warehouse &amp; Labour Services</a></nav>
    <address className="footer-group"><h2>Contact</h2><a className="call-number" href="tel:+917738103505">+91 7738103505</a><a className="call-number" href="mailto:setusupplychain@outlook.com">setusupplychain@outlook.com</a></address>
  </div></footer>
  <div id="toast" role="status" aria-live="polite"/></div>;
}
flushSync(()=>createRoot(document.getElementById('root')!).render(<Shell/>));
// Dialogs sit outside the inert background while a driver or broker form is open.
const modal=document.createElement('div'); modal.id='modal-root'; document.body.append(modal);
void import('./app');
