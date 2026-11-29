export function Landing(){
  return <section className="dispatch"><div className="dispatch-copy">
    <h1>Setu Supply Chain Solutions</h1>
    <p>Request a truck for your shipment or find a load for your vehicle. Our freight desk coordinates the rate, placement and delivery paperwork.</p>
    <div className="dispatch-actions"><a className="btn primary" href="#post-load" data-page="post-load">Request a truck</a>
    <a className="btn" href="#find-loads" data-page="find-loads">Find loads</a></div>
    <a className="owner-link" href="#list-truck" data-page="list-truck">List your truck</a>
    <nav className="service-links"><a href="#warehouse">Warehouse &amp; labour services</a><a href="#account">Trucker account</a><a href="#transporters">For transporters</a><a href="#truck-owners">For truck owners</a><a href="#track">Track a shipment</a></nav>
  </div><div className="dispatch-board">
    <div className="dispatch-panel"><h2>Freight board</h2>
      <div className="dispatch-lane"><a href="#transporters">Find a truck by route</a><a href="#truck-owners">Find a return load</a></div>
    </div>
  </div></section>;
}
