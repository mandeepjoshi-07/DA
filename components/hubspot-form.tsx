/**
 * The HubSpotForm component is a React component that creates a HubSpot form and renders it in a
 * specified target element.
 * 
 * The portalId and formId can be obtained from the form embed code within hubspot.
 * 
 * @returns The component is returning a `<div>` element with the id "hubspotForm" and the className
 * "hubspotForm".
 */
'use client';

import { useEffect } from 'react';

interface HubSpotFormProps {
  formId?: string;
  portalId?: string;
  region?: string;
  className?: string;
}

export default function HubSpotForm({
  formId = 'd80291c9-caa3-430f-846f-8c11c49cb6a3',
  portalId = '244512781',
  region = 'na2',
  className = ''
}: HubSpotFormProps) {
  useEffect(() => {
    const createForm = () => {
      if ((window as any).hbspt) {
        (window as any).hbspt.forms.create({
          region,
          portalId,
          formId,
          target: '#hubspotForm',
        });
      }
    };

    // If API already loaded, create immediately
    if ((window as any).hbspt) {
      createForm();
      return;
    }

    // Check if script already injected
    const existingScript = document.querySelector('script[src*="hsforms.net"]');
    if (existingScript) {
      existingScript.addEventListener('load', createForm);
      return;
    }

    // Inject HubSpot embed script
    const script = document.createElement('script');
    script.src = `https://js-na2.hsforms.net/forms/embed/${portalId}.js`;
    script.defer = true;
    script.charset = 'utf-8';
    script.addEventListener('load', createForm);
    document.body.appendChild(script);
  }, [formId, portalId, region]);

  return (
    <>
      <style>{`
        #hubspotForm iframe,
        .hubspotForm iframe,
        .hs-form-frame iframe {
          visibility: visible !important;
          opacity: 1 !important;
        }
      `}</style>
      <div
        id="hubspotForm"
        className={`hubspotForm hs-form-frame ${className}`}
        data-region={region}
        data-form-id={formId}
        data-portal-id={portalId}
      ></div>
    </>
  );
}
