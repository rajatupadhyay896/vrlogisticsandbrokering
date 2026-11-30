/** Netlify registers the hidden form in index.html when it processes the deploy. */
export async function sendEnquiry(form: HTMLFormElement, category: string) {
  const registered = document.querySelector('form[name="setu-enquiries"] input[name="form-name"]');
  if (!registered) throw new Error('Enquiry service unavailable');

  const values = new FormData(form);
  const details: string[] = [];
  for (const [name, raw] of values) {
    if (!raw || ['phone', 'email', 'contact', 'contactName', 'website'].includes(name)) continue;
    const control = form.elements.namedItem(name);
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement)) continue;
    const label = control.labels?.[0]?.firstChild?.textContent?.trim() || name;
    const value = control instanceof HTMLSelectElement ? control.selectedOptions[0]?.text : String(raw);
    details.push(label + ': ' + value);
  }
  const reference = form.dataset.reference ||= crypto.randomUUID();
  const body = new URLSearchParams({
    'form-name': 'setu-enquiries', category, reference,
    contact: String(values.get('contactName') || values.get('contact') || ''),
    phone: String(values.get('phone') || ''), email: String(values.get('email') || ''),
    website: String(values.get('website') || ''), details: details.join('\n')
  });
  const response = await fetch('/', { method: 'POST', body });
  if (!response.ok) throw new Error('Enquiry submission failed');
  return reference;
}
